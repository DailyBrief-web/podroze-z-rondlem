import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowDown, ArrowUp, Bot, ClipboardPaste, Crosshair, FileUp, ListChecks, Plus, Save, Search, Sparkles, Trash2, Wand2, AlertTriangle, CheckCircle2,
} from 'lucide-react';
import type { Category, Day, Point, Restaurant, Stage, Tour, Trip } from '../types';
import { go, useStore } from '../lib/store';
import { attachLocalPhotos, htmlToPlanText, localPhotoNames, parsePlan } from '../lib/parser';
import type { ParseResult } from '../lib/parser';
import { compressImage, geocode } from '../lib/media';
import { CATEGORIES, CATEGORY, addDays, dayStops, fmtDayShort, hasGeo, todayISO, uid } from '../lib/utils';
import TripMap from '../components/TripMap';
import { COVER_THEMES, Scene } from '../components/Art';
import { Badge, Button, Card, Field, cx, inputCls, useToast } from '../components/ui';

/* ---------- Pomocnicze pola ---------- */
function GpsInput({ lat, lng, onChange }: { lat?: number | null; lng?: number | null; onChange: (lat?: number, lng?: number) => void }) {
  const fmt = (a?: number | null, b?: number | null) => (a != null && b != null ? `${a}, ${b}` : '');
  const [v, setV] = useState(fmt(lat, lng));
  useEffect(() => setV(fmt(lat, lng)), [lat, lng]);
  return (
    <input
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        const m = v.match(/(-?\d{1,3}(?:[.,]\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:[.,]\d+)?)/);
        if (m) onChange(parseFloat(m[1].replace(',', '.')), parseFloat(m[2].replace(',', '.')));
        else if (!v.trim()) onChange(undefined, undefined);
        else setV(fmt(lat, lng));
      }}
      placeholder="41.7708, 44.8105"
      className={cx(inputCls, 'tnum')}
      aria-label="Współrzędne GPS"
    />
  );
}

const emptyDay = (date: string): Day => ({ id: uid('d'), date, city: '', title: '', intro: '', tips: [], points: [], restaurants: [], tours: [] });
const emptyTrip = (): Trip => {
  const start = addDays(todayISO(), 30);
  return {
    id: uid('trip'), title: '', subtitle: '', status: 'planned', country: '', category: 'objazdówka',
    start, end: start, cities: [], description: '', cover: { theme: 'mountains' }, stages: [], days: [emptyDay(start)], checklist: [],
  };
};

function Box({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="border-t-4 border-ink pt-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-2xl">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function RowTools({ onUp, onDown, onDelete }: { onUp?: () => void; onDown?: () => void; onDelete: () => void }) {
  const b = 'grid h-8 w-8 place-items-center rounded-lg text-ink-soft hover:bg-paper-2 hover:text-ink disabled:opacity-30';
  return (
    <div className="flex shrink-0 gap-0.5">
      <button type="button" className={b} onClick={onUp} disabled={!onUp} aria-label="W górę"><ArrowUp size={15} /></button>
      <button type="button" className={b} onClick={onDown} disabled={!onDown} aria-label="W dół"><ArrowDown size={15} /></button>
      <button type="button" className={cx(b, 'hover:text-danger')} onClick={onDelete} aria-label="Usuń"><Trash2 size={15} /></button>
    </div>
  );
}

const move = <T,>(arr: T[], i: number, d: number) => {
  const a = [...arr];
  const [x] = a.splice(i, 1);
  a.splice(i + d, 0, x);
  return a;
};

/* ---------- Formularz podróży ---------- */
export function TripForm({ initial, banner, isNew }: { initial: Trip; banner?: ReactNode; isNew: boolean }) {
  const store = useStore();
  const toast = useToast();
  const [t, setT] = useState<Trip>(() => structuredClone(initial));
  const [di, setDi] = useState(0);
  const [pick, setPick] = useState<{ kind: 'p' | 'r' | 't' | 's'; id: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const coverFile = useRef<HTMLInputElement>(null);
  const day = t.days[di];

  const set = (fn: (x: Trip) => void) => setT((prev) => { const n = structuredClone(prev); fn(n); return n; });
  const setDay = (fn: (d: Day) => void) => set((x) => fn(x.days[di]));

  const stops = useMemo(() => (day ? dayStops(day, di) : []), [day, di]);

  const find = async (q: string, apply: (lat: number, lng: number) => void, key: string) => {
    if (!q.trim()) return toast('Najpierw wpisz nazwę');
    setBusy(key);
    try {
      const r = await geocode(q);
      if (r) { apply(r.lat, r.lng); toast('Znaleziono współrzędne. Sprawdź je na mapie.'); }
      else toast('Nie znaleziono. Wpisz GPS ręcznie albo wskaż miejsce na mapie.');
    } catch { toast('Brak połączenia z wyszukiwarką'); }
    setBusy(null);
  };

  const onMapClick = (lat: number, lng: number) => {
    if (!pick) return;
    const la = Number(lat.toFixed(5)), ln = Number(lng.toFixed(5));
    setDay((d) => {
      const target = pick.kind === 'p' ? d.points.find((x) => x.id === pick.id)
        : pick.kind === 'r' ? d.restaurants.find((x) => x.id === pick.id)
        : pick.kind === 't' ? d.tours.find((x) => x.id === pick.id) : d.stay;
      if (target) { target.lat = la; target.lng = ln; }
    });
    setPick(null);
    toast('Ustawiono punkt z mapy');
  };

  const save = () => {
    if (!t.title.trim()) return toast('Podaj tytuł podróży');
    const n = structuredClone(t);
    n.days.sort((a, b) => a.date.localeCompare(b.date));
    if (n.days.length) { n.start = n.days[0].date; n.end = n.days[n.days.length - 1].date; }
    n.days.forEach((d) => { d.restaurants.forEach((r) => { if (r.pointId && !d.points.some((p) => p.id === r.pointId)) delete r.pointId; }); });
    if (!n.cities.length) n.cities = [...new Set(n.days.map((d) => d.city).filter(Boolean))];
    const err = store.save(n);
    if (err) toast(err);
    else { toast(isNew ? 'Zapisano nową podróż' : 'Zapisano zmiany'); go(`/trip/${n.id}`); }
  };

  const pickBtn = (kind: 'p' | 'r' | 't' | 's', id: string) => (
    <Button type="button" size="sm" variant={pick?.id === id ? 'primary' : 'quiet'} onClick={() => setPick(pick?.id === id ? null : { kind, id })} title="Kliknij miejsce na mapie">
      <Crosshair size={14} aria-hidden /> {pick?.id === id ? 'Kliknij na mapie…' : 'Wskaż na mapie'}
    </Button>
  );
  const findBtn = (q: string, key: string, apply: (lat: number, lng: number) => void) => (
    <Button type="button" size="sm" variant="quiet" disabled={busy === key} onClick={() => find(q, apply, key)}>
      <Search size={14} aria-hidden /> {busy === key ? 'Szukam…' : 'Znajdź GPS'}
    </Button>
  );

  return (
    <div className="space-y-12 pb-28">
      {banner}

      <Box title="Podstawowe informacje">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Tytuł podróży *"><input className={inputCls} value={t.title} onChange={(e) => set((x) => { x.title = e.target.value; })} placeholder="Gruzja 2027" /></Field>
          <Field label="Podtytuł"><input className={inputCls} value={t.subtitle || ''} onChange={(e) => set((x) => { x.subtitle = e.target.value; })} placeholder="Szczegółowy plan, 18–28 września" /></Field>
          <Field label="Status">
            <select className={inputCls} value={t.status} onChange={(e) => set((x) => { x.status = e.target.value as Trip['status']; })}>
              <option value="planned">Planowana</option>
              <option value="archive">Archiwalna (historia)</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kraj"><input className={inputCls} value={t.country} onChange={(e) => set((x) => { x.country = e.target.value; })} /></Field>
            <Field label="Rodzaj">
              <input className={inputCls} list="cats" value={t.category} onChange={(e) => set((x) => { x.category = e.target.value; })} />
              <datalist id="cats">{['objazdówka', 'city break', 'wypoczynek', 'góry', 'kulinarna', 'roadtrip'].map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
          </div>
          <Field label="Miasta na trasie" hint="Oddziel przecinkami, w kolejności zwiedzania" className="md:col-span-2">
            <input className={inputCls} value={t.cities.join(', ')} onChange={(e) => set((x) => { x.cities = e.target.value.split(',').map((s) => s.trim()).filter(Boolean); })} />
          </Field>
          <Field label="Opis ogólny" className="md:col-span-2">
            <textarea rows={3} className={inputCls} value={t.description || ''} onChange={(e) => set((x) => { x.description = e.target.value; })} />
          </Field>
          <Field label="Ważna uwaga (pokazywana w przeglądzie)" className="md:col-span-2">
            <input className={inputCls} value={t.note || ''} onChange={(e) => set((x) => { x.note = e.target.value; })} />
          </Field>
        </div>
        <div className="mt-5">
          <div className="mb-2 text-xs font-semibold text-ink-soft">Okładka</div>
          <div className="flex flex-wrap items-center gap-2">
            {COVER_THEMES.map(([k, l]) => (
              <button key={k} type="button" onClick={() => set((x) => { x.cover = { theme: k }; })}
                className={cx('overflow-hidden rounded-lg border-2', !t.cover?.src && t.cover?.theme === k ? 'border-brand' : 'border-transparent')} title={l} aria-label={`Okładka: ${l}`}>
                <Scene theme={k} className="h-12 w-20" />
              </button>
            ))}
            <Button type="button" size="sm" onClick={() => coverFile.current?.click()}><FileUp size={14} aria-hidden /> Własne zdjęcie</Button>
            {t.cover?.src && <Badge tone="ok"><CheckCircle2 size={13} /> zdjęcie ustawione</Badge>}
            <input ref={coverFile} type="file" accept="image/*" hidden onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = '';
              if (f) { const src = await compressImage(f, 1600, 0.78); set((x) => { x.cover = { src }; }); }
            }} />
          </div>
          <input className={cx(inputCls, 'mt-2')} placeholder="…albo link do zdjęcia okładki (https://…)" value={t.cover?.src?.startsWith('http') ? t.cover.src : ''}
            onChange={(e) => set((x) => { x.cover = e.target.value ? { src: e.target.value } : { theme: 'mountains' }; })} />
        </div>
      </Box>

      <Box title="Etapy podróży" action={<Button size="sm" onClick={() => set((x) => { x.stages.push({ id: uid('s'), kind: 'pobyt', label: '', from: x.start, to: x.start }); })}><Plus size={14} /> Etap</Button>}>
        {t.stages.length ? (
          <div className="space-y-3">
            {t.stages.map((s, i) => (
              <div key={s.id} className="grid gap-2 rounded-lg bg-paper-2 p-3 md:grid-cols-[1fr_130px_140px_140px_auto] md:items-end">
                <Field label="Opis etapu"><input className={inputCls} value={s.label} onChange={(e) => set((x) => { x.stages[i].label = e.target.value; })} placeholder="Tbilisi + 4 wycieczki" /></Field>
                <Field label="Rodzaj">
                  <select className={inputCls} value={s.kind} onChange={(e) => set((x) => { x.stages[i].kind = e.target.value as Stage['kind']; })}>
                    <option value="pobyt">pobyt</option><option value="przejazd">przejazd</option><option value="wypoczynek">wypoczynek</option>
                  </select>
                </Field>
                <Field label="Od"><input type="date" className={inputCls} value={s.from} onChange={(e) => set((x) => { x.stages[i].from = e.target.value; })} /></Field>
                <Field label="Do"><input type="date" className={inputCls} value={s.to} onChange={(e) => set((x) => { x.stages[i].to = e.target.value; })} /></Field>
                <RowTools onUp={i ? () => set((x) => { x.stages = move(x.stages, i, -1); }) : undefined} onDown={i < t.stages.length - 1 ? () => set((x) => { x.stages = move(x.stages, i, 1); }) : undefined} onDelete={() => set((x) => { x.stages.splice(i, 1); })} />
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-ink-soft">Opcjonalne: np. „pobyt w Tbilisi”, „przejazd do Kutaisi”.</p>}
      </Box>

      {/* DNI */}
      <section className="border-t-4 border-ink pt-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl">Dni podróży</h2>
          <Button size="sm" onClick={() => { set((x) => { const last = x.days[x.days.length - 1]; x.days.push(emptyDay(last ? addDays(last.date, 1) : x.start)); }); setDi(t.days.length); }}>
            <Plus size={14} /> Dodaj dzień
          </Button>
        </div>
        <div className="no-scrollbar -mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
          {t.days.map((d, i) => (
            <button key={d.id} type="button" onClick={() => { setDi(i); setPick(null); }}
              className={cx('shrink-0 rounded-md px-3.5 py-1.5 text-sm', i === di ? 'bg-brand text-black' : 'bg-paper-2 hover:bg-brand-soft')}>
              <b>Dzień {i + 1}</b> <span className={i === di ? 'text-black/70' : 'text-ink-soft'}>{fmtDayShort(d.date)}{d.city ? `, ${d.city}` : ''}</span>
            </button>
          ))}
        </div>

        {day ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div className="space-y-6">
              <div className="grid gap-3 sm:grid-cols-[150px_1fr]">
                <Field label="Data"><input type="date" className={inputCls} value={day.date} onChange={(e) => setDay((d) => { d.date = e.target.value; })} /></Field>
                <Field label="Miasto / region"><input className={inputCls} value={day.city} onChange={(e) => setDay((d) => { d.city = e.target.value; })} placeholder="Tbilisi" /></Field>
                <Field label="Tytuł dnia" className="sm:col-span-2"><input className={inputCls} value={day.title} onChange={(e) => setDay((d) => { d.title = e.target.value; })} placeholder="Stare Miasto i Kroniki Gruzji" /></Field>
                <Field label="Wprowadzenie do dnia" className="sm:col-span-2"><textarea rows={2} className={inputCls} value={day.intro || ''} onChange={(e) => setDay((d) => { d.intro = e.target.value; })} /></Field>
                <Field label="Porady organizacyjne" hint="Jedna porada w linii" className="sm:col-span-2">
                  <textarea rows={3} className={inputCls} value={(day.tips || []).join('\n')} onChange={(e) => setDay((d) => { d.tips = e.target.value.split('\n'); })}
                    onBlur={() => setDay((d) => { d.tips = (d.tips || []).map((x) => x.trim()).filter(Boolean); })} />
                </Field>
              </div>

              {/* Punkty */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-lg">Harmonogram</h3>
                  <Button size="sm" onClick={() => setDay((d) => { d.points.push({ id: uid('p'), time: '', title: '', category: 'zabytek' }); })}><Plus size={14} /> Punkt</Button>
                </div>
                <div className="space-y-3">
                  {day.points.map((p, i) => {
                    const up = (fn: (x: Point) => void) => setDay((d) => fn(d.points[i]));
                    return (
                      <div key={p.id} className={cx('rounded-lg border-2 bg-paper-2 p-3', pick?.id === p.id ? 'border-brand' : 'border-transparent')}>
                        <div className="grid gap-2 sm:grid-cols-[130px_1fr_150px_auto] sm:items-end">
                          <Field label="Godzina"><input className={cx(inputCls, 'tnum')} value={p.time} onChange={(e) => up((x) => { x.time = e.target.value; })} placeholder="11:00–12:00" /></Field>
                          <Field label="Nazwa"><input className={inputCls} value={p.title} onChange={(e) => up((x) => { x.title = e.target.value; })} /></Field>
                          <Field label="Kategoria">
                            <select className={inputCls} value={p.category} onChange={(e) => up((x) => { x.category = e.target.value as Category; })}>
                              {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY[c].label}</option>)}
                            </select>
                          </Field>
                          <RowTools
                            onUp={i ? () => setDay((d) => { d.points = move(d.points, i, -1); }) : undefined}
                            onDown={i < day.points.length - 1 ? () => setDay((d) => { d.points = move(d.points, i, 1); }) : undefined}
                            onDelete={() => setDay((d) => { d.points.splice(i, 1); })}
                          />
                        </div>
                        <textarea rows={2} className={cx(inputCls, 'mt-2')} placeholder="Opis miejsca (pokazuje się też w dymku na mapie)" value={p.desc || ''} onChange={(e) => up((x) => { x.desc = e.target.value; })} />
                        <div className="mt-2 grid gap-2 sm:grid-cols-[200px_1fr]">
                          <GpsInput lat={p.lat} lng={p.lng} onChange={(a, b) => up((x) => { x.lat = a; x.lng = b; })} />
                          <input className={inputCls} placeholder="Link, np. bilet albo strona (opcjonalnie)" value={p.link || ''} onChange={(e) => up((x) => { x.link = e.target.value || undefined; })} />
                        </div>
                        <input className={cx(inputCls, 'mt-2')} placeholder="Link do zdjęcia miejsca (https://…, opcjonalnie)" aria-label="Link do zdjęcia miejsca" value={p.photo || ''} onChange={(e) => up((x) => { x.photo = e.target.value.trim() || undefined; })} />
                        <div className="mt-1 flex flex-wrap gap-1">
                          {findBtn(`${p.title} ${day.city}`, p.id, (a, b) => up((x) => { x.lat = a; x.lng = b; }))}
                          {pickBtn('p', p.id)}
                          {!hasGeo(p) && p.category !== 'transport' && <span className="self-center text-xs text-ink-soft">bez GPS nie pojawi się na mapie</span>}
                        </div>
                      </div>
                    );
                  })}
                  {!day.points.length && <p className="text-sm text-ink-soft">Brak punktów. Dodaj pierwszy: godzinę, nazwę i GPS.</p>}
                </div>
              </div>

              {/* Wycieczki */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-lg">Wycieczki zorganizowane / transfery</h3>
                  <Button size="sm" onClick={() => setDay((d) => { d.tours.push({ id: uid('t'), title: d.title, status: 'wykupiona', provider: 'GetYourGuide' }); })}><Plus size={14} /> Wycieczka</Button>
                </div>
                <div className="space-y-3">
                  {day.tours.map((tr, i) => {
                    const up = (fn: (x: Tour) => void) => setDay((d) => fn(d.tours[i]));
                    return (
                      <div key={tr.id} className="rounded-lg bg-ok-soft p-3">
                        <div className="grid gap-2 sm:grid-cols-[1fr_150px_auto] sm:items-end">
                          <Field label="Nazwa"><input className={inputCls} value={tr.title} onChange={(e) => up((x) => { x.title = e.target.value; })} /></Field>
                          <Field label="Godziny"><input className={cx(inputCls, 'tnum')} value={tr.time || ''} onChange={(e) => up((x) => { x.time = e.target.value; })} placeholder="08:00–20:00" /></Field>
                          <RowTools onDelete={() => setDay((d) => { d.tours.splice(i, 1); })} />
                        </div>
                        <div className="mt-2 grid gap-2 sm:grid-cols-3">
                          <select className={inputCls} value={tr.status} onChange={(e) => up((x) => { x.status = e.target.value as Tour['status']; })} aria-label="Status">
                            <option value="wykupiona">wykupiona</option><option value="planowana">planowana</option>
                          </select>
                          <select className={inputCls} value={tr.kind || 'wycieczka'} onChange={(e) => up((x) => { x.kind = e.target.value as Tour['kind']; })} aria-label="Rodzaj">
                            <option value="wycieczka">wycieczka</option><option value="transfer">transfer</option>
                          </select>
                          <input className={inputCls} value={tr.provider || ''} onChange={(e) => up((x) => { x.provider = e.target.value; })} placeholder="Organizator" aria-label="Organizator" />
                        </div>
                        <input className={cx(inputCls, 'mt-2')} placeholder="Link do vouchera / oferty" value={tr.link || ''} onChange={(e) => up((x) => { x.link = e.target.value || undefined; })} />
                        <textarea rows={2} className={cx(inputCls, 'mt-2')} placeholder="Opis trasy" value={tr.desc || ''} onChange={(e) => up((x) => { x.desc = e.target.value; })} />
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <div className="w-[200px]"><GpsInput lat={tr.lat} lng={tr.lng} onChange={(a, b) => up((x) => { x.lat = a; x.lng = b; })} /></div>
                          {pickBtn('t', tr.id)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Restauracje */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-lg">Restauracje</h3>
                  <Button size="sm" onClick={() => setDay((d) => { d.restaurants.push({ id: uid('r'), meal: 'Obiad', name: '', dishes: [] }); })}><Plus size={14} /> Restauracja</Button>
                </div>
                <div className="space-y-3">
                  {day.restaurants.map((r, i) => {
                    const up = (fn: (x: Restaurant) => void) => setDay((d) => fn(d.restaurants[i]));
                    return (
                      <div key={r.id} className="rounded-lg bg-food-soft p-3">
                        <div className="grid gap-2 sm:grid-cols-[130px_100px_1fr_auto] sm:items-end">
                          <Field label="Posiłek"><input className={inputCls} list="meals" value={r.meal} onChange={(e) => up((x) => { x.meal = e.target.value; })} /></Field>
                          <Field label="Godzina"><input className={cx(inputCls, 'tnum')} value={r.time || ''} onChange={(e) => up((x) => { x.time = e.target.value; })} /></Field>
                          <Field label="Nazwa"><input className={inputCls} value={r.name} onChange={(e) => up((x) => { x.name = e.target.value; })} /></Field>
                          <RowTools onDelete={() => setDay((d) => { d.restaurants.splice(i, 1); })} />
                        </div>
                        <datalist id="meals">{['Śniadanie', 'Obiad', 'Kolacja', 'Kawa', 'Przekąska'].map((m) => <option key={m} value={m} />)}</datalist>
                        <input className={cx(inputCls, 'mt-2')} placeholder="Adres" value={r.address || ''} onChange={(e) => up((x) => { x.address = e.target.value; })} />
                        <input className={cx(inputCls, 'mt-2')} placeholder="Polecane dania (oddziel przecinkami)" value={r.dishes.join(', ')}
                          onChange={(e) => up((x) => { x.dishes = e.target.value.split(',').map((s) => s.trimStart()); })}
                          onBlur={() => up((x) => { x.dishes = x.dishes.map((s) => s.trim()).filter(Boolean); })} />
                        <textarea rows={2} className={cx(inputCls, 'mt-2')} placeholder="Klimat, opis" value={r.desc || ''} onChange={(e) => up((x) => { x.desc = e.target.value; })} />
                        <input className={cx(inputCls, 'mt-2')} placeholder="Rezerwacja (np. „Stolik potwierdzony na 19:00”)" value={r.reservation || ''} onChange={(e) => up((x) => { x.reservation = e.target.value; })} />
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <div className="w-[200px]"><GpsInput lat={r.lat} lng={r.lng} onChange={(a, b) => up((x) => { x.lat = a; x.lng = b; })} /></div>
                          {findBtn(`${r.name} ${r.address || day.city}`, r.id, (a, b) => up((x) => { x.lat = a; x.lng = b; }))}
                          {pickBtn('r', r.id)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Nocleg i linki */}
              <div className="grid gap-3 rounded-lg bg-paper-2 p-3 sm:grid-cols-2">
                <Field label="Nocleg: nazwa"><input className={inputCls} value={day.stay?.name || ''} onChange={(e) => setDay((d) => { d.stay = e.target.value ? { ...d.stay, name: e.target.value } : undefined; })} /></Field>
                <Field label="Nocleg: adres"><input className={inputCls} value={day.stay?.address || ''} disabled={!day.stay} onChange={(e) => setDay((d) => { if (d.stay) d.stay.address = e.target.value; })} /></Field>
                {day.stay && (
                  <div className="flex flex-wrap items-center gap-1 sm:col-span-2">
                    <div className="w-[200px]"><GpsInput lat={day.stay.lat} lng={day.stay.lng} onChange={(a, b) => setDay((d) => { if (d.stay) { d.stay.lat = a; d.stay.lng = b; } })} /></div>
                    {pickBtn('s', 'stay')}
                  </div>
                )}
                <Field label="Linki dnia" hint="Każdy w nowej linii: Nazwa | https://…" className="sm:col-span-2">
                  <textarea rows={2} className={inputCls} value={(day.links || []).map((l) => `${l.label} | ${l.url}`).join('\n')}
                    onChange={(e) => setDay((d) => { d.links = e.target.value.split('\n').map((ln) => { const [a, ...b] = ln.split('|'); const url = b.join('|').trim() || a.trim(); return { label: b.length ? a.trim() : 'Link', url }; }).filter((l) => l.url); })} />
                </Field>
              </div>

              <div className="flex justify-end">
                <Button variant="danger" size="sm" onClick={() => { if (confirm(`Usunąć dzień ${di + 1}?`)) { set((x) => { x.days.splice(di, 1); }); setDi(Math.max(0, di - 1)); } }}>
                  <Trash2 size={14} /> Usuń ten dzień
                </Button>
              </div>
            </div>

            <div>
              <div className="lg:sticky lg:top-24">
                <div className="mb-2 text-sm font-semibold">Podgląd mapy dnia {pick && <span className="text-brand-deep">: kliknij miejsce, żeby ustawić GPS</span>}</div>
                <TripMap stops={stops} fitKey={`${di}-${stops.length}`} onMapClick={onMapClick} className={cx('h-[360px] lg:h-[520px]', pick && 'ring-2 ring-brand [&_.leaflet-container]:cursor-crosshair')} />
              </div>
            </div>
          </div>
        ) : <p className="text-ink-soft">Dodaj pierwszy dzień.</p>}
      </section>

      <Box title="Do potwierdzenia przed wyjazdem">
        <textarea rows={4} className={inputCls} placeholder="Jedna rzecz w linii" value={(t.checklist || []).map((c) => c.text).join('\n')}
          onChange={(e) => set((x) => { const old = x.checklist || []; x.checklist = e.target.value.split('\n').map((text, i) => ({ id: old[i]?.id || uid('c'), text, done: old[i]?.done || false })); })}
          onBlur={() => set((x) => { x.checklist = (x.checklist || []).filter((c) => c.text.trim()); })} />
      </Box>

      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-[1050] border-t border-line bg-surface/95 backdrop-blur md:bottom-0">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3 md:px-6">
          <span className="hidden text-sm text-ink-soft sm:block">{t.days.length} dni, {t.days.reduce((s, d) => s + d.points.length, 0)} punktów. Zapis w tej przeglądarce.</span>
          <div className="ml-auto flex gap-2">
            <Button onClick={() => (isNew ? go('/') : go(`/trip/${t.id}`))}>Anuluj</Button>
            <Button variant="primary" onClick={save}><Save size={16} aria-hidden /> Zapisz podróż</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Kreator nowej podróży ---------- */
export default function NewTrip({ mode: initialMode }: { mode?: string | null }) {
  const [mode, setMode] = useState<'choose' | 'paste' | 'form'>(initialMode === 'paste' || initialMode === 'form' ? initialMode : 'choose');
  const [text, setText] = useState('');
  const [res, setRes] = useState<ParseResult | null>(null);
  const [fileName, setFileName] = useState('');
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  // plan z pliku HTML, którego zdjęcia leżą w folderze obok: czeka, aż wskażesz ten folder
  const [waiting, setWaiting] = useState<ParseResult | null>(null);
  const [busy, setBusy] = useState(false);

  const show = (r: ParseResult) => {
    setRes(r);
    setWaiting(null);
    setMode('form');
    window.scrollTo({ top: 0 });
  };
  const run = (src: string) => {
    const r = parsePlan(src);
    if (localPhotoNames(r.trip).length) setWaiting(r);
    else show(r);
  };
  const withPhotos = async (files: File[]) => {
    if (!waiting) return;
    setBusy(true);
    const { trip, found } = await attachLocalPhotos(waiting.trip, files, (f) => compressImage(f, 960, 0.72));
    setBusy(false);
    toast(found ? `Dołączono ${found} ${found === 1 ? 'zdjęcie' : found < 5 ? 'zdjęcia' : 'zdjęć'} z rozmowy` : 'W tym folderze nie ma zdjęć z tej rozmowy');
    show({ ...waiting, trip });
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-8 md:px-6">
      <div className="mb-8">
        <a href="#/planowane/dodaj" className="text-sm font-bold text-ink-soft hover:text-ink">Wycieczki planowane</a>
        <h1 className="mt-3 font-display text-[clamp(32px,5vw,56px)] font-black uppercase leading-[0.95]">{mode === 'paste' ? 'Wczytaj plan' : 'Nowa wycieczka'}</h1>
      </div>

      {mode === 'choose' && (
        <div className="grid gap-4 pb-16 md:grid-cols-2">
          <button onClick={() => setMode('paste')} className="group rounded-xl border-2 border-line bg-surface p-6 text-left transition-colors hover:border-brand">
            <span className="mb-4 grid h-12 w-12 place-items-center rounded-md bg-brand text-black"><Bot size={24} aria-hidden /></span>
            <h2 className="text-2xl">Wklej plan z ChatGPT</h2>
            <p className="mt-2 text-ink-soft">Wklej tekst albo wgraj zapisany plik HTML rozmowy. Aplikacja sama wyłapie dni, godziny, atrakcje, GPS, restauracje, wycieczki i linki. Potem poprawisz to, co trzeba.</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-deep group-hover:underline"><Wand2 size={16} aria-hidden /> Importer planów</span>
          </button>
          <button onClick={() => { setRes(null); setMode('form'); }} className="group rounded-xl border-2 border-line bg-surface p-6 text-left transition-colors hover:border-brand">
            <span className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-paper-2 text-ink"><ListChecks size={24} aria-hidden /></span>
            <h2 className="text-2xl">Formularz krok po kroku</h2>
            <p className="mt-2 text-ink-soft">Tytuł, daty, a potem dzień po dniu: punkty z godzinami, GPS z podglądem na mapie, restauracje i wycieczki. Dobre też dla podróży z archiwum.</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-deep group-hover:underline"><Plus size={16} aria-hidden /> Zacznij od pustej</span>
          </button>
        </div>
      )}

      {mode === 'paste' && (
        <div className="grid gap-6 pb-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Card className="p-5 md:p-6">
            <h2 className="mb-1 text-2xl">Wklej plan</h2>
            <p className="mb-3 text-sm text-ink-soft">Cały tekst odpowiedzi z ChatGPT. Najlepiej przyciskiem „Kopiuj” pod odpowiedzią, wtedy zostają też linki.</p>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={16} className={cx(inputCls, 'font-mono text-[13px] leading-5')}
              placeholder={'Gruzja 2027 – szczegółowy plan podróży\nTbilisi • Kazbegi • Kutaisi\n\n18 września 2027 (sobota) – Tbilisi: Stare Miasto\nGodzina | Atrakcja\n11:00–12:00 | Pomnik Kroniki Gruzji – … GPS: 41.7708, 44.8105\n…'} aria-label="Tekst planu" />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="primary" disabled={text.trim().length < 20} onClick={() => run(text)}><Sparkles size={16} aria-hidden /> Rozpoznaj plan</Button>
              <Button onClick={async () => { try { const v = await navigator.clipboard.readText(); setText(v); } catch { toast('Wklej ręcznie (Ctrl+V)'); } }}><ClipboardPaste size={16} aria-hidden /> Wklej ze schowka</Button>
              <Button variant="quiet" onClick={() => go('/planowane/dodaj')}>Wróć</Button>
            </div>
          </Card>
          <Card className="p-5 md:p-6">
            <h2 className="mb-1 text-2xl">Albo wgraj plik</h2>
            <p className="mb-4 text-sm text-ink-soft">
              Otwórz rozmowę (lub link udostępniania) w przeglądarce, przewiń do końca i zapisz stronę: <b>Ctrl+S</b>, potem <b>„Strona internetowa, kompletna”</b>. Wgraj tutaj plik <code>.html</code>: linki do wycieczek i biletów zostaną odczytane, a potem wskażesz folder ze zdjęciami z rozmowy.
            </p>
            <button onClick={() => file.current?.click()} className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line px-4 py-10 text-ink-soft transition-colors hover:border-brand hover:text-brand-deep">
              <FileUp size={28} aria-hidden />
              <span className="font-semibold">{fileName || 'Wybierz plik .html, .txt lub .md'}</span>
            </button>
            {waiting && (
              <div className="mt-4 rounded-xl border-2 border-brand bg-brand-soft p-4" role="status">
                <p className="font-bold">Plan ma {localPhotoNames(waiting.trip).length} zdjęć z rozmowy</p>
                <p className="mt-1 text-sm text-ink-soft">
                  Przeglądarka zapisała je w folderze obok pliku, jego nazwa kończy się na <code>_files</code>. Wskaż ten folder, a zdjęcia trafią do miejsc i na okładkę.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="primary" disabled={busy} onClick={() => folder.current?.click()}><FileUp size={16} aria-hidden /> {busy ? 'Dołączam zdjęcia…' : 'Wybierz folder ze zdjęciami'}</Button>
                  <Button variant="quiet" disabled={busy} onClick={() => attachLocalPhotos(waiting.trip, [], async () => '').then(({ trip }) => show({ ...waiting, trip }))}>Pomiń zdjęcia</Button>
                </div>
                <input ref={folder} type="file" multiple hidden {...{ webkitdirectory: '', directory: '' }} onChange={(e) => {
                  const fs = [...(e.target.files || [])]; e.target.value = '';
                  if (fs.length) withPhotos(fs);
                }} />
              </div>
            )}
            <input ref={file} type="file" accept=".html,.htm,.txt,.md,text/html,text/plain" hidden onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = '';
              if (!f) return;
              setFileName(f.name);
              const raw = await f.text();
              const isHtml = /\.html?$/i.test(f.name) || /<html|<body|<div/i.test(raw.slice(0, 2000));
              const src = isHtml ? htmlToPlanText(raw) : raw;
              if (src.trim().length < 20) return toast('Nie znalazłem treści planu w tym pliku');
              setText(src);
              run(src);
            }} />
          </Card>
        </div>
      )}

      {mode === 'form' && (
        <TripForm
          key={res?.trip.id || 'empty'}
          isNew
          initial={res?.trip || emptyTrip()}
          banner={res && (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 bg-ok-soft px-5 py-3">
                <CheckCircle2 size={18} className="text-ok" aria-hidden />
                <b className="text-ok">Plan rozpoznany</b>
                <span className="text-sm text-ink-soft">Sprawdź i popraw poniżej, potem „Zapisz podróż”.</span>
                <Button size="sm" variant="quiet" className="ml-auto" onClick={() => setMode('paste')}>Wróć do tekstu</Button>
              </div>
              <div className="grid grid-cols-3 gap-4 p-5 sm:grid-cols-6">
                {[
                  ['dni', res.stats.days], ['punktów', res.stats.points], ['z GPS', res.stats.withGps],
                  ['restauracji', res.stats.restaurants], ['wycieczek', res.stats.tours], ['linków', res.stats.links],
                ].map(([l, n]) => (
                  <div key={l as string}><div className="font-display text-3xl font-extrabold tnum">{n}</div><div className="text-xs text-ink-soft">{l}</div></div>
                ))}
              </div>
              {res.warnings.map((w) => (
                <p key={w} className="flex items-start gap-2 border-t border-line px-5 py-2.5 text-sm text-ink-soft"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-food-ink" aria-hidden /> {w}</p>
              ))}
            </Card>
          )}
        />
      )}
    </div>
  );
}
