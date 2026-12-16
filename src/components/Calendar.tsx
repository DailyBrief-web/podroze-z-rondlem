import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Trip } from '../types';
import { addDays, daysBetween, fmtRange, parseDate, toISO, todayISO } from '../lib/utils';
import { cx } from './ui';

const MONTHS = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
const WD = ['pn', 'wt', 'śr', 'czw', 'pt', 'sob', 'nd'];

interface Seg { trip: Trip; col: number; span: number; lane: number; dayIdx: number; first: boolean }

/** Miesiąc w siatce tygodni; wycieczki jako paski przez dni, które obejmują. */
export default function Calendar({ trips, initial }: { trips: Trip[]; initial?: string }) {
  const start = parseDate(initial || todayISO());
  const [ym, setYm] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const today = todayISO();

  const weeks = useMemo(() => {
    const first = new Date(ym.y, ym.m, 1);
    const offset = (first.getDay() + 6) % 7; // poniedziałek = 0
    const gridStart = toISO(new Date(ym.y, ym.m, 1 - offset));
    const last = new Date(ym.y, ym.m + 1, 0).getDate();
    const n = Math.ceil((offset + last) / 7);
    return Array.from({ length: n }, (_, w) => {
      const days = Array.from({ length: 7 }, (_, i) => addDays(gridStart, w * 7 + i));
      const wStart = days[0], wEnd = days[6];
      const segs: Seg[] = [];
      const lanes: number[] = []; // ostatnia zajęta kolumna w każdym pasie
      trips
        .filter((t) => t.start <= wEnd && t.end >= wStart)
        .sort((a, b) => a.start.localeCompare(b.start))
        .forEach((t) => {
          const s = t.start < wStart ? wStart : t.start;
          const e = t.end > wEnd ? wEnd : t.end;
          const col = daysBetween(wStart, s);
          const span = daysBetween(s, e) + 1;
          let lane = lanes.findIndex((end) => end < col);
          if (lane < 0) { lane = lanes.length; lanes.push(-1); }
          lanes[lane] = col + span - 1;
          segs.push({ trip: t, col, span, lane, dayIdx: Math.max(0, t.days.findIndex((d) => d.date === s)), first: s === t.start });
        });
      return { days, segs, lanes: lanes.length };
    });
  }, [ym, trips]);

  const inMonth = trips.filter((t) => {
    const a = toISO(new Date(ym.y, ym.m, 1)), b = toISO(new Date(ym.y, ym.m + 1, 0));
    return t.start <= b && t.end >= a;
  });
  const shift = (d: number) => setYm(({ y, m }) => { const x = new Date(y, m + d, 1); return { y: x.getFullYear(), m: x.getMonth() }; });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h3 className="mr-auto text-2xl first-letter:uppercase" aria-live="polite">{MONTHS[ym.m]} {ym.y}</h3>
        <button type="button" onClick={() => { const d = new Date(); setYm({ y: d.getFullYear(), m: d.getMonth() }); }} className="h-10 rounded-md border border-line px-3 text-sm font-bold hover:border-brand">Dzisiaj</button>
        <button type="button" onClick={() => shift(-1)} className="grid h-10 w-10 place-items-center rounded-md border border-line hover:border-brand" aria-label="Poprzedni miesiąc"><ChevronLeft size={18} aria-hidden /></button>
        <button type="button" onClick={() => shift(1)} className="grid h-10 w-10 place-items-center rounded-md border border-line hover:border-brand" aria-label="Następny miesiąc"><ChevronRight size={18} aria-hidden /></button>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="grid grid-cols-7 border-b border-line text-center text-xs font-bold text-ink-soft">
          {WD.map((d) => <div key={d} className="py-2">{d}</div>)}
        </div>
        {weeks.map((w, wi) => (
          <div key={wi} className="relative grid grid-cols-7 border-b border-line last:border-0" style={{ minHeight: `${44 + Math.max(1, w.lanes) * 30}px` }}>
            {w.days.map((d) => {
              const out = parseDate(d).getMonth() !== ym.m;
              return (
                <div key={d} className={cx('border-r border-line p-1.5 last:border-0', out && 'bg-paper/60')}>
                  <span className={cx('grid h-7 w-7 place-items-center rounded-full text-sm tnum', d === today ? 'bg-ink font-bold text-black' : out ? 'text-ink-soft/50' : 'text-ink')}>
                    {parseDate(d).getDate()}
                  </span>
                </div>
              );
            })}
            <div className="pointer-events-none absolute inset-x-0 top-10 grid grid-cols-7 gap-y-1 px-0.5" style={{ gridTemplateRows: `repeat(${Math.max(1, w.lanes)}, 26px)` }}>
              {w.segs.map((s) => {
                const done = s.trip.status === 'archive';
                return (
                  <a
                    key={s.trip.id}
                    href={`#/trip/${s.trip.id}?day=${s.dayIdx}`}
                    title={`${s.trip.title}, ${fmtRange(s.trip.start, s.trip.end)}`}
                    className={cx(
                      'pointer-events-auto mx-0.5 truncate rounded px-2 text-[13px] font-bold leading-[26px] transition-[filter] hover:brightness-110',
                      done ? 'bg-ok-soft text-ok' : 'bg-brand text-black',
                    )}
                    style={{ gridColumn: `${s.col + 1} / span ${s.span}`, gridRow: s.lane + 1 }}
                  >
                    {s.first ? s.trip.title : `${s.trip.title} (ciąg dalszy)`}
                  </a>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-5 rounded-sm bg-brand" />planowana</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-5 rounded-sm bg-ok-soft ring-1 ring-ok/50" />zakończona</span>
      </div>

      <div className="mt-6">
        {inMonth.length ? (
          <ul className="space-y-2">
            {inMonth.map((t) => (
              <li key={t.id}><a href={`#/trip/${t.id}`} className="font-bold text-brand underline-offset-4 hover:underline">{t.title}</a> <span className="text-ink-soft tnum">{fmtRange(t.start, t.end)}</span></li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-soft">
            W tym miesiącu nie masz wycieczek.
            {trips.length > 0 && <> Najbliższa w kalendarzu: <button type="button" className="font-bold text-brand underline underline-offset-4" onClick={() => { const t = [...trips].sort((a, b) => Math.abs(daysBetween(today, a.start)) - Math.abs(daysBetween(today, b.start)))[0]; const d = parseDate(t.start); setYm({ y: d.getFullYear(), m: d.getMonth() }); }}>przejdź do niej</button>.</>}
          </p>
        )}
      </div>
    </div>
  );
}
