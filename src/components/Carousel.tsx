import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Trip } from '../types';
import { daysBetween, fmtRange, plural, pointsDone, todayISO } from '../lib/utils';
import { Cover, Scene } from './Art';
import { RouteLine, cx } from './ui';

/**
 * Karuzela wycieczek w głąb: karta na środku stoi prosto, sąsiednie obracają się i cofają.
 * Przewijanie palcem, kółkiem, strzałkami na klawiaturze albo przyciskami po bokach.
 */
export default function Carousel({ trips, addCard, label }: { trips: Trip[]; addCard?: boolean; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const count = trips.length + (addCard ? 1 : 0);

  const layout = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let best = 0, bestD = Infinity;
    [...el.children].forEach((c, i) => {
      const card = c as HTMLElement;
      const center = card.offsetLeft + card.offsetWidth / 2;
      const o = (center - mid) / card.offsetWidth;
      if (Math.abs(o) < bestD) { bestD = Math.abs(o); best = i; }
      const a = Math.min(Math.abs(o), 2);
      const inner = card.firstElementChild as HTMLElement;
      inner.style.transform = calm ? '' : `perspective(1100px) rotateY(${Math.max(-2, Math.min(2, o)) * -16}deg) scale(${1 - a * 0.09})`;
      inner.style.opacity = String(1 - a * 0.28);
    });
    setCurrent(best);
  }, []);

  useEffect(() => {
    layout();
    const el = track.current;
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); };
    el?.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { el?.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, [layout, count]);

  const goTo = (i: number) => {
    const el = track.current;
    const card = el?.children[Math.max(0, Math.min(count - 1, i))] as HTMLElement | undefined;
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - el.clientWidth / 2, behavior: 'smooth' });
  };

  return (
    <div className="relative" role="region" aria-roledescription="karuzela" aria-label={label}>
      <div
        ref={track}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); goTo(current + 1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(current - 1); }
        }}
        className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto py-6 [--card:min(80vw,440px)] focus-visible:outline-offset-[-3px]"
        style={{ paddingInline: 'calc(50% - var(--card) / 2)' }}
      >
        {trips.map((t, i) => (
          <Slide key={t.id} active={i === current}>
            <TripCard trip={t} />
          </Slide>
        ))}
        {addCard && (
          <Slide active={current === trips.length}>
            <div className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-2xl border-2 border-dashed border-brand/60 bg-deep">
              <div className="relative grid aspect-[4/3] place-items-center overflow-hidden">
                <Scene theme="food" className="absolute inset-0 h-full w-full opacity-40" />
                <span className="relative grid h-20 w-20 place-items-center rounded-full bg-brand text-black shadow-float"><Plus size={40} aria-hidden /></span>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <span className="font-display text-2xl font-bold">Następna wycieczka</span>
                <span className="mt-2 text-ink-soft">Rozpisz plan dzień po dniu albo wczytaj gotowy plan z ChatGPT.</span>
                <span className="mt-auto flex flex-wrap gap-2 pt-5">
                  <a href="#/new?mode=form" className="inline-flex h-10 items-center rounded-md bg-brand px-4 text-sm font-bold text-black hover:bg-brand-deep">Dodaj nową wycieczkę</a>
                  <a href="#/new?mode=paste" className="inline-flex h-10 items-center rounded-md border border-line bg-surface px-4 text-sm font-bold hover:border-brand">Wczytaj plan</a>
                </span>
              </div>
            </div>
          </Slide>
        )}
      </div>

      {count > 1 && (
        <div className="mt-1 flex items-center justify-center gap-4">
          <button type="button" onClick={() => goTo(current - 1)} disabled={current === 0} className="grid h-11 w-11 place-items-center rounded-full border border-line text-ink transition-colors hover:border-brand disabled:opacity-30" aria-label="Poprzednia">
            <ChevronLeft size={20} aria-hidden />
          </button>
          <div className="flex gap-1.5" aria-hidden>
            {Array.from({ length: count }, (_, i) => (
              <span key={i} className={cx('h-1.5 rounded-full transition-all', i === current ? 'w-8 bg-brand' : 'w-1.5 bg-line')} />
            ))}
          </div>
          <span className="sr-only" aria-live="polite">{current + 1} z {count}</span>
          <button type="button" onClick={() => goTo(current + 1)} disabled={current === count - 1} className="grid h-11 w-11 place-items-center rounded-full border border-line text-ink transition-colors hover:border-brand disabled:opacity-30" aria-label="Następna">
            <ChevronRight size={20} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

function Slide({ children, active }: { children: ReactNode; active: boolean }) {
  return (
    <div className="w-[var(--card)] shrink-0 snap-center" aria-current={active || undefined}>
      <div className="h-full transition-[opacity] duration-200 will-change-transform">{children}</div>
    </div>
  );
}

export function TripCard({ trip, morph = true }: { trip: Trip; morph?: boolean }) {
  const isArchive = trip.status === 'archive';
  const today = todayISO();
  const until = daysBetween(today, trip.start);
  const days = trip.days.length || daysBetween(trip.start, trip.end) + 1;
  const pd = pointsDone(trip);
  const ongoing = !isArchive && until <= 0 && daysBetween(today, trip.end) >= 0;
  return (
    <a href={`#/trip/${trip.id}`} className="group flex h-full min-h-[420px] flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-brand">
      <div className="relative aspect-[4/3] overflow-hidden" style={morph ? { viewTransitionName: `cover-${trip.id}` } : undefined}>
        <Cover trip={trip} />
        <span className="absolute left-4 top-4 rounded-md bg-black/80 px-2.5 py-1 text-sm font-bold">
          {isArchive ? 'Zakończona' : ongoing ? 'Trwa teraz' : until > 0 ? `Za ${until} ${plural(until, 'dzień', 'dni', 'dni')}` : 'Planowana'}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="text-sm text-ink-soft tnum">{fmtRange(trip.start, trip.end)}, {days} {plural(days, 'dzień', 'dni', 'dni')}</p>
        <h3 className="mt-1 text-2xl group-hover:text-brand">{trip.title}</h3>
        <RouteLine cities={trip.cities} max={5} className="mt-2 text-sm text-ink-soft" />
        <p className="mt-auto pt-5 text-sm">
          {isArchive
            ? <>Zrealizowano <b className="text-ok tnum">{pd.done} z {pd.total}</b> punktów</>
            : <><b className="tnum">{trip.days.reduce((n, d) => n + d.points.length, 0)}</b> punktów w planie, <b className="tnum">{trip.days.reduce((n, d) => n + d.restaurants.length, 0)}</b> restauracji</>}
        </p>
      </div>
    </a>
  );
}
