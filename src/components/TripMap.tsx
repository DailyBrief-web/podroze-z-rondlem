import { useEffect, useRef } from 'react';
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

function popupHtml(s: Stop, labelByDay?: boolean) {
  const cat = CATEGORY[s.category];
  const photo = s.photo
    ? `<img src="${esc(s.photo)}" alt="" style="width:100%;height:120px;object-fit:cover;display:block">`
    : `<div style="height:6px;background:${cat.pin}"></div>`;
  const link = s.link
    ? `<a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer" style="display:block;margin-top:6px;color:#A94622;font-weight:600;font-size:13px">${esc(s.linkLabel || 'Link')} ↗</a>`
    : '';
  return `${photo}<div style="padding:12px 14px 14px">
    <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#5B6673">${esc(cat.label)}${labelByDay ? ` · Dzień ${s.dayIndex + 1}` : ''}${s.time ? ` · ${esc(s.time)}` : ''}</div>
    <div style="font-family:var(--font-display);font-size:18px;line-height:23px;font-weight:600;color:#1C2A39;margin:3px 0 4px">${esc(s.title)}</div>
    ${s.desc ? `<div style="color:#5B6673;font-size:13px;line-height:19px;max-height:96px;overflow:auto">${esc(s.desc)}</div>` : ''}
    <div style="margin-top:8px;font-size:12px;color:#5B6673;font-variant-numeric:tabular-nums">GPS: ${fmtGps(s.lat, s.lng)}</div>
    ${link}
    <a href="${mapsUrl(s.lat, s.lng)}" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:10px;height:36px;border-radius:8px;background:#B8501F;color:#fff;font-weight:600;font-size:13px;text-decoration:none">Nawiguj w Google Maps ↗</a>
  </div>`;
}

export default function TripMap({ stops, activeKey, onSelect, route = true, labelByDay, fitKey, onMapClick, className }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const markers = useRef<Map<string, L.Marker>>(new Map());
  const cbs = useRef({ onSelect, onMapClick });
  cbs.current = { onSelect, onMapClick };

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: true, tap: true } as L.MapOptions);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      subdomains: 'abcd',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    }).addTo(m);
    m.setView([42, 43.5], 7);
    m.on('click', (e: L.LeafletMouseEvent) => cbs.current.onMapClick?.(e.latlng.lat, e.latlng.lng));
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    // poprawny rozmiar przy zmianie zakładek / przełączniku Lista ↔ Mapa
    const ro = new ResizeObserver(() => m.invalidateSize({ pan: false }));
    ro.observe(el.current);
    return () => {
      ro.disconnect();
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
        color: '#C85A32', weight: 3, opacity: 0.85, dashArray: '6 8', lineCap: 'round',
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
    requestAnimationFrame(() => {
      m.invalidateSize();
      if (pts.length === 1) m.setView(pts[0], 14);
      else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 15 });
    });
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
      {!stops.length && (
        <div className="pointer-events-none absolute inset-0 z-[500] grid place-items-center p-6 text-center text-sm text-ink-soft">
          <div className="rounded-xl bg-surface/90 px-4 py-3 shadow-card">Brak punktów z GPS dla tego widoku.</div>
        </div>
      )}
    </div>
  );
}
