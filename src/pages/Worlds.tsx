import type { ReactNode } from 'react';
import { CalendarDays, FilePlus2, GalleryHorizontal, Navigation, PencilLine, Upload } from 'lucide-react';
import { useStore } from '../lib/store';
import { CATEGORY, plural, todayISO, tripStats, tripStops, yearOf } from '../lib/utils';
import Carousel from '../components/Carousel';
import Calendar from '../components/Calendar';
import TripMap from '../components/TripMap';
import { DataTools, SearchBox } from '../components/TripBits';
import { cx } from '../components/ui';

function WorldHeader({ title, intro, children }: { title: string; intro: ReactNode; children?: ReactNode }) {
  return (
    <header className="mx-auto max-w-[1200px] px-4 pt-8 md:px-6 md:pt-12">
      <h1 className="font-display text-[clamp(34px,6vw,64px)] font-black uppercase leading-[0.95] tracking-[-0.02em]">{title}</h1>
      <p className="mt-3 max-w-[60ch] text-lg text-ink-soft">{intro}</p>
      {children}
    </header>
  );
}

const VIEWS = [
  { key: '', label: 'Przeglądaj', Icon: GalleryHorizontal },
  { key: 'kalendarz', label: 'Kalendarz', Icon: CalendarDays },
  { key: 'dodaj', label: 'Dodaj wycieczkę', Icon: FilePlus2 },
] as const;

/* ---------- Wycieczki planowane ---------- */
export function Planned({ view }: { view: string }) {
  const { trips } = useStore();
  const today = todayISO();
  const planned = trips.filter((t) => t.status === 'planned').sort((a, b) => a.start.localeCompare(b.start));
  const ongoing = planned.find((t) => t.start <= today && t.end >= today);
  const idx = Math.max(0, VIEWS.findIndex((v) => v.key === view));

  return (
    <div className="pb-20">
      <WorldHeader
        title="Wycieczki planowane"
        intro={planned.length
          ? `Masz ${planned.length} ${plural(planned.length, 'zaplanowaną wycieczkę', 'zaplanowane wycieczki', 'zaplanowanych wycieczek')}. Przewiń karty, sprawdź kalendarz albo dodaj następną.`
          : 'Nie masz jeszcze zaplanowanej wycieczki. Dodaj nową albo wczytaj gotowy plan.'}
      >
        {/* Przełącznik widoków z przesuwanym wskaźnikiem */}
        <div className="relative mt-8 grid w-full max-w-[560px] grid-cols-3 rounded-xl border border-line bg-surface p-1" role="tablist" aria-label="Widok">
          <span className="absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-brand transition-transform duration-300 ease-out" style={{ transform: `translateX(${idx * 100}%)` }} aria-hidden />
          {VIEWS.map((v, i) => (
            <a
              key={v.key}
              href={`#/planowane${v.key ? `/${v.key}` : ''}`}
              role="tab"
              aria-selected={i === idx}
              className={cx('relative z-[1] flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors', i === idx ? 'text-black' : 'text-ink-soft hover:text-ink')}
            >
              <v.Icon size={17} aria-hidden /> <span className={cx(v.key === 'dodaj' && 'hidden sm:inline')}>{v.label}</span>
              {v.key === 'dodaj' && <span className="sm:hidden">Dodaj</span>}
            </a>
          ))}
        </div>
      </WorldHeader>

      {ongoing && (
        <div className="mx-auto mt-6 max-w-[1200px] px-4 md:px-6">
          <a href="#/today" className="flex items-center gap-3 rounded-xl bg-food px-5 py-4 font-bold text-black hover:brightness-105">
            <Navigation size={18} aria-hidden /> Jesteś w trasie: {ongoing.title}. Otwórz dzisiejszy plan.
          </a>
        </div>
      )}

      <div className="mt-4">
        {idx === 0 && <Carousel trips={planned} addCard label="Zaplanowane wycieczki" />}
        {idx === 1 && (
          <div className="mx-auto max-w-[1200px] px-4 pt-4 md:px-6">
            <Calendar trips={trips} initial={planned[0]?.start} />
          </div>
        )}
        {idx === 2 && <AddChoices />}
      </div>
    </div>
  );
}

function AddChoices() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-12 px-4 pt-6 md:px-6">
      <div className="grid gap-4 md:grid-cols-2">
        {[
          { href: '#/new?mode=form', Icon: PencilLine, title: 'Dodaj nową wycieczkę', text: 'Tytuł, daty i plan dzień po dniu: godziny, miejsca z GPS na mapie, restauracje i wykupione wycieczki.' },
          { href: '#/new?mode=paste', Icon: Upload, title: 'Wczytaj plan wycieczki', text: 'Wklej plan z ChatGPT albo wgraj zapisany plik HTML rozmowy. Dni, godziny, GPS i linki rozpoznają się same, potem je poprawisz.' },
        ].map(({ href, Icon, title, text }) => (
          <a key={href} href={href} className="group flex flex-col rounded-2xl border border-line bg-surface p-7 transition-colors hover:border-brand">
            <span className="grid h-14 w-14 place-items-center rounded-xl bg-deep text-brand transition-colors group-hover:bg-brand group-hover:text-black"><Icon size={26} aria-hidden /></span>
            <span className="mt-6 font-display text-2xl font-bold">{title}</span>
            <span className="mt-2 max-w-[48ch] text-ink-soft">{text}</span>
          </a>
        ))}
      </div>
      <DataTools />
    </div>
  );
}

/* ---------- Wycieczki zakończone ---------- */
export function Finished() {
  const { trips } = useStore();
  const done = trips.filter((t) => t.status === 'archive').sort((a, b) => b.start.localeCompare(a.start));
  const stats = tripStats(trips);
  const stops = done.flatMap((t) => tripStops(t).map((s) => ({ ...s, key: `${t.id}:${s.key}` })));
  const days = done.reduce((n, t) => n + t.days.length, 0);
  const years = [...new Set(done.map((t) => yearOf(t.start)))];

  return (
    <div className="pb-20">
      <WorldHeader
        title="Wycieczki zakończone"
        intro={done.length
          ? 'Wszystko, co już było: dzień po dniu, z mapą, ocenami restauracji i wspomnieniami.'
          : 'Tu trafiają wycieczki po powrocie. Otwórz planowaną i wybierz Więcej, potem Przenieś do historii.'}
      >
        <div className="mt-6 flex flex-wrap gap-x-10 gap-y-3">
          {[
            [done.length, plural(done.length, 'wycieczka', 'wycieczki', 'wycieczek')],
            [days, plural(days, 'dzień w trasie', 'dni w trasie', 'dni w trasie')],
            [stats.countries, plural(stats.countries, 'kraj', 'kraje', 'krajów')],
            [stops.length, 'miejsc na mapie'],
          ].map(([n, l]) => (
            <p key={l as string} className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold text-brand tnum">{n}</span>
              <span className="text-sm text-ink-soft">{l}</span>
            </p>
          ))}
        </div>
        {years.length > 1 && <p className="mt-2 text-sm text-ink-soft">Lata: {years.join(', ')}</p>}
      </WorldHeader>

      {done.length > 0 && <div className="mt-4"><Carousel trips={done} label="Zakończone wycieczki" /></div>}

      <div className="mx-auto mt-12 grid max-w-[1200px] gap-10 px-4 md:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section>
          <h2 className="text-2xl">Szukaj we wspomnieniach</h2>
          <p className="mb-4 mt-1 text-ink-soft">Miejsca, restauracje i całe wycieczki.</p>
          <SearchBox trips={trips} />
        </section>
        {stops.length > 0 && (
          <section>
            <h2 className="text-2xl">Mapa wspomnień</h2>
            <p className="mb-4 mt-1 text-ink-soft">Wszystkie miejsca z zakończonych wycieczek. Kliknij pinezkę, żeby zobaczyć opis.</p>
            <TripMap stops={stops} route={false} labelByDay fitKey={`all-${stops.length}`} className="h-[420px]" />
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
              {(['zabytek', 'jedzenie', 'wycieczka', 'transport'] as const).map((c) => (
                <span key={c} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: CATEGORY[c].pin }} />{c === 'zabytek' ? 'atrakcje' : c === 'transport' ? 'transport i nocleg' : CATEGORY[c].label.toLowerCase()}</span>
              ))}
              <span>numer na pinezce to dzień wycieczki</span>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
