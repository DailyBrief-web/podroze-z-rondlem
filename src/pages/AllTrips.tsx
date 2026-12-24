import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { plural, todayISO } from '../lib/utils';
import { TripCard } from '../components/Carousel';
import { Logo } from '../components/Art';
import { LinkButton, cx } from '../components/ui';

const EASE = 'cubic-bezier(.2, .8, .2, 1)';
const FLIGHT = 900;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Wszystkie podróże: folder otwiera się przy wejściu, karty wysuwają się z niego wachlarzem
 * i rozkładają na siatce. Kliknięcie folderu chowa je z powrotem.
 */
export default function AllTrips() {
  const { trips, ready } = useStore();
  const today = todayISO();
  // najpierw nadchodzące od najbliższej, potem odbyte od najnowszej
  const list = [
    ...trips.filter((t) => t.end >= today).sort((a, b) => a.start.localeCompare(b.start)),
    ...trips.filter((t) => t.end < today).sort((a, b) => b.end.localeCompare(a.end)),
  ];
  const n = list.length;

  const folder = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false); // karty widoczne i klikalne
  const [settled, setSettled] = useState(false);
  const flights = useRef<Animation[]>([]);

  /** Lot kart między folderem a siatką. */
  const fly = useCallback((out: boolean) => {
    const f = folder.current?.getBoundingClientRect();
    const cards = [...(grid.current?.children ?? [])] as HTMLElement[];
    flights.current.forEach((a) => a.cancel());
    if (!f || calm()) return Promise.resolve();
    const mid = (cards.length - 1) / 2;
    // pozycje odczytane naraz, zanim ruszy pierwsza animacja
    const rects = cards.map((c) => c.getBoundingClientRect());
    flights.current = cards.map((card, i) => {
      const r = rects[i];
      // karta mieści się w całości za przodem folderu
      const s = Math.min((f.width * 0.6) / r.width, (f.height * 0.8) / r.height);
      const dx = f.left + f.width / 2 - (r.left + r.width / 2);
      const dy = f.top + f.height * 0.55 - (r.top + r.height / 2);
      const k = i - mid;
      const spread = Math.min(34, 130 / Math.max(1, cards.length));
      const at = (x: number, y: number, rot: number) => `translate(${dx + x}px, ${dy + y}px) scale(${s}) rotate(${rot}deg)`;
      return card.animate(
        [
          { transform: at(0, 0, 0), zIndex: 10, opacity: 0, easing: EASE },
          { transform: at(0, 0, 0), zIndex: 10, opacity: 1, offset: 0.08, easing: EASE },
          { transform: at(k * spread, -f.height * 0.74, k * 5), zIndex: 10, opacity: 1, offset: 0.45, easing: 'cubic-bezier(.5, 0, .2, 1)' },
          { transform: at(k * spread, -f.height * 0.75, k * 5), zIndex: 40, opacity: 1, offset: 0.46, easing: 'cubic-bezier(.5, 0, .2, 1)' },
          { transform: 'none', zIndex: 40, opacity: 1 },
        ],
        { duration: out ? FLIGHT : FLIGHT * 0.7, delay: Math.min(i, 8) * 60, fill: 'both', direction: out ? 'normal' : 'reverse' },
      );
    });
    return Promise.all(flights.current.map((a) => a.finished)).then(() => undefined);
  }, []);

  // Wejście na stronę: chwila na przejście warstw, potem folder się otwiera.
  useEffect(() => {
    if (!ready || !n) return;
    const t = setTimeout(() => setOpen(true), calm() ? 0 : 450);
    return () => clearTimeout(t);
  }, [ready, n > 0]);

  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    let live = true;
    setSettled(false);
    if (open) setShown(true);
    fly(open).then(() => {
      if (!live) return;
      if (open) { flights.current.forEach((a) => a.cancel()); setSettled(true); }
      else setShown(false);
    }).catch(() => { /* przerwane kolejnym kliknięciem */ });
    return () => { live = false; };
  }, [open, fly]);

  return (
    <div className="isolate mx-auto max-w-[1200px] overflow-x-clip px-4 pb-20 pt-8 md:px-6 md:pt-12">
      <header className="grid items-center gap-x-10 gap-y-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <h1 className="font-display text-[clamp(34px,6vw,64px)] font-black uppercase leading-[0.95] tracking-[-0.02em]">Wszystkie podróże</h1>
          <p className="mt-3 max-w-[46ch] text-lg text-ink-soft">
            {n ? `${n} ${plural(n, 'podróż', 'podróże', 'podróży')} w jednym folderze: najpierw te przed nami, potem odbyte.` : ready ? 'Folder jest jeszcze pusty. Dodaj pierwszą wycieczkę.' : ''}
          </p>
          {ready && !n && <LinkButton href="#/planowane/dodaj" variant="primary" className="mt-6">Zaplanuj wycieczkę</LinkButton>}
        </div>
        <button
          ref={folder}
          type="button"
          onClick={() => setOpen((v) => !v)}
          disabled={!n}
          aria-expanded={open}
          aria-controls="wszystkie-podroze"
          className={cx('folder mx-auto mt-28 md:mr-6', open && 'is-open')}
        >
          <span className="folder-back" aria-hidden />
          <span className="folder-front" aria-hidden><Logo className="text-black" /></span>
          <span className="sr-only">{open ? 'Schowaj podróże do folderu' : 'Otwórz folder z podróżami'}</span>
        </button>
      </header>

      <ul
        id="wszystkie-podroze"
        ref={grid}
        className={cx('mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3', !shown && 'invisible')}
      >
        {list.map((t) => <li key={t.id} className="relative"><TripCard trip={t} morph={settled} /></li>)}
      </ul>
    </div>
  );
}
