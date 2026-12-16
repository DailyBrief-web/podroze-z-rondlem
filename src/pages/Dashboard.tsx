import { useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Download, Globe2, MapPin, Search, Upload, UtensilsCrossed, Flag, X } from 'lucide-react';
import type { Trip } from '../types';
import { useStore } from '../lib/store';
import { daysBetween, download, fmtRange, nextTrip, plural, pointsDone, todayISO, tripStats, yearOf } from '../lib/utils';
import { Cover } from '../components/Art';
import { Badge, Button, Card, LinkButton, SectionTitle, Stars, cx, useToast } from '../components/ui';

const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? 'Dobranoc' : h < 18 ? 'Dzień dobry' : 'Dobry wieczór';
};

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
  return (
    <Card className="group flex flex-col overflow-hidden transition-shadow hover:shadow-float">
      <a href={`#/trip/${trip.id}`} className="relative block aspect-[16/9] overflow-hidden bg-paper-2" tabIndex={-1} aria-hidden>
        <Cover trip={trip} className="transition-transform duration-500 group-hover:scale-[1.03]" />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {!isArchive && until > 0 && <Badge className="bg-surface/95 text-ink">za {until} {plural(until, 'dzień', 'dni', 'dni')}</Badge>}
          {!isArchive && until <= 0 && daysBetween(todayISO(), trip.end) >= 0 && <Badge tone="copper" className="bg-copper-btn text-white">W trasie</Badge>}
          {trip.sample && <Badge className="bg-surface/95">Przykład</Badge>}
        </div>
      </a>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-ink-soft tnum">
          <CalendarDays size={14} aria-hidden /> {fmtRange(trip.start, trip.end)} · {days} {plural(days, 'dzień', 'dni', 'dni')}
        </div>
        <h3 className="text-xl font-semibold">
          <a href={`#/trip/${trip.id}`} className="hover:text-copper-deep">{trip.title}</a>
        </h3>
        <p className="mt-1.5 text-sm text-ink-soft">{trip.cities.join(' • ')}</p>
        {isArchive && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            {rating > 0 && <span className="flex items-center gap-1.5"><Stars value={Math.round(rating)} size={14} /> <span className="text-ink-soft tnum">{rating.toFixed(1)}</span></span>}
            {pd.total > 0 && <Badge tone="sage">Zrealizowano {pd.done}/{pd.total}</Badge>}
            <Badge>{trip.category}</Badge>
          </div>
        )}
        <div className="mt-auto pt-5">
          <LinkButton href={`#/trip/${trip.id}`} variant={isArchive ? 'secondary' : 'primary'} className="w-full sm:w-auto">
            {isArchive ? 'Otwórz wspomnienia' : 'Otwórz plan i mapę'} <ArrowRight size={16} aria-hidden />
          </LinkButton>
        </div>
      </div>
    </Card>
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
        out.push({ href: `#/trip/${t.id}`, title: t.title, sub: `Podróż · ${fmtRange(t.start, t.end)}` });
      t.days.forEach((d, i) => {
        [...d.points.map((p) => p.title), ...d.restaurants.map((r) => r.name)].forEach((name) => {
          if (name.toLowerCase().includes(s)) out.push({ href: `#/trip/${t.id}?day=${i}`, title: name, sub: `${t.title} · Dzień ${i + 1}, ${d.city}` });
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
        className="h-12 w-full rounded-xl border border-line bg-surface pl-11 pr-10 text-base shadow-card focus:border-copper focus:outline-none"
      />
      {q && (
        <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-ink-soft hover:text-ink" aria-label="Wyczyść">
          <X size={16} />
        </button>
      )}
      {q.trim().length >= 2 && (
        <div className="anim-rise absolute inset-x-0 top-14 z-[1000] overflow-hidden rounded-xl border border-line bg-surface shadow-float">
          {results.length ? results.map((r, i) => (
            <a key={i} href={r.href} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-paper-2">
              <MapPin size={16} className="shrink-0 text-copper" aria-hidden />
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
    <Card className="p-5 md:p-6">
      <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <h3 className="text-xl font-semibold">Twoje dane i GitHub</h3>
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">
            Zmiany zapisują się w tej przeglądarce. Żeby zobaczyli je znajomi, pobierz <code className="rounded bg-paper-2 px-1">trips.json</code> i podmień go w repozytorium na GitHubie (strona odświeży się sama).
            Ten sam plik służy jako kopia zapasowa.
          </p>
          {store.hasLocalChanges && <p className="mt-2 text-sm font-semibold text-copper-deep">Masz zmiany, których nie ma jeszcze na GitHubie.</p>}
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
    </Card>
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
      {/* HERO */}
      <section className="grid gap-8 pb-10 pt-8 md:grid-cols-[1.15fr_1fr] md:items-end md:pt-14">
        <div>
          <p className="mb-3 text-sm font-semibold text-copper-deep">{greeting()}!</p>
          <h1 className="text-[34px] font-semibold leading-[1.08] md:text-4xl">
            Plany wypraw dzień po dniu, z mapą i <em className="font-medium text-copper">dobrym jedzeniem</em>.
          </h1>
          <p className="mb-6 mt-4 max-w-lg text-ink-soft">Wszystko po kolei: godziny, miejsca, restauracje, wycieczki i linki. Po powrocie — wspomnienia, zdjęcia i oceny.</p>
          <SearchBox trips={trips} />
        </div>
        {next ? (
          <a href={`#/trip/${next.id}`} className="group block">
            <Card className="overflow-hidden transition-shadow group-hover:shadow-float">
              <div className="relative aspect-[16/8] overflow-hidden">
                <Cover trip={next} />
                <div className="absolute inset-x-0 bottom-0 bg-ink/85 px-5 py-3 text-white">
                  <div className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">Najbliższa wyprawa</div>
                  <div className="font-display text-2xl font-semibold">{next.title}</div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 p-5">
                <div>
                  <div className="text-sm text-ink-soft tnum">{fmtRange(next.start, next.end)}</div>
                  <div className="text-sm text-ink-soft">{next.cities.slice(0, 4).join(' • ')}{next.cities.length > 4 ? ' …' : ''}</div>
                </div>
                <div className="text-right">
                  {until > 0 ? (
                    <>
                      <div className="font-display text-4xl font-semibold leading-none text-copper tnum">{until}</div>
                      <div className="text-xs font-semibold text-ink-soft">{plural(until, 'dzień', 'dni', 'dni')} do wyjazdu</div>
                    </>
                  ) : (
                    <Badge tone="copper">Trwa teraz</Badge>
                  )}
                </div>
              </div>
            </Card>
          </a>
        ) : (
          <Card className="p-6">
            <p className="text-ink-soft">Brak zaplanowanych wypraw.</p>
            <LinkButton href="#/new" variant="primary" className="mt-4">Dodaj nową podróż</LinkButton>
          </Card>
        )}
      </section>

      {/* STATS */}
      <section aria-label="Statystyki" className="mb-12 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { n: stats.countries, l: plural(stats.countries, 'odwiedzony kraj', 'odwiedzone kraje', 'odwiedzonych krajów'), I: Globe2 },
          { n: stats.done, l: plural(stats.done, 'zrealizowana podróż', 'zrealizowane podróże', 'zrealizowanych podróży'), I: Flag },
          { n: stats.points, l: plural(stats.points, 'punkt na mapie', 'punkty na mapie', 'punktów na mapie'), I: MapPin },
          { n: stats.restaurants, l: plural(stats.restaurants, 'polecona restauracja', 'polecone restauracje', 'poleconych restauracji'), I: UtensilsCrossed },
        ].map(({ n, l, I }) => (
          <Card key={l} className="flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-2 text-copper"><I size={18} aria-hidden /></span>
            <span>
              <span className="block font-display text-2xl font-semibold leading-none tnum">{n}</span>
              <span className="text-xs text-ink-soft">{l}</span>
            </span>
          </Card>
        ))}
      </section>

      {/* TABS */}
      <div className="mb-6 flex gap-1 border-b border-line" role="tablist">
        {[
          ['upcoming', '#/', `Planowane i aktywne (${planned.length})`],
          ['archive', '#/?tab=archive', `Historia podróży (${archive.length})`],
        ].map(([k, href, label]) => (
          <a
            key={k}
            href={href}
            role="tab"
            aria-selected={tab === k}
            className={cx('-mb-px border-b-2 px-3 pb-3 text-sm font-semibold transition-colors', tab === k ? 'border-copper text-ink' : 'border-transparent text-ink-soft hover:text-ink')}
          >
            {label}
          </a>
        ))}
      </div>

      {tab === 'upcoming' ? (
        <section>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {planned.map((t) => <TripTile key={t.id} trip={t} />)}
            <a href="#/new" className="flex min-h-[260px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line p-6 text-center text-ink-soft transition-colors hover:border-copper hover:text-copper-deep">
              <span className="font-display text-xl font-semibold">+ Dodaj nową podróż</span>
              <span className="max-w-[240px] text-sm">Wklej plan z ChatGPT albo wypełnij formularz dzień po dniu.</span>
            </a>
          </div>
        </section>
      ) : (
        <section>
          <SectionTitle eyebrow="Archiwum wspomnień">Gdzie już byliśmy</SectionTitle>
          {!archive.length ? (
            <Card className="p-8 text-center">
              <p className="font-display text-xl font-semibold">Archiwum jest jeszcze puste</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">Po powrocie z wyprawy otwórz ją i wybierz <b>Więcej → Przenieś do historii</b>. Pojawią się tu wspomnienia, galeria, oceny i to, co udało się zrealizować.</p>
            </Card>
          ) : (<>
          <div className="mb-6 flex flex-wrap gap-2">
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
                className="h-10 min-w-[150px] rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-copper focus:outline-none"
              >
                <option value="">{label as string}: wszystkie</option>
                {(opts as string[]).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ))}
            {(f.year || f.country || f.category) && <Button variant="quiet" onClick={() => setF({ year: '', country: '', category: '' })}>Wyczyść filtry</Button>}
          </div>
          {shown.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((t) => <TripTile key={t.id} trip={t} />)}</div>
          ) : (
            <p className="text-ink-soft">Brak podróży dla tych filtrów.</p>
          )}
          </>)}
        </section>
      )}

      <div className="mt-14"><DataTools /></div>
    </div>
  );
}
