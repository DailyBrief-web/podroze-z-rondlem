import { useRef } from 'react';
import { ArrowRight, FolderOpen } from 'lucide-react';
import { useStore } from '../lib/store';
import { daysBetween, fmtRange, plural, todayISO, tripStats } from '../lib/utils';
import type { Trip } from '../types';
import { Cover } from '../components/Art';
import { LinkButton } from '../components/ui';

/**
 * Start: trzy warstwy (zdjęcie, napis, bilet) przesuwają się z różną prędkością za kursorem,
 * więc ekran ma głębię zamiast zwykłego przewijania.
 */
export default function Home() {
  const { trips } = useStore();
  const today = todayISO();
  // Maks. 3 bilety: lewy dół = ostatnia odbyta, prawy dół = najbliższa, góra = kolejna.
  const past = trips.filter((t) => t.end < today).sort((a, b) => b.end.localeCompare(a.end));
  const upcoming = trips.filter((t) => t.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  const tickets = [past[0], ...upcoming].filter(Boolean).slice(0, 3) as Trip[];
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
        className="hero relative grid flex-1 grid-cols-[minmax(0,1fr)] overflow-hidden md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:pl-8"
      >
        {/* Warstwa 1: zdjęcie autora */}
        <div className="hero-photo relative h-[46vh] min-h-[300px] overflow-hidden md:h-auto md:min-h-[540px]">
          <img
            src="./img/autor-rondel.jpg"
            srcSet="./img/autor-rondel-640.jpg 640w, ./img/autor-rondel.jpg 1206w"
            sizes="(min-width: 768px) 60vw, 100vw"
            alt="Autor strony z rondlem na głowie, w okularach przeciwsłonecznych i z plecakiem, w tle wysokie stalowe drzewa Gardens by the Bay w Singapurze"
            className="absolute inset-[-24px] h-[calc(100%+48px)] w-[calc(100%+48px)] max-w-none object-cover object-[60%_22%] md:left-[-18%] md:w-[calc(118%+24px)] 2xl:left-[-12%] 2xl:w-[calc(112%+24px)]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-paper via-paper/10 to-transparent md:bg-gradient-to-r md:from-transparent md:via-transparent md:via-[58%] 2xl:via-[72%] md:to-paper" aria-hidden />
        </div>

        {/* Warstwa 2: napis i akcje */}
        <div className="hero-title relative z-10 -mt-24 flex flex-col px-4 pb-8 md:mt-0 md:justify-center md:px-8 md:py-14">
          <h1 className="font-display font-black uppercase leading-[0.92] tracking-[-0.02em] text-[clamp(40px,6vw,104px)] w-max self-center whitespace-nowrap text-center md:self-end lg:text-[clamp(40px,6.9vw,104px)]">
            <span className="hero-line block">Podróże</span>
            <span className="hero-line block">z&nbsp;Rondlem</span>
          </h1>
          <p className="hero-line mt-6 max-w-[34ch] text-xl leading-relaxed text-ink-soft md:mt-14 md:max-w-[30ch] md:text-[27px]">
            Plany wypraw dzień po dniu: godziny, miejsca na mapie, restauracje i wycieczki. Po powrocie wspomnienia, oceny i zdjęcia.
          </p>
          <div className="hero-line mt-8 flex flex-wrap gap-4 md:mt-10">
            <LinkButton href="#/planowane" variant="primary" size="xl" className="md:max-lg:px-5 md:max-lg:text-base">Wycieczki planowane</LinkButton>
            <LinkButton href="#/zakonczone" size="xl" className="md:max-lg:px-5 md:max-lg:text-base">Wycieczki zakończone</LinkButton>
            <a href="#/wszystkie" className="group inline-flex h-12 basis-full items-center gap-3 text-lg font-bold text-ink hover:text-brand">
              <FolderOpen size={24} className="text-brand" aria-hidden /> Zobacz wszystkie podróże
              <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" aria-hidden />
            </a>
          </div>
        </div>

        {/* Warstwa 3: do trzech biletów (ostatnia, najbliższa, kolejna) */}
        {tickets.map((t, i) => {
          const d = daysBetween(today, t.start);
          const label = t.end < today ? 'Ostatnia wyprawa' : d > 0 ? `Za ${d} ${plural(d, 'dzień', 'dni', 'dni')}` : 'Trwa teraz';
          const pos = ['bottom-10 left-14', 'bottom-6 left-[300px]', 'bottom-[250px] left-24'][i];
          return (
            <a
              key={t.id}
              href={`#/trip/${t.id}`}
              style={{ animationDelay: `${0.55 + i * 0.12}s`, rotate: `${[-3, 2, -6][i]}deg` }}
              className={`hero-ticket absolute ${pos} z-20 hidden w-[230px] overflow-hidden rounded-xl border border-line bg-surface/95 shadow-float backdrop-blur transition-colors hover:z-30 hover:border-brand lg:block`}
            >
              <div className="h-20 overflow-hidden"><Cover trip={t} /></div>
              <div className="p-3.5">
                <p className="text-xs font-bold text-brand">{label}</p>
                <p className="mt-1 font-display text-lg font-bold leading-tight">{t.title}</p>
                <p className="mt-1 text-sm text-ink-soft tnum">{fmtRange(t.start, t.end)}</p>
              </div>
            </a>
          );
        })}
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
