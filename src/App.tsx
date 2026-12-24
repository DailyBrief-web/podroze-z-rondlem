import { useEffect, useLayoutEffect } from 'react';
import { Save } from 'lucide-react';
import { StoreProvider, go, useRoute, useStore } from './lib/store';
import { readShared } from './lib/media';
import { daysBetween, fmtRange, nextTrip, plural, todayISO } from './lib/utils';
import { BottomNav, TopNav } from './components/Nav';
import { Button, LinkButton, ToastProvider, useToast } from './components/ui';
import Home from './pages/Home';
import { Finished, Planned } from './pages/Worlds';
import AllTrips from './pages/AllTrips';
import TripView from './pages/TripView';
import NewTrip, { TripForm } from './pages/Editor';

function Today() {
  const { trips, ready } = useStore();
  const today = todayISO();
  const ongoing = trips.find((t) => t.status === 'planned' && t.days.some((d) => d.date === today));
  useEffect(() => {
    if (ongoing) go(`/trip/${ongoing.id}?day=${ongoing.days.findIndex((d) => d.date === today)}`, true);
  }, [ongoing, today]);
  if (ongoing || !ready) return null;
  const next = nextTrip(trips, today);
  const until = next ? daysBetween(today, next.start) : 0;
  return (
    <div className="mx-auto max-w-xl px-4 pt-14">
      <h1 className="text-[56px] leading-[0.95] md:text-4xl">Dziś nie jesteś w trasie</h1>
      {next ? (
        <>
          <p className="mt-3 text-ink-soft">
            Najbliższa wyprawa: <b className="text-ink">{next.title}</b> ({fmtRange(next.start, next.end)}), za{' '}
            <b className="text-brand-deep tnum">{until} {plural(until, 'dzień', 'dni', 'dni')}</b>.
          </p>
          <p className="mt-2 text-sm text-ink-soft">W dniu wyjazdu ten przycisk otworzy od razu plan bieżącego dnia.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <LinkButton href={`#/trip/${next.id}?day=0`} variant="primary">Zobacz pierwszy dzień</LinkButton>
            <LinkButton href={`#/trip/${next.id}`}>Przegląd trasy</LinkButton>
          </div>
        </>
      ) : (
        <LinkButton href="#/planowane/dodaj" variant="primary" className="mt-6">Zaplanuj wycieczkę</LinkButton>
      )}
    </div>
  );
}

function Shared({ data, day }: { data: string; day: string | null }) {
  const store = useStore();
  const toast = useToast();
  const trip = readShared(data);
  if (!trip) return <NotFound text="Ten link do podróży jest uszkodzony albo niepełny." />;
  const exists = !!store.get(trip.id);
  return (
    <>
      <div className="border-b border-line bg-brand-soft">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3 px-4 py-3 text-sm md:px-6">
          <span><b>Udostępniona podróż.</b> To podgląd. Zapisz ją u siebie, żeby odhaczać punkty i edytować.</span>
          <Button size="sm" variant="primary" className="ml-auto" onClick={() => {
            if (exists && !confirm('Masz już tę podróż. Zastąpić ją wersją z linku?')) return;
            const err = store.save(trip);
            if (err) toast(err); else { toast('Zapisano u Ciebie'); go(`/trip/${trip.id}`, true); }
          }}>
            <Save size={15} aria-hidden /> Zapisz u siebie
          </Button>
        </div>
      </div>
      <TripViewShared trip={trip} day={day} data={data} />
    </>
  );
}
function TripViewShared({ trip, day }: { trip: ReturnType<typeof readShared> & object; day: string | null; data: string }) {
  return <TripView trip={trip} dayParam={day} tabParam={null} readOnly />;
}

function NotFound({ text = 'Nie ma takiej strony.' }: { text?: string }) {
  return (
    <div className="mx-auto max-w-xl px-4 pt-16">
      <h1 className="text-[56px] leading-[0.95] md:text-4xl">Zgubiliśmy drogę</h1>
      <p className="mt-2 text-ink-soft">{text}</p>
      <LinkButton href="#/" variant="primary" className="mt-6">Wróć na start</LinkButton>
    </div>
  );
}

function Routes() {
  const route = useRoute();
  const store = useStore();
  const [a, b, c] = route.parts;
  const key = route.parts.join('/');

  useLayoutEffect(() => { window.scrollTo({ top: 0 }); }, [key]);
  // stare adresy z poprzedniej wersji
  useEffect(() => { if (!a && route.query.get('tab') === 'archive') go('/zakonczone', true); }, [a, route.query]);

  const archived = a === 'trip' && b ? store.get(b)?.status === 'archive' : false;
  let page;
  if (!a) page = <Home />;
  else if (a === 'planowane') page = <Planned view={b || ''} />;
  else if (a === 'zakonczone') page = <Finished />;
  else if (a === 'wszystkie') page = <AllTrips />;
  else if (a === 'new') page = <NewTrip mode={route.query.get('mode')} />;
  else if (a === 'today') page = <Today />;
  else if (a === 'share' && b) page = <Shared data={b} day={route.query.get('day')} />;
  else if (a === 'trip' && b) {
    const trip = store.get(b);
    if (!trip) page = store.ready ? <NotFound text="Tej podróży nie ma (może została usunięta)." /> : null;
    else if (c === 'edit')
      page = (
        <div className="mx-auto max-w-[1200px] px-4 pt-8 md:px-6">
          <div className="mb-6"><a href={`#/trip/${trip.id}`} className="text-sm font-bold text-ink-soft hover:text-ink">Wróć do wycieczki</a><p className="mt-4 text-ink-soft">Edytujesz wycieczkę</p><h1 className="text-3xl">{trip.title}</h1></div>
          <TripForm key={trip.id} initial={trip} isNew={false} />
        </div>
      );
    else page = <TripView key={trip.id} trip={trip} dayParam={route.query.get('day')} tabParam={route.query.get('tab')} />;
  } else page = <NotFound />;

  return (
    <div className="min-h-dvh pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
      <TopNav route={route} archived={archived} />
      <main>{page}</main>
      <BottomNav route={route} archived={archived} />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Routes />
      </ToastProvider>
    </StoreProvider>
  );
}
