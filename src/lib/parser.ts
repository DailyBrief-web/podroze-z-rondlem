/**
 * Importer planów podróży z ChatGPT.
 * Wejście: wklejony tekst (zwykły albo markdown z przycisku „Kopiuj”) lub zapisany plik HTML rozmowy.
 * Wyjście: gotowa podróż (dni, punkty z godzinami i GPS, restauracje, wycieczki, linki) do ręcznej korekty.
 */
import type { Category, Day, LinkItem, Point, Restaurant, Stage, Tour, Trip } from '../types';
import { addDays, toISO, uid } from './utils';

interface Line {
  text: string;
  links: LinkItem[];
  /** zdjęcia z rozmowy (markdown ![opis](adres) albo <img> z zapisanego HTML) */
  images: Img[];
}
interface Img { url: string; alt: string }

export interface ParseResult {
  trip: Trip;
  warnings: string[];
  stats: { days: number; points: number; withGps: number; restaurants: number; tours: number; links: number };
}

const MONTHS: Record<string, number> = {
  stycznia: 1, lutego: 2, marca: 3, kwietnia: 4, maja: 5, czerwca: 6, lipca: 7, sierpnia: 8,
  września: 9, wrzesnia: 9, października: 10, pazdziernika: 10, listopada: 11, grudnia: 12,
  styczeń: 1, luty: 2, marzec: 3, kwiecień: 4, maj: 5, czerwiec: 6, lipiec: 7, sierpień: 8,
  wrzesień: 9, październik: 10, listopad: 11, grudzień: 12,
};
const MONTH_RE = Object.keys(MONTHS).join('|');
const T = String.raw`\d{1,2}[:.]\d{2}`;
const DASH = String.raw`[–—-]`;

const RE = {
  dayHeader: new RegExp(
    String.raw`^(?:dzie[nń]\s*(\d{1,2})\s*(?:[–—:.,-]|\()\s*)?(\d{1,2})\s+(${MONTH_RE})(?:\s+(\d{4}))?(?:\s*r\.)?\s*(?:\(([^)]*)\))?\s*(?:${DASH}|:)\s*(.+)$`, 'i'),
  dayHeaderNum: new RegExp(String.raw`^(?:dzie[nń]\s*(\d{1,2})\s*${DASH}?\s*)?(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?\s*(?:\(([^)]*)\))?\s*(?:${DASH}|:)\s*(.{3,})$`, 'i'),
  dayNumberOnly: new RegExp(String.raw`^dzie[nń]\s*(\d{1,2})\s*(?:${DASH}|:|\.)\s*(.+)$`, 'i'),
  rangeHeader: new RegExp(String.raw`^\d{1,2}\s*${DASH}\s*\d{1,2}\s+(${MONTH_RE})`, 'i'),
  stage: new RegExp(String.raw`^(\d{1,2})(?:\s*${DASH}\s*(\d{1,2}))?\s+(${MONTH_RE})\s*:\s*(.+)$`, 'i'),
  timeOnly: new RegExp(String.raw`^(?:(?:ok\.?|około|po|od|do|godz\.?)\s*)?${T}(?:\s*${DASH}\s*${T})?(?:\s*\/\s*${T})?$`, 'i'),
  timeInline: new RegExp(String.raw`^((?:(?:ok\.?|około|po|od)\s*)?${T}(?:\s*${DASH}\s*${T})?)\s*(?:${DASH}|:|\||\))?\s+(.{3,})$`, 'i'),
  tableHeader: /^(godzina|godz\.?|czas|pora|kiedy)$/i,
  tableHeader2: /^(atrakcja.*|program.*|plan.*|co robimy|aktywność|opis|miejsce)$/i,
  gps: /(-?\d{1,2}\.\d{3,8})\s*,\s*(-?\d{1,3}\.\d{3,8})/,
  meal: /^(obiad|kolacja|śniadanie|lunch|przekąska|kawa|deser)\b(?:\s*,\s*([^–—-]*?))?\s*[–—-]\s*(.+)$/i,
  address: /(\bst\b\.?|street|\bave\b|avenue|\bul\.|ulica|\bal\.|aleja|square|\bsq\b|\broad\b|\brd\b|\bplac\b|\bpl\.|\bvia\b|\bcalle\b|\brue\b|\bstr\.|straße|\d{4,6})/i,
  stayCtx: /zakwaterow|nocleg|hotel|apartament|baza noclegowa|kwatera|hostel/i,
  tour: /(wycieczka wykupiona|wykupiona wycieczka|wycieczka getyourguide|wykupion[ya] (?:transfer|wycieczk)|wycieczka zorganizowana|tour wykupiony)/i,
  tourTime: new RegExp(String.raw`^(?:orientacyjnie|godziny|w godz\.?|czas)\s*:?\s*(${T}\s*${DASH}\s*${T})`, 'i'),
  tripSection: /^(interaktywna mapa|podsumowanie|co warto|uwagi końcowe|praktyczne|budżet|checklista|lista rzeczy|przed wyjazdem|najważniejsze informacje)/i,
  checklistSection: /^(co warto (potwierdzić|sprawdzić|pamiętać)|checklista|lista rzeczy|przed wyjazdem)/i,
  foreignScript: /[Ѐ-ӿ฀-๿Ⴀ-ჿ가-힯぀-ヿ一-鿿]/,
  polish: /[ąćęłńóśźż]/i,
  booking: /getyourguide|viator|klook|tiqets|civitatis|booking\.com|airbnb|12go|busfor|omio|flixbus/i,
};

const GENERIC = new Set(['gps', 'kanio', 'jaski', 'mostu', 'most', 'punkt', 'okoli', 'odcin', 'rejon', 'zakwa', 'orien', 'współ', 'około', 'wodos', 'twier', 'klasz', 'katedr', 'kośc']);
const stem = (w: string) => w.toLowerCase().slice(0, Math.min(5, Math.max(3, w.length - 1)));
const words = (s: string) => s.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length >= 4);

const isChatUrl = (u: string) => {
  try { return /(^|\.)(chatgpt\.com|openai\.com|mapbox\.com)$/.test(new URL(u).hostname); } catch { return false; }
};
const cleanUrl = (u: string) => {
  try {
    const url = new URL(u);
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach((k) => url.searchParams.delete(k));
    return url.toString();
  } catch {
    return u;
  }
};

/* ---------------- Przygotowanie linii ---------------- */
function toLines(raw: string): Line[] {
  const out: Line[] = [];
  // zdjęcie w osobnej linii trafia do następnej linii z tekstem (zwykle to nagłówek miejsca albo jego opis)
  let carry: Img[] = [];
  for (let s of raw.replace(/\r/g, '').split('\n')) {
    s = s.trim();
    if (!s) continue;
    // tabela markdown → komórki jako osobne linie
    if (/^\|.*\|$/.test(s)) {
      if (/^\|[\s:|-]+\|$/.test(s)) continue;
      const cells = s.slice(1, -1).split('|').map((c) => c.trim()).filter(Boolean);
      cells.forEach((c) => out.push(...toLines(c)));
      continue;
    }
    const images: Img[] = [];
    s = s.replace(/!\[([^\]]*)\]\(((?:https?|local):[^)\s]+)\)/g, (_, _alt: string, url: string) => {
      if (isPhotoUrl(url)) images.push({ url, alt: _alt });
      return '';
    });
    const links: LinkItem[] = [];
    s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, label: string, url: string) => {
      links.push({ label: label.replace(/[*_`]/g, '').trim(), url: cleanUrl(url) });
      return label;
    });
    s = s.replace(/(?<![(\w])(https?:\/\/[^\s)]+)/g, (url: string) => {
      if (!links.some((l) => l.url === cleanUrl(url))) links.push({ label: '', url: cleanUrl(url) });
      return '';
    });
    s = s
      .replace(/^#{1,6}\s*/, '')
      .replace(/^>\s*/, '')
      .replace(/^(?:[-*•·]|\d+[.)])\s+(?=\S)/, '')
      .replace(/\*\*|__|`/g, '')
      .replace(/(^|\s)\*(\S[^*]*\S)\*(?=\s|$)/g, '$1$2')
      .trim();
    const filtered = links.filter((l) => !isChatUrl(l.url) && !images.some((im) => im.url === l.url));
    if (!s && !filtered.length) {
      carry.push(...images);
      continue;
    }
    if (!s && filtered.length && out.length) {
      out[out.length - 1].links.push(...filtered);
      carry.push(...images);
      continue;
    }
    out.push({ text: s, links: filtered, images: [...carry, ...images] });
    carry = [];
  }
  if (carry.length && out.length) out[out.length - 1].images.push(...carry);
  return out;
}

/** Prawdziwe zdjęcie, a nie ikonka strony, awatar czy grafika interfejsu czatu. */
function isPhotoUrl(url: string) {
  return /^(https?|local):/.test(url) && !/favicon|gravatar|avatar|\.svg(\?|$)|oaistatic\.com|\/static\/|logo|sprite|emoji/i.test(url);
}

const looksEnglish = (s: string) =>
  !RE.polish.test(s) && (s.match(/\b(the|of|and|with|for|in|to|from|your|near|best)\b/gi) || []).length >= 2;
const isNoise = (s: string) => RE.foreignScript.test(s) || looksEnglish(s) || /\s\|\s|\[\d{4}\]/.test(s);

const isParagraph = (s: string) => {
  if (s.length < 25 || isNoise(s) || /^gps/i.test(s) || /^planowan/i.test(s)) return false;
  if (/[.!?]$/.test(s)) return true;
  return s.split(/\s+/).length >= 12 && RE.polish.test(s);
};

const guessCategory = (s: string): Category => {
  const t = s.toLowerCase();
  const visiting = /zwiedz/.test(t);
  if (/obiad|kolacj|śniadani|restaurac|lunch|bazar|targ z/.test(t)) return 'jedzenie';
  if (!visiting && /przyjazd|przejazd|autobus|marszrutk|taksówk|bolt|transfer|dojazd|dworzec|pociąg|lot\b|lotnisk|powrót do|odjazd|zbiórka|wyjazd/.test(t)) return 'transport';
  if (/wycieczk|getyourguide/.test(t)) return 'wycieczka';
  if (/plaż|kąpiel/.test(t)) return 'plaza';
  if (/nocleg|apartament|hotel|zakwaterow|bagaż/.test(t)) return 'nocleg';
  if (/jaskini/.test(t)) return 'zabytek';
  if (/punkt widokow|widok|panoram|most|kanion|jezior|wodospad|park|promenad|bulwar|kolejka linowa/.test(t)) return 'widok';
  if (/sobór|katedr|kości|klasztor|twierdz|pomnik|muzeum|bazylik|plac|zamek|świątyni|stare miasto|ruiny|wieża|rzeźb|teatr|meczet|cerkiew|fontann|\btarg\b|jaskini|skaln/.test(t)) return 'zabytek';
  return 'inne';
};

const extractGps = (s: string) => {
  const m = s.match(RE.gps);
  return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null;
};
const stripGps = (s: string) =>
  s
    .replace(/[.,;]?\s*(?:\(?\s*)?(?:gps|współrzędne)[^:]*:\s*(?:około\s*)?-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+\s*\)?\.?/gi, '')
    .replace(RE.gps, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const ensureDot = (s: string) => (s && !/[.!?…]$/.test(s) ? `${s}.` : s);

function splitActivity(text: string) {
  const t = stripGps(text);
  let m = t.match(/^(.{2,90}?)\s+[–—-]\s+(.+)$/);
  if (m) return { title: m[1].trim(), desc: ensureDot(cap(m[2].trim())) };
  const re = /\.\s+/g;
  let mm: RegExpExecArray | null;
  while ((mm = re.exec(t))) {
    const before = t.slice(0, mm.index);
    const lastWord = before.split(/\s+/).pop() || '';
    if (before.length > 70) break;
    if (before.length < 2 || /^(im|ul|św|al|ok|godz|np|tzw|r|ks|pl|dr|bł|płd|płn|wsch|zach)$/i.test(lastWord) || /^\p{Lu}$/u.test(lastWord)) continue;
    return { title: before.trim(), desc: ensureDot(t.slice(mm.index + mm[0].length).trim()) };
  }
  return { title: t.replace(/\.$/, ''), desc: '' };
}

function extractDishes(desc: string): string[] {
  const m = desc.match(/(?:szczególnie polecam|polecam|proponuję(?: także)?|warto zamówić|warto spróbować|spróbuj|polecane(?: dania)?|specjalnością (?:jest|są)|szczególnie)[:\s]+([^.]+)/i);
  if (!m) return [];
  return m[1].split(/\s[–—-]\s/)[0]
    .replace(/\(.*?\)/g, (x) => x.replace(/,/g, ';'))
    .split(/,|\s+i\s+|\s+oraz\s+/)
    .map((x) => x.replace(/;/g, ',').replace(/^potraw\s+/i, '').trim())
    .filter((x) => x.length > 1 && x.length < 50);
}

const firstTime = (s?: string) => s?.match(/\d{1,2}[:.]\d{2}/)?.[0].replace('.', ':');

/* ---------------- Główny parser ---------------- */
export function parsePlan(raw: string, opts: { fallbackStart?: string } = {}): ParseResult {
  const lines = toLines(raw);
  const warnings: string[] = [];
  const titleLine = lines[0]?.text || 'Nowa podróż';
  const yearMatch = raw.match(/\b(20\d{2})\b/);
  let year = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();

  const tm = titleLine.match(/^(.+?)\s+[–—-]\s+(.+)$/);
  const title = (tm ? tm[1] : titleLine).trim();
  const subtitle = tm ? cap(tm[2].trim()) : '';
  const countryGuess = title.replace(/\b20\d{2}\b/, '').trim().split(/[\s,–—-]+/)[0] || '';

  let cities: string[] = [];
  let description = '';
  const stages: Stage[] = [];
  const days: Day[] = [];
  const tripNotes: string[] = [];
  const checklist: string[] = [];

  let day: Day | null = null;
  let mode: 'pre' | 'day' | 'gap' | 'trip' = 'pre';
  let tripSub: 'notes' | 'check' = 'notes';
  let table = false;
  let tableSeen = false;
  let pendingTime: string | null = null;
  let restaurant: Restaurant | null = null;
  let tour: Tour | null = null;
  let tourDescWanted = false;
  let lastPoint: Point | null = null;
  let firstContent = true;
  const allImages: string[] = [];
  // zdjęcia z rozmowy zebrane dla każdego dnia; do miejsc trafiają na końcu, po podpisach
  const dayImages = new Map<Day, { url: string; hint: string }[]>();

  const isoFor = (d: number, m: number, y?: number) => toISO(new Date(y || year, m - 1, d));

  const newDay = (date: string, rawTitle: string) => {
    let t = rawTitle.trim().replace(/[.:]$/, '');
    let city = '';
    const colon = t.match(/^([^:]{2,40}):\s*(.+)$/);
    const arrow = t.match(/([\p{Lu}][\p{L}-]+)\s*(?:→|->|–>)\s*([\p{Lu}][\p{L}-]+)/u);
    if (colon) { city = colon[1].trim(); t = colon[2].trim(); }
    else if (arrow) city = `${arrow[1]} → ${arrow[2]}`;
    else {
      const found = cities
        .filter((c) => t.toLowerCase().includes(c.toLowerCase()))
        .sort((a, b) => t.toLowerCase().indexOf(a.toLowerCase()) - t.toLowerCase().indexOf(b.toLowerCase()));
      if (found.length === 1) city = found[0];
      else if (found.length >= 2) city = /przejazd|powrót|transfer|\bdo\s/i.test(t) ? `${found[0]} → ${found[found.length - 1]}` : `${found[0]} i ${found[1]}`;
    }
    if (!city) {
      const base = [...days].reverse().find((x) => !x.tours.some((tr) => tr.kind !== 'transfer'));
      city = (base || days[days.length - 1])?.city.split('→').pop()!.trim() || countryGuess;
    }
    day = { id: uid('d'), date, city, title: cap(t), intro: '', tips: [], points: [], restaurants: [], tours: [] };
    days.push(day);
    mode = 'day';
    table = tableSeen = false;
    pendingTime = null;
    restaurant = null;
    tour = null;
    tourDescWanted = false;
    lastPoint = null;
  };

  const addPoint = (time: string, text: string, links: LinkItem[]) => {
    if (!day) return;
    const gps = extractGps(text);
    const { title: ttl, desc } = splitActivity(text);
    const p: Point = { id: uid('p'), time: time.replace(/(\d)\.(\d\d)/g, '$1:$2'), title: ttl, category: guessCategory(text), ...(desc ? { desc } : {}) };
    if (gps) Object.assign(p, gps);
    const l = links[0];
    if (l) { p.link = l.url; p.linkLabel = l.label || 'Link'; }
    day.points.push(p);
    lastPoint = p;
  };

  const matchPoint = (name: string) => {
    if (!day) return null;
    const ws = words(name).map(stem).filter((w) => !GENERIC.has(w));
    if (!ws.length) return null;
    return day.points.find((p) => p.lat == null && ws.some((w) => `${p.title} ${p.desc || ''}`.toLowerCase().includes(w))) || null;
  };

  const attachLinks = (links: LinkItem[]) => {
    if (!day || !links.length) return;
    for (const l of links) {
      const label = l.label || (RE.booking.test(l.url) ? 'Rezerwacja' : 'Link');
      if (tour && !tour.link && /getyourguide|viator|klook|civitatis|tiqets/i.test(l.url)) tour.link = l.url;
      else if (restaurant && !restaurant.link && !RE.booking.test(l.url)) restaurant.link = l.url;
      else if (!(day.links ||= []).some((x) => x.url === l.url)) day.links.push({ label, url: l.url });
    }
  };

  const closeRestaurant = () => {
    const r = restaurant as Restaurant | null;
    if (!r || !day) return;
    r.dishes = extractDishes(r.desc || '');
    const key = words(r.name).map(stem).filter((w) => !GENERIC.has(w) && !['resta', 'resto'].includes(w));
    const meal = /kolacj/i.test(r.meal) ? /kolacj/i : /obiad|lunch/i.test(r.meal) ? /obiad|lunch/i : /śniad/i.test(r.meal) ? /śniad/i : /obiad|kolacj|lunch|śniad/i;
    const linked = new Set(day.restaurants.map((x) => x.pointId).filter(Boolean));
    const named = day.points.filter((pt) => !linked.has(pt.id) && key.some((k) => pt.title.toLowerCase().includes(k)));
    const p =
      named.find((pt) => meal.test(pt.title) || /restaurac/i.test(pt.title) && !/spacer|dojazd/i.test(pt.title)) ||
      named[0] ||
      day.points.find((pt) => !linked.has(pt.id) && pt.category === 'jedzenie' && meal.test(pt.title) && /restaurac|kuchni/i.test(pt.title) && !/\bw jednej\b|według|uznania/i.test(pt.title));
    if (p) {
      r.pointId = p.id;
      if (!r.time) r.time = firstTime(p.time);
      if (r.meal === 'Posiłek') r.meal = /kolacj/i.test(p.title) ? 'Kolacja' : /śniad/i.test(p.title) ? 'Śniadanie' : 'Obiad';
      p.category = 'jedzenie';
      p.title = `${r.meal}: ${r.name.replace(/^restaurant\s+/i, '')}`;
      if (r.lat != null && p.lat == null) { p.lat = r.lat; p.lng = r.lng; }
      if (!p.desc && r.desc) p.desc = r.desc;
    }
    restaurant = null;
  };

  // zdjęcia linii trafiają do dnia, który obowiązuje po jej przeczytaniu (grupa zdjęć tuż przed nagłówkiem należy już do nowego dnia)
  const collectImages = (l: Line) => {
    for (const im of l.images) {
      if (!allImages.includes(im.url)) allImages.push(im.url);
      const d = day as Day | null;
      if (!d) continue;
      if (!dayImages.has(d)) dayImages.set(d, []);
      dayImages.get(d)!.push({ url: im.url, hint: `${im.alt} ${/^(obiad|kolacja|śniadanie|lunch|restauracja)\b/i.test(l.text) && l.text.length < 90 ? l.text : ''}` });
    }
  };

  for (let i = 0; i < lines.length; i++) {
    if (i > 0) collectImages(lines[i - 1]);
    const { text, links } = lines[i];
    if (i === 0) continue;

    if (mode === 'pre') {
      const st = text.match(RE.stage);
      if (st) {
        const mo = MONTHS[st[3].toLowerCase()];
        const label = cap(st[4].replace(/\.$/, ''));
        stages.push({
          id: uid('s'), label,
          from: isoFor(Number(st[1]), mo), to: isoFor(Number(st[2] || st[1]), mo),
          kind: /przejazd|powrót|transfer|autobus|pociąg|lot\b/i.test(label) ? 'przejazd' : /plaż|wypocz|relaks/i.test(label) ? 'wypoczynek' : 'pobyt',
        });
        continue;
      }
    }

    // --- nagłówki dni
    let m = text.match(RE.dayHeader);
    const prevDateKnown = days.length ? days[days.length - 1].date : null;
    if (m && mode !== 'trip') {
      closeRestaurant();
      if (m[4]) year = Number(m[4]);
      newDay(isoFor(Number(m[2]), MONTHS[m[3].toLowerCase()], m[4] ? Number(m[4]) : undefined), m[6]);
      continue;
    }
    m = text.match(RE.dayHeaderNum);
    if (m && mode !== 'trip' && Number(m[3]) <= 12) {
      closeRestaurant();
      newDay(isoFor(Number(m[2]), Number(m[3]), m[4] ? Number(m[4]) : undefined), m[6]);
      continue;
    }
    m = text.match(RE.dayNumberOnly);
    if (m && mode !== 'trip' && !RE.gps.test(text)) {
      closeRestaurant();
      const base = stages[0]?.from || opts.fallbackStart || toISO(new Date());
      newDay(prevDateKnown ? addDays(prevDateKnown, 1) : addDays(base, Number(m[1]) - 1), m[2]);
      continue;
    }
    if (RE.rangeHeader.test(text) && !RE.stage.test(text)) {
      closeRestaurant();
      day = null;
      mode = 'gap';
      continue;
    }
    if (RE.tripSection.test(text) && text.length < 70) {
      closeRestaurant();
      day = null;
      mode = 'trip';
      tripSub = RE.checklistSection.test(text) ? 'check' : 'notes';
      continue;
    }

    // --- przed pierwszym dniem: miasta, opis, etapy
    if (mode === 'pre') {
      if (/\s[•·]\s/.test(text) && !cities.length) {
        cities = text.split(/\s*[•·]\s*/).map((c) => c.trim()).filter(Boolean);
        continue;
      }
      const st = text.match(RE.stage);
      if (st) {
        const mo = MONTHS[st[3].toLowerCase()];
        const label = cap(st[4].replace(/\.$/, ''));
        stages.push({
          id: uid('s'), label,
          from: isoFor(Number(st[1]), mo), to: isoFor(Number(st[2] || st[1]), mo),
          kind: /przejazd|powrót|transfer|autobus|pociąg|lot\b/i.test(label) ? 'przejazd' : /plaż|wypocz|relaks/i.test(label) ? 'wypoczynek' : 'pobyt',
        });
        continue;
      }
      if (isParagraph(text) && !description && firstContent) {
        description = text;
        firstContent = false;
      }
      continue;
    }

    if (mode === 'trip' || mode === 'gap') {
      if (!isParagraph(text)) continue;
      if (mode === 'trip' && tripSub === 'check')
        text.split(/(?<=\.)\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ])/).forEach((s) => {
          if (s.length > 15 && /sprawdz|potwierd|zarezerw|\bkup|zabierz|weź|pamięta|zbiór|rozkład/i.test(s)) checklist.push(s.replace(/\.$/, ''));
          else tripNotes.push(s);
        });
      else tripNotes.push(text);
      continue;
    }

    if (!day) continue;
    const d: Day = day;

    // --- tabela godzinowa
    if (RE.tableHeader.test(text)) {
      table = tableSeen = true;
      pendingTime = null;
      if (lines[i + 1] && RE.tableHeader2.test(lines[i + 1].text)) i++;
      continue;
    }
    if (RE.timeOnly.test(text) && (table || !tableSeen)) {
      closeRestaurant();
      pendingTime = text;
      table = true;
      tableSeen = true;
      continue;
    }
    if (pendingTime) {
      addPoint(pendingTime, text, links);
      pendingTime = null;
      continue;
    }
    if (table) table = false;

    const inl = text.match(RE.timeInline);
    if (inl && !RE.gps.test(inl[1]) && (!tableSeen || /^\p{Lu}/u.test(inl[2])) && !/^\d{1,2}[:.]\d{2}\s*(zł|gel|eur|€|\$)/i.test(text)) {
      closeRestaurant();
      addPoint(inl[1], inl[2], links);
      continue;
    }

    // --- wycieczka wykupiona / transfer
    if (RE.tour.test(text) && text.length < 90) {
      const kind = /transfer/i.test(text) ? 'transfer' : 'wycieczka';
      if (d.tours.some((x) => (x.kind || 'wycieczka') === kind) && (links.length || /^(twoja|twój|zobacz|otwórz|sprawdź|link)/i.test(text))) {
        attachLinks(links);
        continue;
      }
      closeRestaurant();
      const transfer = /transfer/i.test(text);
      const named = text.match(/[–—-]\s*([^–—-].+)$/);
      tour = {
        id: uid('t'),
        title: transfer ? `Transfer${named ? `: ${named[1].trim()}` : ''}` : d.title,
        status: 'wykupiona', provider: /getyourguide/i.test(text) ? 'GetYourGuide' : undefined,
        kind: transfer ? 'transfer' : 'wycieczka',
      };
      d.tours.push(tour);
      tourDescWanted = !transfer;
      attachLinks(links);
      continue;
    }
    const tt = text.match(RE.tourTime);
    if (tt && tour) {
      tour.time = tt[1].replace(/\s+/g, '');
      continue;
    }

    // --- restauracja (linia „Obiad, 13:45 – Nazwa”)
    m = text.match(RE.meal);
    if (m && text.length < 80 && !RE.gps.test(text)) {
      closeRestaurant();
      restaurant = { id: uid('r'), meal: cap(m[1].toLowerCase()), time: firstTime(m[2]), name: m[3].trim(), dishes: [] };
      d.restaurants.push(restaurant);
      continue;
    }

    // --- linia GPS (sama albo „Nazwa: lat, lng”)
    const gps = extractGps(text);
    if (gps && text.length < 140) {
      const name = text.split(':')[0].replace(/^(orientacyjny\s+)?(gps|współrzędne)\s*/i, '').replace(/orientacyjny$/i, '').trim();
      if (restaurant) {
        Object.assign(restaurant as Restaurant, gps);
        closeRestaurant();
        continue;
      }
      if (/^gps\b/i.test(text) && name.length < 3 && lastPoint && (lastPoint as Point).lat == null) {
        Object.assign(lastPoint as Point, gps);
        continue;
      }
      if (tour && (tour as Tour).lat == null) Object.assign(tour as Tour, gps);
      const target = matchPoint(name);
      if (target) Object.assign(target, gps);
      else if (name && !RE.stayCtx.test(name)) {
        const p: Point = {
          id: uid('p'), time: (tour as Tour | null)?.time?.split(/[–—-]/)[0] || '',
          title: words(name).length === 1 && GENERIC.has(stem(name)) ? d.title : cap(name),
          category: tour ? 'wycieczka' : guessCategory(name), ...gps,
        };
        d.points.push(p);
        lastPoint = p;
      } else if (RE.stayCtx.test(text) && d.stay && d.stay.lat == null) Object.assign(d.stay, gps);
      else {
        const p = d.points.find((pt) => pt.lat == null && pt.category !== 'transport' && pt.category !== 'jedzenie');
        if (p) Object.assign(p, gps);
      }
      continue;
    }

    // --- adres (restauracja bez linii „Obiad – …” albo nocleg)
    if (RE.address.test(text) && /\d/.test(text) && text.length < 120 && !isParagraph(text) && !/\s\|\s|\[|\]/.test(text) && !looksEnglish(text.replace(/\b(st|street|ave)\b/gi, ''))) {
      const prev = lines.slice(Math.max(0, i - 4), i).map((l) => l.text);
      if (restaurant && !(restaurant as Restaurant).address) {
        (restaurant as Restaurant).address = text;
        continue;
      }
      const name = [...prev].reverse().find((p) => p.length < 60 && !/[.!?]$/.test(p) && !/^(restauracj|zakwaterow|nocleg|obiad|kolacja)/i.test(p) && !isNoise(p) && !/\s\|\s/.test(p));
      if (prev.some((p) => RE.stayCtx.test(p))) {
        d.stay = { name: name || 'Nocleg', address: text };
        continue;
      }
      if (name) {
        closeRestaurant();
        restaurant = { id: uid('r'), meal: 'Posiłek', name: name.replace(/\s+-\s+.*$/, ''), address: text, dishes: [] };
        d.restaurants.push(restaurant);
      }
      continue;
    }

    // --- akapity: opis restauracji / wycieczki, wstęp dnia, porady
    if (isParagraph(text)) {
      if (restaurant) {
        if (/^planowan/i.test(text)) continue;
        if (/^(godziny|warto zarezerw|restauracja znajduje)/i.test(text) && (restaurant as Restaurant).desc) {
          d.tips!.push(text);
          continue;
        }
        (restaurant as Restaurant).desc = [(restaurant as Restaurant).desc, text].filter(Boolean).join(' ');
        if (/rezerw/i.test(text)) (restaurant as Restaurant).reservation = text;
        continue;
      }
      if (tour && tourDescWanted && !(tour as Tour).desc) {
        (tour as Tour).desc = text;
        tourDescWanted = false;
        continue;
      }
      if (!d.intro && !d.points.length) d.intro = text;
      else d.tips!.push(text);
      attachLinks(links);
      continue;
    }

    attachLinks(links);
  }
  closeRestaurant();
  if (lines.length) collectImages(lines[lines.length - 1]);
  matchPhotos(days, dayImages);

  // nocleg obowiązuje do kolejnej zmiany
  let stay: Day['stay'];
  for (const d of days) {
    if (d.stay) stay = d.stay;
    else if (stay) d.stay = stay;
  }
  // wycieczka bez godzin: weź z punktów
  for (const d of days) for (const t of d.tours) {
    if (!t.time && d.points.length && t.kind !== 'transfer') t.time = `${firstTime(d.points[0].time) || ''}`;
    if (t.lat == null) {
      const p = d.points.find((x) => x.lat != null && x.category !== 'transport');
      if (p && t.kind !== 'transfer') { t.lat = p.lat; t.lng = p.lng; }
    }
  }

  if (!days.length) warnings.push('Nie znalazłem nagłówków dni (np. „18 września (sobota) – Tbilisi” albo „Dzień 1 – Tbilisi”). Dodaj dni ręcznie poniżej.');
  const noGps = days.reduce((s, d) => s + d.points.filter((p) => p.lat == null && p.category !== 'transport').length, 0);
  if (noGps) warnings.push(`${noGps} punktów nie ma współrzędnych GPS — możesz je dopisać albo użyć „Znajdź GPS”.`);

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const start = sorted[0]?.date || stages[0]?.from || toISO(new Date());
  const end = sorted[sorted.length - 1]?.date || stages[stages.length - 1]?.to || start;

  const trip: Trip = {
    id: uid('trip'),
    title, subtitle, status: 'planned', country: countryGuess, category: 'objazdówka',
    start, end, cities: cities.length ? cities : [...new Set(days.map((d) => d.city))],
    description, note: tripNotes.slice(0, 3).join(' '),
    cover: allImages.length ? { theme: 'mountains', src: (days.flatMap((d) => d.points).find((p) => p.photo && p.category !== 'jedzenie')?.photo) || allImages[0] } : { theme: 'mountains' },
    stages, days: sorted,
    checklist: checklist.map((t) => ({ id: uid('c'), text: t, done: false })),
  };

  const pts = days.flatMap((d) => d.points);
  return {
    trip, warnings,
    stats: {
      days: days.length,
      points: pts.length,
      withGps: pts.filter((p) => p.lat != null).length,
      restaurants: days.reduce((s, d) => s + d.restaurants.length, 0),
      tours: days.reduce((s, d) => s + d.tours.length, 0),
      links: days.reduce((s, d) => s + d.tours.filter((t) => t.link).length + (d.links?.length || 0) + d.points.filter((p) => p.link).length, 0),
    },
  };
}

/* ---------------- Zdjęcia z rozmowy → miejsca ---------------- */
// Polskie i angielskie zapisy gruzińskich nazw sprowadzone do jednej postaci: Anczischati = Anchiskhati, Kolchidy = Colchis
const phonetic = (s: string) =>
  s.toLowerCase().replace(/dż|dz/g, 'j').replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/cz/g, 'ch').replace(/sz/g, 'sh').replace(/kh/g, 'h').replace(/ch/g, 'h').replace(/w/g, 'v').replace(/c/g, 'k').replace(/y/g, 'i').replace(/q/g, 'k');
const PHOTO_STOP = new Set(['view', 'panoramik', 'georgia', 'gruzja', 'gruzji', 'gruzii', 'tour', 'tours', 'guide', 'review', 'restaurant', 'restauraja', 'kolaja', 'obiad', 'kitchen', 'vines', 'near', 'from', 'with', 'tikets', 'prises', 'opening', 'hours', 'promos', 'region', 'historikal', 'explore', 'trails', 'natural', 'vonder', 'ancient', 'experiensing', 'arhitektural', 'statue', 'pomnik', 'plak', 'kladka', 'spaer', 'przejazd', 'dojazd', 'downtovn', 'ikonik', 'iconic', 'monastery', 'klasztor', 'katedra', 'kathedral', 'old', 'part', 'metal', 'pedestrian', 'bridge']);
const photoWords = (s: string, skip: Set<string>) =>
  phonetic(s).split(/[^a-z]+/).filter((w) => w.length >= 4 && !PHOTO_STOP.has(w) && !skip.has(w)).map((w) => w.slice(0, 5));

function matchPhotos(days: Day[], dayImages: Map<Day, { url: string; hint: string }[]>) {
  for (const d of days) {
    const imgs = dayImages.get(d);
    if (!imgs) continue;
    // nazwa miasta pasuje do wszystkiego, więc nie rozstrzyga
    const skip = new Set(phonetic(`${d.city} tbilisi kutaisi batumi`).split(/[^a-z]+/).filter(Boolean));
    for (const im of imgs) {
      const want = new Set(photoWords(im.hint, skip));
      if (!want.size) continue;
      let best: Point | null = null;
      let score = 0;
      for (const p of d.points) {
        if (p.photo || p.category === 'transport') continue;
        const sc = photoWords(p.title, skip).filter((w) => want.has(w)).length * 2 + photoWords(p.desc || '', skip).filter((w) => want.has(w)).length;
        if (sc > score) { score = sc; best = p; }
      }
      if (best && score >= 2) best.photo = im.url;
    }
  }
}

/* ---------------- Zapisany plik HTML rozmowy → tekst z linkami ---------------- */
const BLOCK = new Set(['P', 'DIV', 'LI', 'TR', 'TD', 'TH', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'SECTION', 'ARTICLE', 'BLOCKQUOTE', 'TABLE', 'UL', 'OL', 'BR', 'PRE']);
const SKIP = new Set(['SCRIPT', 'STYLE', 'SVG', 'BUTTON', 'NAV', 'ASIDE', 'NOSCRIPT', 'HEADER', 'FOOTER', 'FORM', 'TEXTAREA', 'VIDEO', 'IFRAME', 'TEMPLATE']);

/** Adres zdjęcia z <img>: src, leniwe data-src albo największa pozycja z srcset. */
function imgUrl(el: Element): string {
  const set = el.getAttribute('srcset') || el.getAttribute('data-srcset') || '';
  const best = set.split(',').map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).sort((a, b) => parseFloat(b[1] || '0') - parseFloat(a[1] || '0'))[0]?.[0];
  const src = el.getAttribute('src') || '';
  const w = Number(el.getAttribute('width') || 999);
  const h = Number(el.getAttribute('height') || 999);
  const small = w < 80 || h < 60 || /rounded-full|\bsize-[1-9]\b/.test(el.getAttribute('class') || '') || /avatar|profile|ikona|icon/i.test(el.getAttribute('alt') || '');
  if (small) return '';
  const url = (/^https?:/.test(src) ? src : '') || el.getAttribute('data-src') || best || '';
  if (/^https?:/.test(url)) return url;
  // „Strona internetowa, kompletna” zapisuje zdjęcia do folderu obok pliku: zapamiętaj samą nazwę pliku
  const file = src && !/^(data|blob):/.test(src) ? src.split(/[\\/]/).pop() || '' : '';
  return file ? `local:${encodeURIComponent(safeDecode(file))}` : '';
}
const safeDecode = (x: string) => { try { return decodeURIComponent(x); } catch { return x; } };

/** Nazwy plików zdjęć, które czekają na folder ze zdjęciami rozmowy. */
export function localPhotoNames(trip: Trip): string[] {
  const all = [trip.cover?.src, ...trip.days.flatMap((d) => d.points.map((p) => p.photo))];
  return [...new Set(all.filter((x): x is string => !!x && x.startsWith('local:')).map((x) => safeDecode(x.slice(6))))];
}

/** Podmienia „local:nazwa” na zdjęcia z wybranego folderu; brakujące usuwa. */
export async function attachLocalPhotos(trip: Trip, files: File[], load: (f: File) => Promise<string>): Promise<{ trip: Trip; found: number }> {
  const byName = new Map(files.map((f) => [f.name, f]));
  const done = new Map<string, string>();
  for (const name of localPhotoNames(trip)) {
    const f = byName.get(name);
    if (f) { try { done.set(name, await load(f)); } catch { /* uszkodzony plik: pomiń */ } }
  }
  const swap = (x?: string) => (x && x.startsWith('local:') ? done.get(safeDecode(x.slice(6))) : x);
  const next: Trip = structuredClone(trip);
  for (const d of next.days) for (const p of d.points) { const v = swap(p.photo); if (v) p.photo = v; else delete p.photo; }
  const c = swap(next.cover?.src);
  next.cover = c ? { theme: 'mountains', src: c } : { theme: 'mountains' };
  return { trip: next, found: done.size };
}

export function htmlToPlanText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const tables = doc.querySelectorAll('table');
  const h1 = doc.querySelector('main h1') || doc.querySelector('h1');
  let root: Element = doc.querySelector('main') || doc.body;
  if (h1) {
    root = h1.parentElement || root;
    const last = tables[tables.length - 1];
    while (root.parentElement && root !== doc.body && last && !root.contains(last)) root = root.parentElement;
  }
  let out = '';
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      out += (n.textContent || '').replace(/\s+/g, ' ');
      return;
    }
    if (n.nodeType !== 1) return;
    const el = n as HTMLElement;
    if (SKIP.has(el.tagName) || el.getAttribute('aria-hidden') === 'true' || el.getAttribute('role') === 'dialog') return;
    if (el.tagName === 'IMG') {
      const url = imgUrl(el);
      if (url) out += `\n![${(el.getAttribute('alt') || '').replace(/[[\]\n]/g, ' ')}](${url.replace(/\)/g, '%29').replace(/\s/g, '%20')})\n`;
      return;
    }
    if (el.tagName === 'A') {
      const href = el.getAttribute('href') || '';
      const label = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (/^https?:/.test(href) && !isChatUrl(href)) out += ` [${label || 'Link'}](${href}) `;
      else out += label;
      return;
    }
    const block = BLOCK.has(el.tagName);
    if (block) out += '\n';
    el.childNodes.forEach(walk);
    if (block) out += '\n';
  };
  if (h1 && root.contains(h1)) {
    // zacznij od tytułu planu (pomija pasek boczny i historię czatów)
    let started = false;
    const walker = (n: Node) => {
      if (n === h1) started = true;
      if (started) return walk(n);
      if (n.nodeType === 1 && (n as Element).contains(h1)) n.childNodes.forEach(walker);
    };
    walker(root);
  } else walk(root);
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
}
