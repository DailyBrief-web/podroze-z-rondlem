import { useRef } from 'react';
import { useStore } from '../lib/store';
import { daysBetween, fmtRange, nextTrip, plural, todayISO, tripStats } from '../lib/utils';
import { Cover } from '../components/Art';
import { LinkButton } from '../components/ui';

/**
 * Start: trzy warstwy (zdjęcie, napis, bilet) przesuwają się z różną prędkością za kursorem,
 * więc ekran ma głębię zamiast zwykłego przewijania.
 */
export default function Home() {
  const { trips } = useStore();
  const today = todayISO();
  const next = nextTrip(trips, today);
  const last = trips.filter((t) => t.status === 'archive').sort((a, b) => b.start.localeCompare(a.start))[0];
  const featured = next || last;
  const stats = tripStats(trips);
  const planned = trips.filter((t) => t.status === 'planned').length;
  const ref = useRef<HTMLElement>(null);

  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    ref.current.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  };

  return (
    <div className="flex min-h-[calc(100dvh-64px-64px-env(safe-area-inset-bottom))] flex-col md:min-h-[calc(100dvh-64px)]">
      <section
        ref={ref}
        onPointerMove={move}
        onPointerLeave={() => { ref.current?.style.setProperty('--px', '0'); ref.current?.style.setProperty('--py', '0'); }}
        className="hero relative grid flex-1 overflow-hidden md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:pl-8"
      >
        {/* Warstwa 1: avatar */}
        <div className="hero-photo relative h-[46vh] min-h-[300px] overflow-hidden md:h-auto md:min-h-[540px]">
          <img
            src="./img/avatar.jpg"
            srcSet="./img/avatar-560.jpg 560w, ./img/avatar.jpg 1100w"
            sizes="(min-width: 768px) 55vw, 100vw"
            alt="Avatar autora: uśmiechnięty podróżnik w okularach przeciwsłonecznych, z rondlem na głowie i kciukiem w górę, w tle góry i kamienna wieża"
            className="absolute inset-[-24px] h-[calc(100%+48px)] w-[calc(100%+48px)] max-w-none object-cover object-[50%_18%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-paper via-paper/10 to-transparent md:bg-gradient-to-r md:from-transparent md:via-transparent md:to-paper" aria-hidden />
        </div>

        {/* Warstwa 2: napis i akcje */}
        <div className="hero-title relative z-10 -mt-24 flex flex-col justify-center px-4 pb-8 md:-ml-[36%] lg:-ml-[26%] md:mt-0 md:px-8 md:pb-0">
          <h1 className="font-display font-black uppercase leading-[0.92] tracking-[-0.02em] text-[clamp(40px,6vw,104px)] lg:text-[clamp(40px,6.9vw,104px)]">
            <span className="hero-line block">Podróże</span>
            <span className="hero-line block text-right md:text-left">z&nbsp;Rondlem</span>
          </h1>
          <p className="hero-line mt-6 max-w-[42ch] text-lg text-ink-soft md:ml-auto md:mr-[6%]">
            Plany wypraw dzień po dniu: godziny, miejsca na mapie, restauracje i wycieczki. Po powrocie wspomnienia, oceny i zdjęcia.
          </p>
          <div className="hero-line mt-8 flex flex-wrap gap-3 md:ml-auto md:mr-[6%]">
            <LinkButton href="#/planowane" variant="primary" className="h-12 px-6 text-base">Wycieczki planowane</LinkButton>
            <LinkButton href="#/zakonczone" className="h-12 px-6 text-base">Wycieczki zakończone</LinkButton>
          </div>
        </div>

        {/* Warstwa 3: bilet z najbliższą albo ostatnią wyprawą */}
        {featured && (
          <a
            href={`#/trip/${featured.id}`}
            className="hero-ticket absolute bottom-10 left-14 z-20 hidden w-[260px] overflow-hidden rounded-xl border border-line bg-surface/95 shadow-float backdrop-blur transition-colors hover:border-brand lg:block"
          >
            <div className="h-24 overflow-hidden"><Cover trip={featured} /></div>
            <div className="p-4">
              <p className="text-xs font-bold text-brand">{next ? (daysBetween(today, next.start) > 0 ? `Za ${daysBetween(today, next.start)} ${plural(daysBetween(today, next.start), 'dzień', 'dni', 'dni')}` : 'Trwa teraz') : 'Ostatnia wyprawa'}</p>
              <p className="mt-1 font-display text-lg font-bold leading-tight">{featured.title}</p>
              <p className="mt-1 text-sm text-ink-soft tnum">{fmtRange(featured.start, featured.end)}</p>
            </div>
          </a>
        )}
      </section>

      {/* Pas na dole jak w makiecie: zielony blok i czarny pas z liczbami */}
      <div className="flex min-h-14 items-stretch bg-surface text-sm">
        <div className="w-4 bg-brand md:w-[260px]" aria-hidden />
        <p className="flex flex-wrap items-center gap-x-8 gap-y-1 px-4 py-3 md:px-8">
          <span><b className="font-display text-lg tnum">{planned}</b> <span className="text-ink-soft">{plural(planned, 'planowana', 'planowane', 'planowanych')}</span></span>
          <span><b className="font-display text-lg tnum">{stats.done}</b> <span className="text-ink-soft">{plural(stats.done, 'zakończona', 'zakończone', 'zakończonych')}</span></span>
          <span><b className="font-display text-lg tnum">{stats.countries}</b> <span className="text-ink-soft">{plural(stats.countries, 'kraj', 'kraje', 'krajów')}</span></span>
          <span><b className="font-display text-lg tnum">{stats.points}</b> <span className="text-ink-soft">miejsc na mapie</span></span>
        </p>
      </div>
    </div>
  );
}
