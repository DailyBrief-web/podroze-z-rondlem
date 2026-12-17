import { CalendarRange, Home, Mountain, Plus } from 'lucide-react';
import type { Route } from '../lib/store';
import { Logo } from './Art';
import { cx } from './ui';

type Key = 'home' | 'planned' | 'finished' | 'add' | null;

export function activeKey(route: Route, archived?: boolean): Key {
  const [a, b] = route.parts;
  if (!a) return 'home';
  if (a === 'planowane') return b === 'dodaj' ? 'add' : 'planned';
  if (a === 'zakonczone') return 'finished';
  if (a === 'new') return 'add';
  if (a === 'trip' || a === 'today') return archived ? 'finished' : 'planned';
  return null;
}

const TOP = [
  { key: 'planned', href: '#/planowane', label: 'Wycieczki planowane' },
  { key: 'finished', href: '#/zakonczone', label: 'Wycieczki zakończone' },
] as const;

export function TopNav({ route, archived }: { route: Route; archived?: boolean }) {
  const k = activeKey(route, archived);
  return (
    <header className="vt-topnav sticky top-0 z-[1100] bg-surface" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="flex h-16 items-stretch">
        <a
          href="#/"
          className="flex items-center gap-2.5 bg-brand pl-4 pr-5 text-black md:min-w-[260px] md:pl-8"
          aria-label="Podróże z Rondlem, strona startowa"
        >
          <Logo className="h-11 w-11" />
          <span className="font-display text-[15px] font-bold leading-[1.05]">Podróże<br />z Rondlem</span>
        </a>
        {/* Na starcie te same dwa przyciski są pod napisem, więc pasek zostaje pusty */}
        {k !== 'home' && <nav className="ml-auto hidden items-stretch gap-2 pr-6 md:flex" aria-label="Główna nawigacja">
          {TOP.map(({ key, href, label }) => (
            <a
              key={key}
              href={href}
              aria-current={k === key ? 'page' : undefined}
              className={cx(
                'inline-flex items-center border-b-4 px-5 pt-1 text-[15px] font-bold transition-colors',
                k === key ? 'border-brand text-ink' : 'border-transparent text-ink-soft hover:text-ink',
              )}
            >
              {label}
            </a>
          ))}
        </nav>}
      </div>
    </header>
  );
}

const BOTTOM = [
  { key: 'home', href: '#/', short: 'Start', Icon: Home },
  { key: 'planned', href: '#/planowane', short: 'Planowane', Icon: CalendarRange },
  { key: 'finished', href: '#/zakonczone', short: 'Zakończone', Icon: Mountain },
  { key: 'add', href: '#/planowane/dodaj', short: 'Dodaj', Icon: Plus },
] as const;

export function BottomNav({ route, archived }: { route: Route; archived?: boolean }) {
  const k = activeKey(route, archived);
  return (
    <nav
      className="vt-botnav fixed inset-x-0 bottom-0 z-[1100] border-t border-line bg-surface md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Nawigacja"
    >
      <div className="grid h-16 grid-cols-4">
        {BOTTOM.map(({ key, href, short, Icon }) => (
          <a
            key={key}
            href={href}
            aria-current={k === key ? 'page' : undefined}
            className={cx('flex flex-col items-center justify-center gap-0.5 text-[12px] font-bold', k === key ? 'text-brand' : 'text-ink-soft')}
          >
            <span className={cx('grid h-7 w-12 place-items-center rounded-md transition-colors', k === key && 'bg-brand text-black')}>
              <Icon size={19} aria-hidden />
            </span>
            {short}
          </a>
        ))}
      </div>
    </nav>
  );
}
