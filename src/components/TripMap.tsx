import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { Stop } from '../lib/utils';
import { CATEGORY, fmtGps, mapsUrl } from '../lib/utils';
import { cx } from './ui';

const esc = (s = '') => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

interface Props {
  stops: Stop[];
  activeKey?: string | null;
  onSelect?: (key: string) => void;
  route?: boolean;
  /** w trybie całej podróży pinezki pokazują numer dnia */
  labelByDay?: boolean;
  fitKey?: string;
  onMapClick?: (lat: number, lng: number) => void;
  className?: string;
}

const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ESRI_ATTR = 'Tiles &copy; Esri';

/** Podkłady mapy bez kluczy API. Pierwszy jest domyślny, reszta to zapasowe + wybór ręczny. */
const BASES: { id: string; name: string; url: string; attr: string; maxZoom: number; sat?: boolean; auto: boolean }[] = [
  { id: 'osm', name: 'Mapa', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attr: OSM_ATTR, maxZoom: 19, auto: true },
  { id: 'esri', name: 'Mapa 2', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', attr: ESRI_ATTR, maxZoom: 19, auto: true },
  { id: 'osmfr', name: 'Mapa 3', url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png', attr: OSM_ATTR + ' &middot; OSM France', maxZoom: 19, auto: true },
  { id: 'sat', name: 'Satelita', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attr: ESRI_ATTR + ', Maxar, Earthstar', maxZoom: 18, sat: true, auto: false },
];

function popupHtml(s: Stop, labelByDay?: boolean) {
  const cat = CATEGORY[s.category];
  const photo = s.photo
    ? `<img src="${esc(s.photo)}" alt="" style="width:100%;height:120px;object-fit:cover;display:block">`
    : `<div style="height:6px;background:${cat.pin}"></div>`;
  const link = s.link
    ? `<a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer" style="display:block;margin-top:6px;color:#00D538;font-weight:600;font-size:13px">${esc(s.linkLabel || 'Link')}</a>`
    : '';
  return `${photo}<div style="padding:12px 14px 14px">
    <div style="font-size:13px;font-weight:700;color:${cat.pin}">${esc(cat.label)}${labelByDay ? `, dzień ${s.dayIndex + 1}` : ''}${s.time ? `, ${esc(s.time)}` : ''}</div>
    <div style="font-family:var(--font-display);font-size:17px;line-height:22px;font-weight:700;color:#E5EBE4;margin:3px 0 4px">${esc(s.title)}</div>
    ${s.desc ? `<div style="color:#A7ADA8;font-size:13px;line-height:19px;max-height:96px;overflow:auto">${esc(s.desc)}</div>` : ''}
    <div style="margin-top:8px;font-size:12px;color:#A7ADA8;font-variant-numeric:tabular-nums">GPS: ${fmtGps(s.lat, s.lng)}</div>
    ${link}
    <a href="${mapsUrl(s.lat, s.lng)}" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:10px;height:36px;border-radius:6px;background:#00D538;color:#000;font-weight:700;font-size:13px;text-decoration:none">Nawiguj w Google Maps</a>
  </div>`;
}

export default function TripMap({ stops, activeKey, onSelect, route = true, labelByDay, fitKey, onMapClick, className }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const markers = useRef<Map<string, L.Marker>>(new Map());
  const cbs = useRef({ onSelect, onMapClick });
  cbs.current = { onSelect, onMapClick };
  const [tilesFailed, setTilesFailed] = useState(false);

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: true, tap: true } as L.MapOptions);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    // Podkłady: kilka niezależnych źródeł; gdy jedno nie działa (blokada, brak sieci do hosta), mapa sama przełącza się na następne
    let saved = '';
    try { saved = localStorage.getItem('rondel.base') || ''; } catch { /* brak storage */ }
    const layers = BASES.map((b) =>
      L.tileLayer(b.url, { maxZoom: b.maxZoom, attribution: b.attr, subdomains: 'abc', referrerPolicy: 'origin', keepBuffer: 2 }),
    );
    const byName: Record<string, L.TileLayer> = {};
    BASES.forEach((b, i) => { byName[b.name] = layers[i]; });
    let cur = Math.max(0, BASES.findIndex((b) => b.id === saved));
    layers[cur].addTo(m);
    L.control.layers(byName, undefined, { position: 'topright', collapsed: true }).addTo(m);
    const root = el.current;
    const mark = () => root.classList.toggle('is-sat', !!BASES[cur].sat);
    mark();

    let ok = 0, bad = 0, auto = false, timer: number | undefined;
    const tryNext = () => {
      const next = BASES.findIndex((b, i) => b.auto && i > cur);
      if (next < 0) { setTilesFailed(true); return; }
      auto = true;
      m.removeLayer(layers[cur]);
      cur = next; ok = 0; bad = 0;
      layers[cur].addTo(m);
      mark();
      auto = false;
    };
    layers.forEach((l, i) => {
      l.on('tileload', () => { if (i !== cur) return; ok++; setTilesFailed(false); });
      l.on('tileerror', () => {
        if (i !== cur) return;
        bad++;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => { if (ok === 0 && bad >= 2) tryNext(); }, 2500);
      });
    });
    m.on('baselayerchange', (e: L.LayersControlEvent) => {
      const i = BASES.findIndex((b) => b.name === e.name);
      if (i < 0) return;
      cur = i; ok = 0; bad = 0; setTilesFailed(false); mark();
      if (auto) return; // automatyczne przełączenie nie zmienia zapisanego wyboru
      try { localStorage.setItem('rondel.base', BASES[i].id); } catch { /* brak storage */ }
    });
    // gdy nic nie wczytało się w 8 s (kafelki wiszą bez błędu) — też przechodzimy dalej
    const watchdog = window.setTimeout(() => { if (ok === 0 && root.clientWidth > 0) tryNext(); }, 8000);
    m.setView([42, 43.5], 7);
    m.on('click', (e: L.LeafletMouseEvent) => cbs.current.onMapClick?.(e.latlng.lat, e.latlng.lng));
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    // poprawny rozmiar przy zmianie zakładek / przełączniku Lista ↔ Mapa
    const ro = new ResizeObserver(() => m.invalidateSize({ pan: false }));
    ro.observe(el.current);
    return () => {
      window.clearTimeout(watchdog);
      window.clearTimeout(timer);
      ro.disconnect();
      // zatrzymaj animacje przybliżania, zanim mapa zniknie (np. przy przejściu między warstwami)
      m.stop();
      m.off();
      m.remove();
      map.current = null;
    };
  }, []);

  // pinezki i trasa
  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    markers.current.clear();
    const numbered = stops.filter((s) => s.n > 0);
    if (route && numbered.length > 1) {
      L.polyline(numbered.map((s) => [s.lat, s.lng] as [number, number]), {
        color: '#00D538', weight: 3, opacity: 0.85, dashArray: '6 8', lineCap: 'round',
      }).addTo(g);
    }
    stops.forEach((s) => {
      const label = labelByDay ? String(s.dayIndex + 1) : s.n ? String(s.n) : '';
      const cat = CATEGORY[s.category];
      const icon = L.divIcon({
        className: cx('rondel-pin', s.category === 'jedzenie' && 'is-food'),
        html: `<div style="background:${cat.pin}">${label || '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/></svg>'}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -14],
      });
      const mk = L.marker([s.lat, s.lng], { icon, title: s.title, riseOnHover: true, keyboard: true })
        .bindPopup(popupHtml(s, labelByDay), { maxWidth: 280, minWidth: 260, autoPanPadding: [24, 24] })
        .on('click', () => cbs.current.onSelect?.(s.key))
        .addTo(g);
      markers.current.set(s.key, mk);
    });
  }, [stops, route, labelByDay]);

  // dopasowanie widoku
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const pts = stops.map((s) => [s.lat, s.lng] as [number, number]);
    const raf = requestAnimationFrame(() => {
      if (map.current !== m) return;
      m.invalidateSize();
      if (pts.length === 1) m.setView(pts[0], 14);
      else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 15 });
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  // aktywna pinezka
  useEffect(() => {
    markers.current.forEach((mk, key) => {
      const e = mk.getElement();
      if (e) e.classList.toggle('is-active', key === activeKey);
    });
    if (!activeKey) return;
    const mk = markers.current.get(activeKey);
    const m = map.current;
    if (mk && m) {
      m.invalidateSize();
      m.flyTo(mk.getLatLng(), Math.max(m.getZoom(), 14), { duration: 0.6 });
      setTimeout(() => mk.openPopup(), 350);
    }
  }, [activeKey, stops]);

  return (
    <div className={cx('relative overflow-hidden rounded-2xl border border-line bg-paper-2', className)}>
      <div ref={el} className="absolute inset-0" role="region" aria-label="Mapa" />
      {tilesFailed && (
        <div className="pointer-events-none absolute inset-x-3 bottom-8 z-[500] flex justify-center">
          <div className="pointer-events-auto max-w-sm rounded-xl bg-surface/95 px-3.5 py-2.5 text-center text-[13px] leading-5 text-ink-soft shadow-card">
            Nie udało się pobrać podkładu mapy (sprawdź internet lub wyłącz blokadę reklam dla tej strony). Pinezki i trasa działają dalej.
            {stops[0] && (
              <a className="mt-1 block font-semibold text-brand-deep underline" href={mapsUrl(stops[0].lat, stops[0].lng)} target="_blank" rel="noopener noreferrer">
                Otwórz w Google Maps ↗
              </a>
            )}
          </div>
        </div>
      )}
      {!stops.length && (
        <div className="pointer-events-none absolute inset-0 z-[500] grid place-items-center p-6 text-center text-sm text-ink-soft">
          <div className="rounded-xl bg-surface/90 px-4 py-3 shadow-card">Brak punktów z GPS dla tego widoku.</div>
        </div>
      )}
    </div>
  );
}
