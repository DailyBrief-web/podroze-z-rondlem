import { useMemo, useRef, useState } from 'react';
import { Download, MapPin, Search, Upload, X } from 'lucide-react';
import type { Trip } from '../types';
import { useStore } from '../lib/store';
import { download, fmtRange, plural } from '../lib/utils';
import { Button, useToast } from './ui';

export function avgRating(t: Trip) {
  const r = t.days.flatMap((d) => [...d.points.map((p) => p.rating), ...d.restaurants.map((x) => x.rating)]).filter((x): x is number => !!x);
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0;
}

export function SearchBox({ trips }: { trips: Trip[] }) {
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

export function DataTools() {
  const store = useStore();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  return (
    <section className="border-t border-line pt-6">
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

