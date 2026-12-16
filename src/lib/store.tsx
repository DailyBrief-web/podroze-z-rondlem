import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

  const trips = useMemo(() => {
    const ids = new Set<string>();
    const list: Trip[] = [];
    for (const t of remote) {
      if (local.deleted.includes(t.id)) continue;
      list.push(local.overrides[t.id] || t);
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
export function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const on = () => setRoute(readRoute());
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
