import { createContext, useCallback, useContext, useState } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import {
  Bed, Binoculars, Bus, Check, Copy, Landmark, MapPin, Star, Ticket, Umbrella, UtensilsCrossed,
} from 'lucide-react';
import type { Category } from '../types';
import { CATEGORY, copyText, fmtGps } from '../lib/utils';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';
export function Button({
  variant = 'secondary', size = 'md', className, children, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-md font-bold transition-colors disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap',
        size === 'sm' ? 'h-9 px-3 text-sm' : 'h-11 px-4 text-sm',
        variant === 'primary' && 'bg-brand-btn text-black hover:bg-brand-deep',
        variant === 'secondary' && 'bg-surface border border-line text-ink hover:bg-paper-2',
        variant === 'quiet' && 'text-ink-soft hover:text-ink hover:bg-paper-2',
        variant === 'danger' && 'bg-surface border border-line text-danger hover:bg-red-50',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  href, variant = 'secondary', size = 'md', className, children, external,
}: { href: string; variant?: Variant; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string; children: ReactNode; external?: boolean }) {
  return (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-md font-bold transition-colors whitespace-nowrap',
        size === 'sm' ? 'h-9 px-3 text-sm' : size === 'lg' ? 'h-14 px-7 text-lg' : size === 'xl' ? 'h-16 px-9 text-xl' : 'h-11 px-4 text-sm',
        variant === 'primary' && 'bg-brand-btn text-black hover:bg-brand-deep',
        variant === 'secondary' && 'bg-surface border border-line text-ink hover:bg-paper-2',
        variant === 'quiet' && 'text-ink-soft hover:text-ink hover:bg-paper-2',
        className,
      )}
    >
      {children}
    </a>
  );
}

export function Badge({ tone = 'neutral', children, className }: { tone?: 'neutral' | 'ok' | 'food' | 'brand'; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold',
        tone === 'neutral' && 'bg-paper-2 text-ink-soft',
        tone === 'ok' && 'bg-ok-soft text-ok',
        tone === 'food' && 'bg-food-soft text-food-ink',
        tone === 'brand' && 'bg-brand-soft text-brand-deep',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-xl border border-line bg-surface', className)}>{children}</div>;
}

const ICONS: Record<Category, typeof Landmark> = {
  zabytek: Landmark, widok: Binoculars, transport: Bus, wycieczka: Ticket,
  jedzenie: UtensilsCrossed, nocleg: Bed, plaza: Umbrella, inne: MapPin,
};
export function CategoryIcon({ category, size = 18, className }: { category: Category; size?: number; className?: string }) {
  const I = ICONS[category] || MapPin;
  return <I size={size} className={className} aria-hidden />;
}
export function CategoryDot({ category, n }: { category: Category; n?: number }) {
  const bg = CATEGORY[category]?.pin || '#A7ADA8';
  return (
    <span
      className={'grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-paper text-black'}
      style={{ background: bg }}
      title={CATEGORY[category]?.label}
    >
      {n ? <span className="font-display text-[13px] font-bold leading-none">{n}</span> : <CategoryIcon category={category} size={16} />}
    </span>
  );
}

export function Stars({ value = 0, onChange, size = 16 }: { value?: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <span className="inline-flex items-center" role={onChange ? 'radiogroup' : undefined} aria-label={`Ocena ${value} z 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const on = i <= value;
        const star = <Star size={size} className={on ? 'fill-[#E0A526] text-[#E0A526]' : 'text-line'} strokeWidth={on ? 1.5 : 2} aria-hidden />;
        return onChange ? (
          <button key={i} type="button" className="p-0.5 -m-0.5 rounded hover:scale-110 transition-transform" onClick={() => onChange(i === value ? 0 : i)} aria-label={`${i} z 5`}>
            {star}
          </button>
        ) : (
          <span key={i} className="p-0.5 -m-0.5">{star}</span>
        );
      })}
    </span>
  );
}

export function GpsChip({ lat, lng }: { lat: number; lng: number }) {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={async (e) => {
        e.stopPropagation();
        if (await copyText(`${lat}, ${lng}`)) toast('Skopiowano współrzędne');
      }}
      className="inline-flex items-center gap-1.5 rounded bg-paper-2 px-2 py-1 text-xs font-medium text-ink-soft tnum hover:text-ink"
      title="Kopiuj współrzędne"
    >
      <MapPin size={13} aria-hidden /> {fmtGps(lat, lng)} <Copy size={12} aria-hidden />
    </button>
  );
}

/** Miasta w kolejności zwiedzania, połączone kreską jak przystanki na rozkładzie. */
export function RouteLine({ cities, className, max }: { cities: string[]; className?: string; max?: number }) {
  const list = max && cities.length > max ? [...cities.slice(0, max), `+${cities.length - max}`] : cities;
  return (
    <ol className={cx('route-line', className)} aria-label="Trasa">
      {list.map((c, i) => <li key={i}>{c}</li>)}
    </ol>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-xs font-semibold text-ink-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
    </label>
  );
}
export const inputCls =
  'w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-soft/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25';

export function SectionTitle({ eyebrow, children, action }: { eyebrow?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl">{children}</h2>
        {eyebrow && <p className="mt-1 text-sm text-ink-soft">{eyebrow}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------- Toast ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout((show as unknown as { t?: number }).t);
    (show as unknown as { t?: number }).t = window.setTimeout(() => setMsg(null), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[2000] flex justify-center px-4 md:bottom-8">
        {msg && (
          <div className="anim-rise pointer-events-auto flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-black shadow-float">
            <Check size={16} aria-hidden /> {msg}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  );
}
