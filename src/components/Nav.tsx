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
    <header className="sticky top-0 z-[1100] border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-4 md:px-6">
        <a href="#/" className="flex items-center gap-2.5 text-ink" aria-label="Podróże z Rondlem — strona główna">
          <Logo className="h-9 w-9" />
          <span className="font-display text-[19px] font-bold leading-none tracking-tight">
            PODRÓŻE <span className="font-medium italic text-copper">z</span> RONDLEM
          </span>
        </a>
        <nav className="ml-auto hidden items-center gap-1 md:flex" aria-label="Główna nawigacja">
          {ITEMS.map(({ key, href, label, Icon }) => (
            <a
              key={key}
              href={href}
              aria-current={k === key ? 'page' : undefined}
              className={cx(
                'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors',
                k === key ? 'bg-paper-2 text-ink' : 'text-ink-soft hover:bg-paper-2 hover:text-ink',
              )}
            >
              <Icon size={16} aria-hidden /> {label}
            </a>
          ))}
          <a
            href="#/today"
            className={cx(
              'ml-2 inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition-colors',
              k === 'today' ? 'bg-copper-deep text-white' : 'bg-copper-btn text-white hover:bg-copper-deep',
            )}
          >
            <CalendarCheck size={16} aria-hidden /> W trasie (Dzisiaj)
          </a>
        </nav>
      </div>
    </header>
  );
}

export function BottomNav({ route }: { route: Route }) {
  const k = activeKey(route);
  const items = [...ITEMS, { key: 'today', href: '#/today', label: 'W trasie (Dzisiaj)', short: 'Dzisiaj', Icon: CalendarCheck }] as const;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-[1100] border-t border-line bg-surface md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Nawigacja"
    >
      <div className="grid h-16 grid-cols-4">
        {items.map(({ key, href, short, Icon }) => (
          <a
            key={key}
            href={href}
            aria-current={k === key ? 'page' : undefined}
            className={cx('flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', k === key ? 'text-copper-deep' : 'text-ink-soft')}
          >
            <span className={cx('grid h-7 w-12 place-items-center rounded-full transition-colors', k === key && 'bg-copper-soft')}>
              <Icon size={19} aria-hidden />
            </span>
            {short}
          </a>
        ))}
      </div>
    </nav>
  );
}
