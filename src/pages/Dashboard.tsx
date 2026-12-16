import { useMemo, useRef, useState } from 'react';
import { Download, MapPin, Plus, Search, Upload, X } from 'lucide-react';
import type { Trip } from '../types';
import { useStore } from '../lib/store';
import { daysBetween, download, fmtRange, nextTrip, plural, pointsDone, todayISO, tripStats, yearOf } from '../lib/utils';
import { Cover } from '../components/Art';
import { Badge, Button, LinkButton, RouteLine, Stars, cx, useToast } from '../components/ui';

function avgRating(t: Trip) {
  const r = t.days.flatMap((d) => [...d.points.map((p) => p.rating), ...d.restaurants.map((x) => x.rating)]).filter((x): x is number => !!x);
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0;
}

function TripTile({ trip }: { trip: Trip }) {
  const days = trip.days.length || daysBetween(trip.start, trip.end) + 1;
  const isArchive = trip.status === 'archive';
  const pd = pointsDone(trip);
  const rating = avgRating(trip);
  const until = daysBetween(todayISO(), trip.start);
  const ongoing = !isArchive && until <= 0 && daysBetween(todayISO(), trip.end) >= 0;
  return (
    <li className="group relative grid gap-4 border-t border-line py-6 first:border-t-0 sm:grid-cols-[220px_1fr] sm:gap-6">
      <div className="relative aspect-[16/8] overflow-hidden rounded-xl bg-paper-2 sm:aspect-[4/3]">
        <Cover trip={trip} />
        {trip.sample && <Badge className="absolute left-2 top-2 bg-surface text-ink">Przykład</Badge>}
      </div>
      <div className="flex min-w-0 flex-col">
        <p className="text-sm text-ink-soft tnum">
          {fmtRange(trip.start, trip.end)}, {days} {plural(days, 'dzień', 'dni', 'dni')}
          {!isArchive && until > 0 && <span className="ml-2 font-bold text-brand-deep">za {until} {plural(until, 'dzień', 'dni', 'dni')}</span>}
          {ongoing && <span className="ml-2 font-bold text-brand-deep">trwa teraz</span>}
        </p>
        <h3 className="mt-1 text-3xl">
          <a href={`#/trip/${trip.id}`} className="after:absolute after:inset-0 group-hover:text-brand-deep">{trip.title}</a>
        </h3>
        <RouteLine cities={trip.cities} className="mt-2 text-sm text-ink-soft" />
        {isArchive && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            {rating > 0 && <span className="flex items-center gap-1.5"><Stars value={Math.round(rating)} size={14} /> <span className="text-ink-soft tnum">{rating.toFixed(1)}</span></span>}
            {pd.total > 0 && <span className="text-ink-soft">zrealizowano <b className="text-ok tnum">{pd.done} z {pd.total}</b> punktów</span>}
            <Badge>{trip.category}</Badge>
          </div>
        )}
      </div>
    </li>
  );
}

function SearchBox({ trips }: { trips: Trip[] }) {
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const out: { href: string; title: string; sub: string }[] = [];
    for (const t of trips) {
      if (`${t.title} ${t.country} ${t.cities.join(' ')}`.toLowerCase().includes(s))
        out.push({ href: `#/trip/${t.id}`, title: t.title, sub: `Podróż, ${fmtRange(t.start, t.end)}` });
      t.days.forEach((d, i) => {
        [...d.points.map((p) => p.title), ...d.restaurants.map((r) => r.name)].forEach((name) => {
          if (name.toLowerCase().includes(s)) out.push({ href: `#/trip/${t.id}?day=${i}`, title: name, sub: `${t.title}, dzień ${i + 1}, ${d.city}` });
        });
      });
    }
    return out.slice(0, 8);
  }, [q, trips]);
  return (
    <div className="relative max-w-xl">
      <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Szukaj miejsc, restauracji, podróży…"
        aria-label="Szukaj"
        className="h-12 w-full rounded-md border-2 border-line bg-surface pl-11 pr-10 text-base focus:border-brand focus:outline-none"
      />
      {q && (
        <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-ink-soft hover:text-ink" aria-label="Wyczyść">
          <X size={16} />
        </button>
      )}
      {q.trim().length >= 2 && (
        <div className="anim-rise absolute inset-x-0 top-14 z-[1000] overflow-hidden rounded-md border border-line bg-surface shadow-float">
          {results.length ? results.map((r, i) => (
            <a key={i} href={r.href} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-paper-2">
              <MapPin size={16} className="shrink-0 text-brand" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{r.title}</span>
                <span className="block truncate text-xs text-ink-soft">{r.sub}</span>
              </span>
            </a>
          )) : <div className="px-4 py-3 text-sm text-ink-soft">Nic nie znaleziono.</div>}
        </div>
      )}
    </div>
  );
}

function DataTools() {
  const store = useStore();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  return (
    <section className="border-t-4 border-ink pt-5">
      <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-start">
        <div>
          <h2 className="text-2xl">Twoje dane i GitHub</h2>
          <p className="mt-1 max-w-[64ch] text-sm text-ink-soft">
            Zmiany zapisują się w tej przeglądarce. Żeby zobaczyli je znajomi, pobierz <code className="rounded bg-paper-2 px-1 text-ink">trips.json</code> i podmień go w repozytorium na GitHubie (strona odświeży się sama).
            Ten sam plik służy jako kopia zapasowa.
          </p>
          {store.hasLocalChanges && <p className="mt-2 text-sm font-semibold text-brand-deep">Masz zmiany, których nie ma jeszcze na GitHubie.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => download('trips.json', JSON.stringify(store.exportFile(), null, 1))}>
            <Download size={16} aria-hidden /> Pobierz trips.json
          </Button>
          <Button onClick={() => file.current?.click()}>
            <Upload size={16} aria-hidden /> Wczytaj kopię
          </Button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const j = JSON.parse(await f.text());
                const list: Trip[] = Array.isArray(j) ? j : j.trips ? j.trips : [j];
                const n = store.importTrips(list);
                toast(`Wczytano ${n} ${plural(n, 'podróż', 'podróże', 'podróży')}`);
              } catch {
                toast('To nie jest poprawny plik JSON');
              }
            }}
          />
        </div>
      </div>
    </section>
  );
}

export default function Dashboard({ tab }: { tab: 'upcoming' | 'archive' }) {
  const { trips } = useStore();
  const today = todayISO();
  const planned = trips.filter((t) => t.status === 'planned').sort((a, b) => a.start.localeCompare(b.start));
  const archive = trips.filter((t) => t.status === 'archive').sort((a, b) => b.start.localeCompare(a.start));
  const next = nextTrip(trips, today);
  const stats = tripStats(trips);
  const [f, setF] = useState({ year: '', country: '', category: '' });
  const years = [...new Set(archive.map((t) => yearOf(t.start)))];
  const countries = [...new Set(archive.map((t) => t.country))];
  const cats = [...new Set(archive.map((t) => t.category))];
  const shown = archive.filter((t) => (!f.year || yearOf(t.start) === f.year) && (!f.country || t.country === f.country) && (!f.category || t.category === f.category));

  const until = next ? daysBetween(today, next.start) : 0;

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-16 md:px-6">
      {/* HERO: najbliższa wyprawa jak tablica odjazdów */}
      <section className="pb-10 pt-8 md:pt-12">
        {next ? (
          <div className="grid gap-6 md:grid-cols-[1fr_380px] md:items-end">
            <div>
              <p className="text-lg text-ink-soft">{until > 0 ? 'Najbliższa wyprawa' : 'Jesteś w trasie'}</p>
              <h1 className="mt-1 text-[56px] leading-[0.95] md:text-4xl">
                <a href={`#/trip/${next.id}`} className="hover:text-brand-deep">{next.title}</a>
              </h1>
              <RouteLine cities={next.cities} max={6} className="mt-4 text-lg font-semibold" />
              <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-4">
                {until > 0 && (
                  <p className="leading-none">
                    <span className="font-display text-[64px] font-extrabold text-brand tnum">{until}</span>
                    <span className="ml-2 text-lg font-semibold">{plural(until, 'dzień', 'dni', 'dni')} do wyjazdu</span>
                  </p>
                )}
                <p className="pb-2 text-ink-soft tnum">{fmtRange(next.start, next.end)}</p>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                <LinkButton href={`#/trip/${next.id}`} variant="primary">Otwórz plan i mapę</LinkButton>
                <LinkButton href="#/new"><Plus size={16} aria-hidden /> Dodaj podróż</LinkButton>
              </div>
            </div>
            <a href={`#/trip/${next.id}`} tabIndex={-1} aria-hidden className="hidden aspect-[4/3] overflow-hidden rounded-xl border-4 border-brand md:block"><Cover trip={next} /></a>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-[1fr_380px] md:items-center">
          <div className="max-w-3xl">
            <h1 className="text-[56px] leading-[0.95] md:text-4xl">Dokąd teraz?</h1>
            <p className="mt-4 max-w-[56ch] text-lg text-ink-soft">
              Nie masz zaplanowanej wyprawy. Wklej plan z ChatGPT albo rozpisz go dzień po dniu: godziny, miejsca na mapie, restauracje i wycieczki.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <LinkButton href="#/new" variant="primary"><Plus size={16} aria-hidden /> Zaplanuj podróż</LinkButton>
            </div>
          </div>
          {archive[0] && (
            <a href={`#/trip/${archive[0].id}`} className="group hidden md:block">
              <div className="aspect-[4/3] overflow-hidden rounded-xl border-4 border-ink transition-colors group-hover:border-brand"><Cover trip={archive[0]} /></div>
              <p className="mt-2 text-sm text-ink-soft">Ostatnio: <b className="text-ink group-hover:text-brand-deep">{archive[0].title}</b>, {fmtRange(archive[0].start, archive[0].end)}</p>
            </a>
          )}
          </div>
        )}
        <div className="mt-10"><SearchBox trips={trips} /></div>
      </section>

      {/* LICZBY */}
      <section aria-label="Statystyki" className="mb-12 flex flex-wrap gap-x-10 gap-y-3 border-y border-line py-5">
        {[
          { n: stats.countries, l: plural(stats.countries, 'kraj', 'kraje', 'krajów') },
          { n: stats.done, l: plural(stats.done, 'podróż za nami', 'podróże za nami', 'podróży za nami') },
          { n: stats.points, l: plural(stats.points, 'punkt na mapie', 'punkty na mapie', 'punktów na mapie') },
          { n: stats.restaurants, l: plural(stats.restaurants, 'restauracja', 'restauracje', 'restauracji') },
        ].map(({ n, l }) => (
          <p key={l} className="flex items-baseline gap-2">
            <span className="font-display text-[40px] font-extrabold leading-none tnum">{n}</span>
            <span className="text-sm text-ink-soft">{l}</span>
          </p>
        ))}
      </section>

      {/* ZAKŁADKI */}
      <div className="mb-2 flex gap-5 border-b border-line" role="tablist">
        {[
          ['upcoming', '#/', 'Planowane', planned.length],
          ['archive', '#/?tab=archive', 'Historia podróży', archive.length],
        ].map(([k, href, label, n]) => (
          <a
            key={k}
            href={href as string}
            role="tab"
            aria-selected={tab === k}
            className={cx('-mb-px whitespace-nowrap border-b-4 pb-2 font-display text-[24px] font-extrabold transition-colors sm:text-2xl', tab === k ? 'border-brand text-ink' : 'border-transparent text-ink-soft hover:text-ink')}
          >
            {label} <span className="tnum font-semibold text-ink-soft">{n}</span>
          </a>
        ))}
      </div>

      {tab === 'upcoming' ? (
        <section>
          {planned.length ? (
            <ul className="border-b border-line">{planned.map((t) => <TripTile key={t.id} trip={t} />)}</ul>
          ) : (
            <p className="pt-6 text-ink-soft">Brak planowanych wypraw. <a href="#/new" className="font-bold text-brand-deep underline underline-offset-4">Dodaj nową podróż</a>, a pojawi się tutaj.</p>
          )}
        </section>
      ) : (
        <section>
          {!archive.length ? (
            <div className="pt-6">
              <p className="font-semibold">Archiwum jest jeszcze puste</p>
              <p className="mt-1 max-w-[60ch] text-sm text-ink-soft">Po powrocie z wyprawy otwórz ją i wybierz <b>Więcej</b>, potem <b>Przenieś do historii</b>. Pojawią się tu wspomnienia, galeria, oceny i to, co udało się zrealizować.</p>
            </div>
          ) : (<>
          <div className="mb-4 mt-4 flex flex-wrap gap-2">
            {[
              ['year', 'Rok', years],
              ['country', 'Kraj', countries],
              ['category', 'Rodzaj', cats],
            ].map(([k, label, opts]) => (
              <select
                key={k as string}
                aria-label={label as string}
                value={f[k as keyof typeof f]}
                onChange={(e) => setF({ ...f, [k as string]: e.target.value })}
                className="h-10 min-w-[150px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none"
              >
                <option value="">{label as string}: wszystkie</option>
                {(opts as string[]).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ))}
            {(f.year || f.country || f.category) && <Button variant="quiet" onClick={() => setF({ year: '', country: '', category: '' })}>Wyczyść filtry</Button>}
          </div>
          {shown.length ? (
            <ul className="border-b border-line">{shown.map((t) => <TripTile key={t.id} trip={t} />)}</ul>
          ) : (
            <p className="text-ink-soft">Brak podróży dla tych filtrów.</p>
          )}
          </>)}
        </section>
      )}

      <div className="mt-16"><DataTools /></div>
    </div>
  );
}
