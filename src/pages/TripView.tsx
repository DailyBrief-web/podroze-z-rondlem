import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, BedDouble, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, Download, ExternalLink,
  Info, Lightbulb, Link2, List, Map as MapIcon, MapPin, MoreHorizontal, Pencil, RotateCcw, Share2, Ticket, Trash2, Archive, Navigation,
} from 'lucide-react';
import type { Day, Point, Restaurant, Tour, Trip } from '../types';
import { go, useStore } from '../lib/store';
import {
  CATEGORY, dayStops, daysBetween, download, fmtDay, fmtDayShort, fmtWeekday, hasGeo, mapsUrl, plural, pointsDone, todayISO, tripStops, copyText,
} from '../lib/utils';
import type { Stop } from '../lib/utils';
import { shareUrl } from '../lib/media';
import TripMap from '../components/TripMap';
import { Cover } from '../components/Art';
import { Badge, Button, Card, CategoryDot, GpsChip, LinkButton, RouteLine, Stars, cx, useToast } from '../components/ui';
import Memories from './Memories';

const near = (a: { lat: number; lng: number }, b: { lat?: number | null; lng?: number | null }) =>
  b.lat != null && b.lng != null && Math.abs(a.lat - b.lat) < 0.00015 && Math.abs(a.lng - b.lng) < 0.00015;

interface Ctx {
  trip: Trip;
  readOnly: boolean;
  edit: (fn: (t: Trip) => void) => void;
  focus: (lat?: number | null, lng?: number | null, key?: string) => void;
}

/* ---------------- Oś czasu dnia ---------------- */
function PointRow({ p, n, ctx, dayIdx, isArchive }: { p: Point; n: number; ctx: Ctx; dayIdx: number; isArchive: boolean }) {
  const geo = hasGeo(p);
  const setP = (fn: (x: Point) => void) =>
    ctx.edit((t) => { const x = t.days[dayIdx].points.find((q) => q.id === p.id); if (x) fn(x); });
  return (
    <li className="group relative flex gap-3 py-3.5 sm:gap-4">
      <div className="w-[76px] shrink-0 pt-1 text-right font-display text-[15px] font-bold leading-[20px] text-ink tnum sm:w-[100px] sm:text-[17px]">
        {p.time.split(/\s*[–—-]\s*/).map((x, i) => <div key={i} className={i ? 'text-[13px] font-medium text-ink-soft sm:text-[14px]' : ''}>{x}</div>)}
      </div>
      <div className="relative z-[1]">
        <CategoryDot category={p.category} n={geo ? n : undefined} />
      </div>
      <div className={cx('min-w-0 flex-1 pt-1', p.done && 'opacity-90')}>
        <div className="flex items-start gap-2">
          <h4
            className={cx('flex-1 font-sans text-[18px] font-bold leading-snug', geo && 'cursor-pointer hover:text-brand-deep')}
            onClick={() => geo && ctx.focus(p.lat, p.lng, p.id)}
          >
            {p.title}
          </h4>
          {!ctx.readOnly && (
            <button
              type="button"
              onClick={() => setP((x) => { x.done = !x.done; })}
              className={cx('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors', p.done ? 'border-ok bg-ok text-black' : 'border-line text-transparent hover:border-ok hover:text-ok')}
              aria-pressed={!!p.done}
              title={p.done ? 'Zrealizowano' : 'Oznacz jako zrealizowane'}
              aria-label={p.done ? 'Zrealizowano — kliknij, żeby cofnąć' : 'Oznacz jako zrealizowane'}
            >
              <Check size={14} strokeWidth={3} />
            </button>
          )}
        </div>
        <div className="mt-0.5 text-xs font-semibold" style={{ color: CATEGORY[p.category].pin }}>{CATEGORY[p.category].label}</div>
        {p.desc && <p className="mt-1.5 text-sm text-ink-soft">{p.desc}</p>}
        {p.photo && (
          <img
            src={p.photo}
            alt={p.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="mt-3 aspect-[16/9] w-full max-w-[420px] rounded-lg border border-line bg-paper-2 object-cover"
          />
        )}
        {(geo || p.link || isArchive || p.rating) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {geo && <GpsChip lat={p.lat!} lng={p.lng!} />}
            {geo && (
              <button type="button" onClick={() => ctx.focus(p.lat, p.lng, p.id)} className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-bold text-brand-deep hover:bg-brand-soft">
                <MapIcon size={13} aria-hidden /> Pokaż na mapie
              </button>
            )}
            {p.link && (
              <a href={p.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-bold text-brand-deep hover:bg-brand-soft">
                <ExternalLink size={13} aria-hidden /> {p.linkLabel || 'Link'}
              </a>
            )}
            {(isArchive || p.rating) && p.category !== 'transport' && (
              <span className="ml-auto"><Stars value={p.rating} onChange={ctx.readOnly ? undefined : (v) => setP((x) => { x.rating = v; })} size={15} /></span>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function TourCard({ t, ctx }: { t: Tour; ctx: Ctx }) {
  const transfer = t.kind === 'transfer';
  return (
    <div className="overflow-hidden rounded-xl border-2 border-ok">
      <div className="flex flex-wrap items-center gap-2 bg-ok px-5 py-2 text-black">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold"><CheckCircle2 size={16} aria-hidden /> {transfer ? 'Transfer wykupiony' : 'Wycieczka wykupiona'}{t.provider && <span className="font-normal opacity-90">w {t.provider}</span>}</span>
        {t.time && <span className="ml-auto inline-flex items-center gap-1.5 font-display text-[16px] font-bold leading-none tnum"><Clock size={16} aria-hidden /> {t.time}</span>}
      </div>
      <div className="p-5">
        <h4 className="text-2xl">{t.title}</h4>
        {t.desc && <p className="mt-1.5 text-sm text-ink-soft">{t.desc}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {t.link && (
            <LinkButton href={t.link} external variant="primary" size="sm">
              <Ticket size={15} aria-hidden /> Otwórz voucher{t.provider ? ` w ${t.provider}` : ''} <ExternalLink size={13} aria-hidden />
            </LinkButton>
          )}
          {hasGeo(t) && <GpsChip lat={t.lat!} lng={t.lng!} />}
          {hasGeo(t) && (
            <button type="button" onClick={() => ctx.focus(t.lat, t.lng, t.id)} className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-bold text-brand-deep hover:bg-brand-soft">
              <MapIcon size={13} aria-hidden /> Główny punkt na mapie
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function RestaurantCard({ r, ctx, dayIdx, isArchive }: { r: Restaurant; ctx: Ctx; dayIdx: number; isArchive: boolean }) {
  const confirmed = /potwierdz|zarezerwowan/i.test(r.reservation || '');
  return (
    <div className="rounded-xl bg-food-soft p-5">
      <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-food-ink">
        <span className="first-letter:uppercase">{r.meal}</span>{r.time && <span className="font-display text-[15px] leading-none tnum">{r.time}</span>}
        {(isArchive || r.rating) && (
          <span className="ml-auto">
            <Stars value={r.rating} size={15} onChange={ctx.readOnly ? undefined : (v) => ctx.edit((t) => { const x = t.days[dayIdx].restaurants.find((q) => q.id === r.id); if (x) x.rating = v; })} />
          </span>
        )}
      </div>
      <h4 className="mt-1 text-2xl">{r.name}</h4>
      {r.address && <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-soft"><MapPin size={15} className="mt-0.5 shrink-0" aria-hidden /> {r.address}</p>}
      {r.desc && <p className="mt-2 text-sm">{r.desc}</p>}
      {r.dishes.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-xs font-bold text-food-ink">Polecane dania</div>
          <div className="flex flex-wrap gap-1.5">
            {r.dishes.map((d) => <span key={d} className="rounded bg-surface px-2 py-1 text-[14px] font-semibold">{d}</span>)}
          </div>
        </div>
      )}
      {r.reservation && (
        <p className={cx('mt-3 flex items-start gap-1.5 text-sm', confirmed ? 'text-ok font-semibold' : 'text-ink-soft')}>
          {confirmed ? <CheckCircle2 size={15} className="mt-0.5 shrink-0" aria-hidden /> : <Info size={15} className="mt-0.5 shrink-0" aria-hidden />} {r.reservation}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {hasGeo(r) && <GpsChip lat={r.lat!} lng={r.lng!} />}
        {hasGeo(r) && (
          <button type="button" onClick={() => ctx.focus(r.lat, r.lng, r.pointId || r.id)} className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-bold text-food-ink hover:bg-surface">
            <MapIcon size={13} aria-hidden /> Pokaż na mapie
          </button>
        )}
        {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-bold text-food-ink"><ExternalLink size={13} aria-hidden /> Strona</a>}
      </div>
    </div>
  );
}

function DayPanel({ day, idx, ctx, total }: { day: Day; idx: number; ctx: Ctx; total: number }) {
  const isArchive = ctx.trip.status === 'archive';
  const stopsNumbers = useMemo(() => {
    const m = new Map<string, number>();
    dayStops(day, idx).forEach((s) => m.set(s.key, s.n));
    return m;
  }, [day, idx]);
  return (
    <div className="anim-rise" key={day.id}>
      <header className="flex items-start gap-4 sm:gap-5">
        <div className="min-w-[64px] shrink-0 text-center leading-none sm:min-w-[80px]" aria-hidden>
          <div className="text-sm font-bold text-brand">dzień</div>
          <div className="mt-1 font-display text-[64px] font-black leading-[0.85] text-brand tnum sm:text-[84px]">{idx + 1}</div>
        </div>
        <div className="min-w-0 pt-1">
          <p className="text-sm font-semibold text-ink-soft"><span className="sr-only">Dzień {idx + 1}, </span><span className="first-letter:uppercase inline-block">{fmtWeekday(day.date)}</span>, {fmtDay(day.date)}, {day.city}</p>
          <h2 className="mt-1 text-[clamp(22px,3.4vw,34px)] leading-[1.1]">{day.title}</h2>
        </div>
      </header>
      {day.intro && <p className="mt-4 max-w-[68ch] text-[17px] leading-7">{day.intro}</p>}

      {!!day.tips?.length && (
        <div className="mt-5 rounded-xl bg-paper-2 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold"><Lightbulb size={16} className="text-brand" aria-hidden /> Porady na ten dzień</div>
          <ul className="space-y-1.5 text-sm">
            {day.tips.map((t, i) => <li key={i} className="flex gap-2"><span className="mt-[9px] h-0.5 w-2.5 shrink-0 bg-brand" />{t}</li>)}
          </ul>
        </div>
      )}

      {day.tours.length > 0 && (
        <div className="mt-6 space-y-3">{day.tours.map((t) => <TourCard key={t.id} t={t} ctx={ctx} />)}</div>
      )}

      {day.points.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-1 text-2xl">Plan dnia</h3>
          <ol className="relative divide-y divide-line/70 before:absolute before:bottom-6 before:left-[106px] before:top-6 before:w-px before:bg-line sm:before:left-[134px]">
            {day.points.map((p) => <PointRow key={p.id} p={p} n={stopsNumbers.get(p.id) || 0} ctx={ctx} dayIdx={idx} isArchive={isArchive} />)}
          </ol>
        </section>
      )}

      {day.restaurants.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-3 text-2xl">Gdzie zjeść tego dnia</h3>
          <div className="grid gap-3 xl:grid-cols-2">{day.restaurants.map((r) => <RestaurantCard key={r.id} r={r} ctx={ctx} dayIdx={idx} isArchive={isArchive} />)}</div>
        </section>
      )}

      {day.stay && (
        <Card className="mt-6 flex flex-wrap items-center gap-3 p-4">
          <span className="grid h-10 w-10 place-items-center rounded-md bg-ink text-black"><BedDouble size={18} aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-ink-soft">Nocleg</div>
            <div className="font-semibold">{day.stay.name}</div>
            {day.stay.address && <div className="text-sm text-ink-soft">{day.stay.address}</div>}
          </div>
          <LinkButton
            size="sm"
            external
            href={hasGeo(day.stay) ? mapsUrl(day.stay.lat!, day.stay.lng!) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${day.stay.name} ${day.stay.address || ''}`)}`}
          >
            <Navigation size={14} aria-hidden /> Nawiguj
          </LinkButton>
        </Card>
      )}

      {!!day.links?.length && (
        <section className="mt-6">
          <h3 className="mb-2 text-2xl">Linki</h3>
          <div className="flex flex-wrap gap-2">
            {day.links.map((l) => (
              <LinkButton key={l.url} href={l.url} external size="sm"><Link2 size={14} aria-hidden /> {l.label}</LinkButton>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-5">
        <Button disabled={idx === 0} onClick={() => go(`/trip/${ctx.trip.id}?day=${idx - 1}`, true)}><ChevronLeft size={16} aria-hidden /> Poprzedni</Button>
        <span className="text-sm text-ink-soft tnum">dzień {idx + 1} z {total}</span>
        <Button disabled={idx === total - 1} onClick={() => go(`/trip/${ctx.trip.id}?day=${idx + 1}`, true)}>Następny <ChevronRight size={16} aria-hidden /></Button>
      </div>
    </div>
  );
}

/* ---------------- Przegląd całej trasy ---------------- */
function Overview({ ctx }: { ctx: Ctx }) {
  const { trip } = ctx;
  const total = Math.max(1, daysBetween(trip.start, trip.end) + 1);
  const kindTone = { pobyt: 'bg-brand', przejazd: 'bg-ink', wypoczynek: 'bg-ok' } as const;
  return (
    <div className="anim-rise">
      <h2 className="text-[clamp(24px,3.4vw,34px)] leading-[1.1]">{trip.days.length} {plural(trip.days.length, 'dzień', 'dni', 'dni')} w skrócie</h2>
      {trip.description && <p className="mt-3 max-w-[68ch] text-[17px] leading-7">{trip.description}</p>}
      {trip.note && <p className="mt-3 flex max-w-[68ch] gap-2 rounded-xl bg-paper-2 p-3 text-sm"><Info size={16} className="mt-0.5 shrink-0" aria-hidden />{trip.note}</p>}

      {trip.stages.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-3 text-2xl">Etapy podróży</h3>
          <div className="relative mb-4 hidden h-4 overflow-hidden rounded bg-paper-2 sm:block" aria-hidden>
            {trip.stages.map((s) => {
              const left = (daysBetween(trip.start, s.from) / total) * 100;
              const w = ((daysBetween(s.from, s.to) + 1) / total) * 100;
              return <span key={s.id} className={cx('absolute top-0 h-full border-x-2 border-paper', kindTone[s.kind])} style={{ left: `${left}%`, width: `${Math.max(w, 3)}%` }} />;
            })}
          </div>
          <ul className="space-y-2">
            {trip.stages.map((s) => (
              <li key={s.id} className="flex items-start gap-3 border-b border-line pb-2 last:border-0">
                <span className={cx('mt-1.5 h-3 w-3 shrink-0 rounded-sm', kindTone[s.kind])} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{s.label}</div>
                  <div className="text-sm text-ink-soft tnum">
                    {s.from === s.to ? fmtDay(s.from) : `${fmtDay(s.from)} – ${fmtDay(s.to)}`}, {s.kind === 'przejazd' ? 'przejazd' : s.kind === 'wypoczynek' ? 'wypoczynek' : 'pobyt'}
                    {s.base && `, baza: ${s.base}`}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h3 className="mb-3 text-2xl">Dzień po dniu</h3>
        <div className="border-t border-line">
          {trip.days.map((d, i) => {
            const isToday = d.date === todayISO();
            const tours = d.tours.filter((t) => t.kind !== 'transfer').length;
            return (
              <a key={d.id} href={`#/trip/${trip.id}?day=${i}`} onClick={(e) => { e.preventDefault(); go(`/trip/${trip.id}?day=${i}`, true); }}
                className="group flex items-center gap-4 border-b border-line py-3 transition-colors hover:bg-paper-2">
                <div className={cx('w-14 shrink-0 text-center font-display text-[32px] font-black leading-none tnum', isToday ? 'text-food' : 'text-brand')}>{i + 1}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-ink-soft tnum">{fmtDayShort(d.date)}, {d.city}{isToday && <b className="text-food"> (dzisiaj)</b>}</div>
                  <div className="truncate font-bold group-hover:text-brand-deep">{d.title}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {tours > 0 && <Badge tone="ok">Wycieczka wykupiona</Badge>}
                    {d.restaurants.length > 0 && <Badge tone="food">{d.restaurants.length} {plural(d.restaurants.length, 'restauracja', 'restauracje', 'restauracji')}</Badge>}
                    <Badge>{d.points.length} {plural(d.points.length, 'punkt', 'punkty', 'punktów')}</Badge>
                  </div>
                </div>
                <ChevronRight size={18} className="shrink-0 text-ink-soft" aria-hidden />
              </a>
            );
          })}
        </div>
      </section>

      {!!trip.checklist?.length && (
        <section className="mt-8">
          <h3 className="mb-3 text-2xl">Do potwierdzenia przed wyjazdem</h3>
          <Card className="divide-y divide-line">
            {trip.checklist.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-start gap-3 p-3.5 text-sm hover:bg-paper-2/60">
                <input
                  type="checkbox"
                  checked={c.done}
                  disabled={ctx.readOnly}
                  onChange={() => ctx.edit((t) => { const x = t.checklist!.find((q) => q.id === c.id); if (x) x.done = !x.done; })}
                  className="mt-1 h-4 w-4 accent-[#3DD6C0]"
                />
                <span className={cx(c.done && 'text-ink-soft line-through')}>{c.text}</span>
              </label>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}

/* ---------------- Menu akcji ---------------- */
function ActionsMenu({ trip }: { trip: Trip }) {
  const store = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', on);
    return () => document.removeEventListener('mousedown', on);
  }, []);
  const local = store.localIds.has(trip.id), remote = store.remoteIds.has(trip.id);
  const item = 'flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-paper-2';
  return (
    <div className="relative" ref={ref}>
      <Button onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu"><MoreHorizontal size={16} aria-hidden /> <span className="hidden sm:inline">Więcej</span></Button>
      {open && (
        <div role="menu" className="anim-rise absolute right-0 top-12 z-[1200] w-64 overflow-hidden rounded-md border border-line bg-surface py-1 shadow-float">
          <button className={item} onClick={async () => {
            const url = shareUrl(trip);
            if (navigator.share) { try { await navigator.share({ title: trip.title, url }); } catch { /* anulowano */ } }
            else if (await copyText(url)) toast('Skopiowano link do podróży');
            setOpen(false);
          }}><Share2 size={16} aria-hidden /> Udostępnij link</button>
          <button className={item} onClick={() => { download(`${trip.id}.json`, JSON.stringify(trip, null, 1)); setOpen(false); }}><Download size={16} aria-hidden /> Pobierz JSON tej podróży</button>
          <button className={item} onClick={() => {
            store.update(trip.id, (t) => ({ ...t, status: t.status === 'archive' ? 'planned' : 'archive' }));
            toast(trip.status === 'archive' ? 'Przeniesiono do planowanych' : 'Przeniesiono do zakończonych');
            setOpen(false);
          }}><Archive size={16} aria-hidden /> {trip.status === 'archive' ? 'Przenieś do planowanych' : 'Przenieś do zakończonych'}</button>
          {local && remote && (
            <button className={item} onClick={() => { if (confirm('Cofnąć zmiany z tej przeglądarki i wrócić do wersji z GitHuba?')) { store.revert(trip.id); toast('Przywrócono wersję z GitHuba'); } setOpen(false); }}>
              <RotateCcw size={16} aria-hidden /> Przywróć wersję z GitHuba
            </button>
          )}
          <button className={cx(item, 'text-danger')} onClick={() => {
            if (confirm(`Usunąć „${trip.title}” z tej przeglądarki?${remote ? ' (W repozytorium zostanie, dopóki nie wgrasz nowego trips.json.)' : ''}`)) { store.remove(trip.id); go(trip.status === 'archive' ? '/zakonczone' : '/planowane'); }
            setOpen(false);
          }}><Trash2 size={16} aria-hidden /> Usuń podróż</button>
        </div>
      )}
    </div>
  );
}

/* ---------------- Widok podróży ---------------- */
export default function TripView({ trip, dayParam, tabParam, readOnly = false }: { trip: Trip; dayParam: string | null; tabParam: string | null; readOnly?: boolean }) {
  const store = useStore();
  const toast = useToast();
  const isArchive = trip.status === 'archive';
  const tIdx = trip.days.findIndex((d) => d.date === todayISO());
  const dayIdx = dayParam === null ? -1 : Math.min(Math.max(Number(dayParam) || 0, -1), trip.days.length - 1);
  const view = tabParam === 'memories' ? 'memories' : 'plan';
  const [mobile, setMobile] = useState<'list' | 'map'>('list');
  const [active, setActive] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const chips = useRef<HTMLDivElement>(null);
  const mapWrap = useRef<HTMLDivElement>(null);
  const showMap = () => {
    setMobile('map');
    requestAnimationFrame(() => {
      const el = mapWrap.current;
      if (el && window.innerWidth < 1024) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 136 });
    });
  };
  const base = `/trip/${trip.id}`;

  const day = dayIdx >= 0 ? trip.days[dayIdx] : null;
  const stops: Stop[] = useMemo(() => (day && !showAll ? dayStops(day, dayIdx) : tripStops(trip)), [trip, day, dayIdx, showAll]);
  const wholeTrip = !day || showAll;

  useEffect(() => { setActive(null); }, [dayIdx, showAll]);
  useEffect(() => {
    const el = chips.current?.querySelector('[aria-current="true"]') as HTMLElement | null;
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [dayIdx]);

  const ctx: Ctx = {
    trip, readOnly,
    edit: (fn) => {
      if (readOnly) return;
      const err = store.update(trip.id, (t) => { fn(t); return t; });
      if (err) toast(err);
    },
    focus: (lat, lng, key) => {
      if (lat == null || lng == null) return;
      const s = stops.find((x) => (key && x.key === key) || near(x, { lat, lng }));
      showMap();
      setActive(null);
      requestAnimationFrame(() => setActive(s?.key || null));
    },
  };

  const pd = pointsDone(trip);
  const tabs = isArchive || trip.memories;

  return (
    <div className="pb-16">
      {/* NAGŁÓWEK */}
      <div className="mx-auto max-w-[1200px] px-4 pt-6 md:px-6 md:pt-8">
        <div className="mb-4 flex items-center justify-between gap-2">
          <a href={isArchive ? '#/zakonczone' : '#/planowane'} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
            <ArrowLeft size={16} aria-hidden /> {isArchive ? 'Wycieczki zakończone' : 'Wycieczki planowane'}
          </a>
          {!readOnly && (
            <div className="flex gap-2">
              <LinkButton href={`#${base}/edit`}><Pencil size={15} aria-hidden /> <span className="hidden sm:inline">Edytuj</span></LinkButton>
              <ActionsMenu trip={trip} />
            </div>
          )}
        </div>
        <div className="grid gap-6 md:grid-cols-[1fr_300px] md:items-end">
          <div>
            <div className="mb-2 flex flex-wrap gap-2">
              {isArchive ? <Badge tone="ok"><CheckCircle2 size={13} aria-hidden /> Zrealizowano</Badge> : <Badge tone="brand">Planowana</Badge>}
              <Badge>{trip.category}</Badge>
              {trip.sample && <Badge>Przykładowe dane</Badge>}
            </div>
            <h1 className="font-display text-[clamp(34px,5.5vw,60px)] font-black uppercase leading-[0.95]">{trip.title}</h1>
            {trip.subtitle && <p className="mt-2 text-lg text-ink-soft">{trip.subtitle}</p>}
            <RouteLine cities={trip.cities} className="mt-3 font-semibold" />
          </div>
          <div className="hidden aspect-[16/9] overflow-hidden rounded-2xl border-2 border-brand md:block" style={{ viewTransitionName: `cover-${trip.id}` }}><Cover trip={trip} /></div>
        </div>
        {tabs && (
          <div className="mt-6 flex gap-5 border-b border-line" role="tablist">
            {[['plan', 'Plan i mapa'], ['memories', `Wspomnienia${pd.total ? ` (${pd.done} z ${pd.total})` : ''}`]].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={view === k} onClick={() => go(`${base}${k === 'memories' ? '?tab=memories' : dayIdx >= 0 ? `?day=${dayIdx}` : ''}`, true)}
                className={cx('-mb-px whitespace-nowrap border-b-4 pb-2 font-display text-[14px] font-bold sm:text-[17px]', view === k ? 'border-brand text-ink' : 'border-transparent text-ink-soft hover:text-ink')}>
                {l}
              </button>
            ))}
          </div>
        )}
      </div>

      {view === 'memories' ? (
        <div className="mx-auto max-w-[1200px] px-4 pt-8 md:px-6"><Memories trip={trip} readOnly={readOnly} /></div>
      ) : (
        <>
          {/* PASEK DNI */}
          <div className="sticky top-16 z-[1000] mt-6 border-b border-line bg-paper/95 backdrop-blur">
            <div ref={chips} className="no-scrollbar mx-auto flex max-w-[1200px] gap-1.5 overflow-x-auto px-4 py-2.5 md:px-6" role="tablist" aria-label="Dni podróży">
              {[{ i: -1 }, ...trip.days.map((_, i) => ({ i }))].map(({ i }) => {
                const d = trip.days[i];
                const on = i === dayIdx;
                return (
                  <button
                    key={i}
                    role="tab"
                    aria-selected={on}
                    aria-current={on ? 'true' : undefined}
                    onClick={() => go(i < 0 ? base : `${base}?day=${i}`, true)}
                    className={cx(
                      'relative flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm transition-colors',
                      on ? 'bg-brand text-black' : 'bg-paper-2 text-ink hover:bg-brand-soft',
                    )}
                  >
                    {d ? (
                      <>
                        <span className="font-display text-[20px] font-bold leading-none tnum"><span className="sr-only">Dzień </span>{i + 1}</span>
                        <span className="leading-tight"><span className="block font-bold">{d.city}</span><span className={cx('block text-xs tnum', on ? 'text-black/70' : 'text-ink-soft')}>{fmtDayShort(d.date)}</span></span>
                        {i === tIdx && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-paper bg-food" title="Dzisiaj" />}
                      </>
                    ) : (
                      <span className="py-1.5 font-bold">Przegląd trasy</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* WIDOK DZIELONY */}
          <div className="mx-auto max-w-[1200px] px-4 pt-6 md:px-6 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-8">
            <div className={cx(mobile === 'map' && 'hidden lg:block')}>
              {tIdx >= 0 && dayIdx !== tIdx && (
                <button onClick={() => go(`${base}?day=${tIdx}`, true)} className="mb-5 flex w-full items-center gap-3 rounded-md bg-food px-4 py-3 text-left text-sm font-bold text-black hover:bg-food-ink">
                  <Navigation size={16} aria-hidden /> Jesteś w trasie. Pokaż dzisiejszy plan (dzień {tIdx + 1})
                </button>
              )}
              {day ? <DayPanel day={day} idx={dayIdx} ctx={ctx} total={trip.days.length} /> : <Overview ctx={ctx} />}
            </div>
            <div ref={mapWrap} className={cx('lg:block', mobile === 'list' && 'hidden')}>
              <div className="lg:sticky lg:top-[150px]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold">
                    {wholeTrip ? 'Cała podróż' : `Mapa dnia ${dayIdx + 1}`}
                    <span className="ml-1.5 font-normal text-ink-soft">({stops.length} {plural(stops.length, 'punkt', 'punkty', 'punktów')})</span>
                  </div>
                  {day && (
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink-soft">
                      <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="h-4 w-4 accent-[#00D538]" />
                      Pokaż całą podróż
                    </label>
                  )}
                </div>
                <TripMap
                  stops={stops}
                  activeKey={active}
                  onSelect={setActive}
                  labelByDay={wholeTrip}
                  fitKey={`${trip.id}-${dayIdx}-${showAll}-${mobile}-${stops.length}`}
                  className="h-[calc(100dvh-64px-64px-190px)] min-h-[360px] lg:h-[calc(100dvh-210px)]"
                />
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
                  {[['#00D538', 'atrakcje'], ['#FF6B4A', 'jedzenie'], ['#3DD6C0', 'wycieczki'], ['#E5EBE4', 'transport i nocleg']].map(([c, l]) => (
                    <span key={l} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: c }} />{l}</span>
                  ))}
                  {wholeTrip && <span>numer na pinezce to dzień podróży</span>}
                </div>
              </div>
            </div>
          </div>

          {/* Lista ↔ Mapa na telefonie */}
          <div className="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[1050] flex justify-center lg:hidden">
            <div className="flex rounded-lg border border-line bg-surface p-1 shadow-float" role="tablist" aria-label="Widok">
              {([['list', 'Lista', List], ['map', 'Mapa', MapIcon]] as const).map(([k, l, I]) => (
                <button key={k} role="tab" aria-selected={mobile === k} onClick={() => { if (k === 'map') showMap(); else { setMobile('list'); window.scrollTo({ top: 0 }); } }}
                  className={cx('inline-flex h-10 items-center gap-1.5 rounded-md px-5 text-sm font-bold transition-colors', mobile === k ? 'bg-brand text-black' : 'text-ink-soft')}>
                  <I size={16} aria-hidden /> {l}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
