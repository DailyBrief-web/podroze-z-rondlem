import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ReactNode } from 'react';
import type { Trip, TripsFile } from '../types';
import bundled from '../../public/trips.json';

/**
 * Skąd biorą się podróże:
 * 1. trips.json z serwera (to, co jest w repozytorium na GitHubie — widzą to wszyscy z linkiem),
 * 2. zmiany zapisane w tej przeglądarce (localStorage) — nadpisują wersję z serwera.
 * „Pobierz trips.json” scala jedno z drugim, żeby wgrać to do repozytorium.
 */
const KEY = 'rondel.local.v1';

interface Local {
  overrides: Record<string, Trip>;
  deleted: string[];
}

const readLocal = (): Local => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw);
      return { overrides: v.overrides || {}, deleted: v.deleted || [] };
    }
  } catch { /* prywatne okno albo zablokowane dane */ }
  return { overrides: {}, deleted: [] };
};

interface Store {
  ready: boolean;
  trips: Trip[];
  remoteIds: Set<string>;
  localIds: Set<string>;
  get: (id: string) => Trip | undefined;
  save: (trip: Trip) => string | null;
  update: (id: string, fn: (t: Trip) => Trip) => string | null;
  remove: (id: string) => void;
  revert: (id: string) => void;
  importTrips: (trips: Trip[]) => number;
  exportFile: () => TripsFile;
  hasLocalChanges: boolean;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [remote, setRemote] = useState<Trip[]>((bundled as TripsFile).trips);
  const [local, setLocal] = useState<Local>(readLocal);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Zawsze świeża wersja z repozytorium (bez cache), żeby edycja trips.json na GitHubie była od razu widoczna.
    fetch(`./trips.json?v=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((f: TripsFile) => Array.isArray(f.trips) && setRemote(f.trips))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const persist = useCallback((next: Local): string | null => {
    setLocal(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      return null;
    } catch (e) {
      return (e as Error)?.name === 'QuotaExceededError'
        ? 'Brak miejsca w pamięci przeglądarki — usuń część zdjęć z galerii albo dodawaj je jako link.'
        : 'Nie udało się zapisać w tej przeglądarce (może tryb prywatny?). Zmiany znikną po odświeżeniu.';
    }
  }, []);

  /** Kopia lokalna zapisana przed dodaniem zdjęć na serwer: uzupełnij brakujące zdjęcia i okładkę. */
  function withRemotePhotos(o: Trip, r: Trip): Trip {
    const photos = new Map(r.days.flatMap((d) => d.points).filter((p) => p.photo).map((p) => [p.id, p.photo!]));
    return {
      ...o,
      cover: o.cover?.src ? o.cover : r.cover?.src ? { ...o.cover, ...r.cover } : o.cover,
      days: o.days.map((d) => ({ ...d, points: d.points.map((p) => (p.photo || !photos.has(p.id) ? p : { ...p, photo: photos.get(p.id) })) })),
    };
  }

  const trips = useMemo(() => {
    const ids = new Set<string>();
    const list: Trip[] = [];
    for (const t of remote) {
      if (local.deleted.includes(t.id)) continue;
      const o = local.overrides[t.id];
      list.push(o && (o.rev ?? 0) >= (t.rev ?? 0) ? withRemotePhotos(o, t) : t);
      ids.add(t.id);
    }
    for (const t of Object.values(local.overrides)) if (!ids.has(t.id) && !local.deleted.includes(t.id)) list.push(t);
    return list;
  }, [remote, local]);

  const store = useMemo<Store>(() => {
    const remoteIds = new Set(remote.map((t) => t.id));
    const localIds = new Set(Object.keys(local.overrides));
    const get = (id: string) => trips.find((t) => t.id === id);
    const save = (trip: Trip) =>
      persist({ overrides: { ...local.overrides, [trip.id]: trip }, deleted: local.deleted.filter((d) => d !== trip.id) });
    return {
      ready, trips, remoteIds, localIds, get, save,
      update: (id, fn) => {
        const t = get(id);
        return t ? save(fn(structuredClone(t))) : null;
      },
      remove: (id) => {
        const o = { ...local.overrides };
        delete o[id];
        persist({ overrides: o, deleted: remoteIds.has(id) ? [...local.deleted, id] : local.deleted });
      },
      revert: (id) => {
        const o = { ...local.overrides };
        delete o[id];
        persist({ overrides: o, deleted: local.deleted.filter((d) => d !== id) });
      },
      importTrips: (list) => {
        const o = { ...local.overrides };
        list.forEach((t) => { if (t && t.id && Array.isArray(t.days)) o[t.id] = t; });
        persist({ overrides: o, deleted: local.deleted.filter((d) => !list.some((t) => t.id === d)) });
        return list.length;
      },
      exportFile: () => ({ version: 1, trips }),
      hasLocalChanges: Object.keys(local.overrides).length > 0 || local.deleted.length > 0,
    };
  }, [ready, trips, remote, local, persist]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
};

/* ---------- Prosty router na hashu (działa na GitHub Pages bez konfiguracji) ---------- */
export interface Route {
  parts: string[];
  query: URLSearchParams;
}
const readRoute = (): Route => {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [path, q = ''] = raw.split('?');
  return { parts: path.split('/').filter(Boolean), query: new URLSearchParams(q) };
};
/* Warstwy: start (0) → świat planowanych / zakończonych (1) → wycieczka, dodawanie (2) → edycja (3). */
const SUB = ['', 'kalendarz', 'dodaj'];
const depthOf = (r: Route) => {
  const [a, , c] = r.parts;
  if (!a) return 0;
  if (a === 'planowane' || a === 'zakonczone' || a === 'wszystkie' || a === 'today') return 1;
  if (a === 'trip' && c === 'edit') return 3;
  return 2;
};
type Vt = 'forward' | 'back' | 'next' | 'prev' | null;
const transitionKind = (from: Route, to: Route): Vt => {
  const d1 = depthOf(from), d2 = depthOf(to);
  if (d2 > d1) return 'forward';
  if (d2 < d1) return 'back';
  if (from.parts[0] !== to.parts[0]) return 'next';
  if (from.parts[0] === 'planowane') {
    const i1 = SUB.indexOf(from.parts[1] || ''), i2 = SUB.indexOf(to.parts[1] || '');
    if (i1 !== i2) return i2 > i1 ? 'next' : 'prev';
  }
  return null; // np. zmiana dnia w tej samej wycieczce: bez animacji warstw
};
type StartVt = (cb: () => void) => { finished: Promise<void> };

export function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    let cur = readRoute();
    const on = () => {
      const next = readRoute();
      const kind = transitionKind(cur, next);
      cur = next;
      const start = (document as Document & { startViewTransition?: StartVt }).startViewTransition?.bind(document);
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!kind || !start || calm) return setRoute(next);
      document.documentElement.dataset.vt = kind;
      start(() => flushSync(() => setRoute(next))).finished.finally(() => { delete document.documentElement.dataset.vt; });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
export const go = (to: string, replace = false) => {
  const h = `#${to}`;
  if (replace) history.replaceState(null, '', h);
  else history.pushState(null, '', h);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};
