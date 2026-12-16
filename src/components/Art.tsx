/** Logo i ilustracje okładek (bez zewnętrznych zdjęć — działają zawsze). */
import type { Trip } from '../types';
import { cx } from './ui';

export function Logo({ className }: { className?: string }) {
  // Rondelek: biała emalia, czarny rant i rączka, pinezka w środku, para nad garnkiem w kolorze tekstu
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M41 31h15a3.5 3.5 0 0 1 0 7H41z" fill="#000" />
      <path d="M8 27h34v13a11 11 0 0 1-11 11H19A11 11 0 0 1 8 40z" fill="#E5EBE4" stroke="#000" strokeWidth="3" strokeLinejoin="round" />
      <rect x="4" y="23" width="42" height="6" rx="3" fill="#000" />
      <path d="M25 46s-6.5-6.6-6.5-11a6.5 6.5 0 0 1 13 0c0 4.4-6.5 11-6.5 11z" fill="#FF6B4A" />
      <circle cx="25" cy="35" r="2.4" fill="#E5EBE4" />
      <path d="M16 17c2-2 2-4 0-6M25 17c2-2 2-4 0-6M34 17c2-2 2-4 0-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const SCENES: Record<string, { sky: [string, string]; sun: string; layers: { d: string; fill: string }[] }> = {
  mountains: {
    sky: ['#2A1640', '#0D0114'], sun: '#E5EBE4',
    layers: [
      { d: 'M0 150 L70 80 L120 120 L190 50 L250 110 L320 60 L400 130 L400 240 L0 240Z', fill: '#3A2D47' },
      { d: 'M190 50 L212 72 L200 70 L190 80 L178 68Z', fill: '#E5EBE4' },
      { d: 'M0 175 L90 120 L160 165 L240 115 L330 160 L400 140 L400 240 L0 240Z', fill: '#24182F' },
      { d: 'M0 205 L120 170 L230 200 L320 178 L400 200 L400 240 L0 240Z', fill: '#00D538' },
      { d: 'M0 225 L140 205 L260 222 L400 210 L400 240 L0 240Z', fill: '#000000' },
    ],
  },
  hills: {
    sky: ['#2A1640', '#0D0114'], sun: '#FF6B4A',
    layers: [
      { d: 'M0 150 C80 110 160 140 220 120 C290 98 350 125 400 112 L400 240 L0 240Z', fill: '#1F3A24' },
      { d: 'M0 180 C90 140 170 175 250 150 C320 128 360 150 400 145 L400 240 L0 240Z', fill: '#0F4A1C' },
      { d: 'M0 210 C100 185 200 212 300 190 C350 180 380 190 400 188 L400 240 L0 240Z', fill: '#002C0A' },
      { d: 'M262 190 q4 -40 8 0Z M282 186 q4 -46 8 0Z M302 182 q4 -38 8 0Z', fill: '#000000' },
      { d: 'M0 228 L400 220 L400 240 L0 240Z', fill: '#00D538' },
    ],
  },
  sea: {
    sky: ['#2A1640', '#0D0114'], sun: '#E5EBE4',
    layers: [
      { d: 'M0 140 C60 120 120 135 160 128 L160 160 L0 160Z', fill: '#3A2D47' },
      { d: 'M0 150 L400 150 L400 240 L0 240Z', fill: '#0F3A2A' },
      { d: 'M0 175 C60 168 120 182 200 174 C280 166 340 180 400 172 L400 240 L0 240Z', fill: '#002C0A' },
      { d: 'M0 205 C80 198 170 212 260 202 C320 196 370 206 400 200 L400 240 L0 240Z', fill: '#000000' },
      { d: 'M290 140 l20 -18 l20 18Z M300 140 l0 -16', fill: '#E5EBE4' },
    ],
  },
  city: {
    sky: ['#2A1640', '#0D0114'], sun: '#00D538',
    layers: [
      { d: 'M0 240 L0 150 L30 150 L30 120 L55 120 L55 160 L90 160 L90 100 L100 85 L110 100 L110 165 L150 165 L150 130 L190 130 L190 70 C190 50 230 50 230 70 L230 140 L270 140 L270 115 L300 115 L300 155 L340 155 L340 125 L370 125 L370 160 L400 160 L400 240Z', fill: '#24182F' },
      { d: 'M0 240 L0 190 L60 190 L60 175 L120 175 L120 195 L200 195 L200 180 L280 180 L280 198 L400 190 L400 240Z', fill: '#000000' },
    ],
  },
  food: {
    sky: ['#1B1024', '#0D0114'], sun: '#FF6B4A',
    layers: [
      { d: 'M0 170 L400 170 L400 240 L0 240Z', fill: '#FF6B4A' },
      { d: 'M110 165 a90 26 0 0 0 180 0Z', fill: '#E5EBE4' },
      { d: 'M140 162 a60 16 0 0 0 120 0Z', fill: '#FF6B4A' },
      { d: 'M0 200 L400 200 L400 240 L0 240Z', fill: '#000000' },
    ],
  },
  ruins: {
    sky: ['#2A1640', '#0D0114'], sun: '#FF6B4A',
    layers: [
      { d: 'M0 170 C100 150 300 150 400 165 L400 240 L0 240Z', fill: '#3A2D47' },
      { d: 'M110 175 L110 110 L125 110 L125 175Z M160 175 L160 110 L175 110 L175 175Z M210 175 L210 110 L225 110 L225 175Z M260 175 L260 110 L275 110 L275 175Z M100 110 L285 110 L285 98 L100 98Z', fill: '#E5EBE4' },
      { d: 'M0 200 C120 188 260 205 400 195 L400 240 L0 240Z', fill: '#24182F' },
      { d: 'M0 225 L400 218 L400 240 L0 240Z', fill: '#000000' },
    ],
  },
};
export const COVER_THEMES = [
  ['mountains', 'Góry'], ['hills', 'Wzgórza'], ['sea', 'Morze'], ['city', 'Miasto'], ['ruins', 'Antyk'], ['food', 'Kuchnia'],
] as const;

export function Scene({ theme = 'mountains', className, label }: { theme?: string; className?: string; label?: string }) {
  const s = SCENES[theme] || SCENES.mountains;
  const gid = `sky-${theme}`;
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={s.sky[0]} />
          <stop offset="1" stopColor={s.sky[1]} />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill={`url(#${gid})`} />
      <circle cx="300" cy="70" r="28" fill={s.sun} opacity=".85" />
      {s.layers.map((l, i) => <path key={i} d={l.d} fill={l.fill} />)}
    </svg>
  );
}

export function Cover({ trip, className }: { trip: Trip; className?: string }) {
  if (trip.cover?.src)
    return <img src={trip.cover.src} alt="" className={cx('h-full w-full object-cover', className)} loading="lazy" />;
  return <Scene theme={trip.cover?.theme} className={cx('h-full w-full', className)} />;
}

export function PhotoImg({ src, alt, className }: { src: string; alt: string; className?: string }) {
  if (src.startsWith('postcard:')) return <Scene theme={src.slice(9)} className={className} label={alt} />;
  return <img src={src} alt={alt} className={cx('object-cover', className)} loading="lazy" />;
}
