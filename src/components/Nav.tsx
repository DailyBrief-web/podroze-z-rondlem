import { Archive, CalendarCheck, Compass, Plus } from 'lucide-react';
import type { Route } from '../lib/store';
import { Logo } from './Art';
import { cx } from './ui';

type Key = 'upcoming' | 'archive' | 'new' | 'today' | null;

export function activeKey(route: Route): Key {
  const [a] = route.parts;
  if (!a) return route.query.get('tab') === 'archive' ? 'archive' : 'upcoming';
  if (a === 'new') return 'new';
  if (a === 'today') return 'today';
  return null;
}

const ITEMS = [
  { key: 'upcoming', href: '#/', label: 'Nadchodzące wyprawy', short: 'Wyprawy', Icon: Compass },
  { key: 'archive', href: '#/?tab=archive', label: 'Historia podróży', short: 'Archiwum', Icon: Archive },
  { key: 'new', href: '#/new', label: 'Dodaj nową podróż', short: 'Dodaj', Icon: Plus },
] as const;

export function TopNav({ route }: { route: Route }) {
  const k = activeKey(route);
  return (
    <header className="sticky top-0 z-[1100] bg-brand text-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-4 md:px-6">
        <a href="#/" className="flex items-center gap-2 text-white" aria-label="Podróże z Rondlem, strona główna">
          <Logo className="h-10 w-10" />
          <span className="font-display text-[26px] font-extrabold leading-none">Podróże z Rondlem</span>
        </a>
        <nav className="ml-auto hidden items-stretch self-stretch md:flex" aria-label="Główna nawigacja">
          {ITEMS.map(({ key, href, label }) => (
            <a
              key={key}
              href={href}
              aria-current={k === key ? 'page' : undefined}
              className={cx(
                'inline-flex items-center border-b-4 px-3 pt-1 text-sm font-semibold transition-colors',
                k === key ? 'border-white text-white' : 'border-transparent text-white/80 hover:text-white',
              )}
            >
              {label}
            </a>
          ))}
          <a
            href="#/today"
            className={cx(
              'my-3 ml-3 inline-flex items-center gap-1.5 rounded-md px-3.5 text-sm font-bold transition-colors',
              k === 'today' ? 'bg-ink text-white' : 'bg-white text-brand-deep hover:bg-paper-2',
            )}
          >
            <CalendarCheck size={16} aria-hidden /> Dzisiaj w trasie
          </a>
        </nav>
      </div>
    </header>
  );
}

export function BottomNav({ route }: { route: Route }) {
  const k = activeKey(route);
  const items = [...ITEMS, { key: 'today', href: '#/today', label: 'Dzisiaj w trasie', short: 'Dzisiaj', Icon: CalendarCheck }] as const;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-[1100] border-t-4 border-brand bg-surface md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Nawigacja"
    >
      <div className="grid h-16 grid-cols-4">
        {items.map(({ key, href, short, Icon }) => (
          <a
            key={key}
            href={href}
            aria-current={k === key ? 'page' : undefined}
            className={cx('flex flex-col items-center justify-center gap-0.5 text-[12px] font-semibold', k === key ? 'text-brand-deep' : 'text-ink-soft')}
          >
            <span className={cx('grid h-7 w-12 place-items-center rounded-md transition-colors', k === key && 'bg-brand text-white')}>
              <Icon size={19} aria-hidden />
            </span>
            {short}
          </a>
        ))}
      </div>
    </nav>
  );
}
