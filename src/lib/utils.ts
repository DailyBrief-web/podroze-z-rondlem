import type { Category, Day, Point, Trip } from '../types';

export const uid = (p = 'x') => `${p}-${Math.random().toString(36).slice(2, 9)}`;

const MONTHS_GEN = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const MONTHS_SHORT = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const WEEKDAYS = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
const WEEKDAYS_SHORT = ['nd', 'pn', 'wt', 'śr', 'czw', 'pt', 'sob'];

export const parseDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayISO = () => toISO(new Date());
export const addDays = (iso: string, n: number) => {
  const d = parseDate(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const daysBetween = (a: string, b: string) =>
  Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000);

export const fmtDay = (iso: string) => {
  const d = parseDate(iso);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
};
export const fmtDayShort = (iso: string) => {
  const d = parseDate(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
};
export const fmtWeekday = (iso: string) => WEEKDAYS[parseDate(iso).getDay()];
export const fmtWeekdayShort = (iso: string) => WEEKDAYS_SHORT[parseDate(iso).getDay()];
export const fmtRange = (a: string, b: string) => {
  const A = parseDate(a), B = parseDate(b);
  if (A.getFullYear() === B.getFullYear() && A.getMonth() === B.getMonth())
    return `${A.getDate()}–${B.getDate()} ${MONTHS_GEN[A.getMonth()]} ${A.getFullYear()}`;
  if (A.getFullYear() === B.getFullYear())
    return `${fmtDay(a)} – ${fmtDay(b)} ${A.getFullYear()}`;
  return `${fmtDay(a)} ${A.getFullYear()} – ${fmtDay(b)} ${B.getFullYear()}`;
};
export const yearOf = (iso: string) => iso.slice(0, 4);

export const plural = (n: number, one: string, few: string, many: string) => {
  if (n === 1) return one;
  const t = n % 10, h = n % 100;
  return t >= 2 && t <= 4 && (h < 12 || h > 14) ? few : many;
};

export const CATEGORY: Record<Category, { label: string; color: string; pin: string }> = {
  zabytek: { label: 'Zabytek', color: 'text-copper', pin: '#C85A32' },
  widok: { label: 'Punkt widokowy', color: 'text-copper', pin: '#C85A32' },
  wycieczka: { label: 'Wycieczka', color: 'text-sage', pin: '#2E6F56' },
  jedzenie: { label: 'Jedzenie', color: 'text-saffron-ink', pin: '#D98A2B' },
  transport: { label: 'Transport', color: 'text-ink', pin: '#1C2A39' },
  nocleg: { label: 'Nocleg', color: 'text-ink', pin: '#1C2A39' },
  plaza: { label: 'Plaża', color: 'text-copper', pin: '#C85A32' },
  inne: { label: 'Inne', color: 'text-ink-soft', pin: '#5B6673' },
};
export const CATEGORIES = Object.keys(CATEGORY) as Category[];

export const hasGeo = (o: { lat?: number | null; lng?: number | null }) =>
  typeof o.lat === 'number' && typeof o.lng === 'number' && !Number.isNaN(o.lat) && !Number.isNaN(o.lng);

export const mapsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
export const fmtGps = (lat: number, lng: number) => `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

/** Punkt na mapie (pinezka) — z planu, restauracji, wycieczki albo noclegu. */
export interface Stop {
  key: string;
  n: number; // kolejność, 0 = bez numeru
  lat: number;
  lng: number;
  title: string;
  time?: string;
  desc?: string;
  category: Category;
  photo?: string;
  dayId: string;
  dayIndex: number;
  link?: string;
  linkLabel?: string;
}

const near = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  Math.abs(a.lat - b.lat) < 0.00015 && Math.abs(a.lng - b.lng) < 0.00015;

export function dayStops(day: Day, dayIndex: number): Stop[] {
  const out: Stop[] = [];
  let n = 0;
  const push = (s: Omit<Stop, 'n' | 'dayId' | 'dayIndex'>, numbered = true) => {
    if (out.some((o) => near(o, s))) return;
    out.push({ ...s, n: numbered ? ++n : 0, dayId: day.id, dayIndex });
  };
  for (const p of day.points) {
    if (!hasGeo(p)) continue;
    const r = day.restaurants.find((x) => x.pointId === p.id);
    push({
      key: p.id, lat: p.lat!, lng: p.lng!, title: p.title, time: p.time, category: p.category,
      desc: [p.desc, r?.dishes.length ? `Polecane: ${r.dishes.join(', ')}.` : ''].filter(Boolean).join(' '),
      photo: p.photo, link: p.link, linkLabel: p.linkLabel,
    });
  }
  for (const r of day.restaurants) {
    if (!hasGeo(r)) continue;
    push({ key: r.id, lat: r.lat!, lng: r.lng!, title: `${r.meal}: ${r.name}`, time: r.time, category: 'jedzenie',
      desc: [r.desc, r.dishes.length ? `Polecane: ${r.dishes.join(', ')}.` : ''].filter(Boolean).join(' ') });
  }
  for (const t of day.tours) {
    if (!hasGeo(t)) continue;
    push({ key: t.id, lat: t.lat!, lng: t.lng!, title: t.title, time: t.time, category: 'wycieczka', desc: t.desc, link: t.link, linkLabel: 'Otwórz voucher' });
  }
  if (day.stay && hasGeo(day.stay)) {
    push({ key: `${day.id}-stay`, lat: day.stay.lat!, lng: day.stay.lng!, title: `Nocleg: ${day.stay.name}`, category: 'nocleg', desc: day.stay.address }, false);
  }
  return out;
}

export function tripStops(trip: Trip): Stop[] {
  return trip.days.flatMap((d, i) => dayStops(d, i));
}

/** Indeks dnia przypadającego dziś, -1 jeśli podróż nie trwa. */
export function todayIndex(trip: Trip, today = todayISO()) {
  return trip.days.findIndex((d) => d.date === today);
}

export function tripStats(trips: Trip[]) {
  const archive = trips.filter((t) => t.status === 'archive');
  const countries = new Set(archive.map((t) => t.country.trim()).filter(Boolean));
  const points = trips.reduce((s, t) => s + tripStops(t).length, 0);
  const restaurants = trips.reduce((s, t) => s + t.days.reduce((a, d) => a + d.restaurants.length, 0), 0);
  return { countries: countries.size, done: archive.length, points, restaurants };
}

export function nextTrip(trips: Trip[], today = todayISO()) {
  return trips
    .filter((t) => t.status === 'planned' && t.end >= today)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
}

export function pointsDone(trip: Trip) {
  const all = trip.days.flatMap((d) => d.points.filter((p) => p.category !== 'transport'));
  return { done: all.filter((p) => p.done).length, total: all.length };
}

export const isUrl = (s?: string) => !!s && /^(https?:|data:image\/)/.test(s);

export const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
};

export function download(name: string, text: string, type = 'application/json') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const sortPointsByTime = (points: Point[]) => points; // kolejność ręczna = kolejność zwiedzania
