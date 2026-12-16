import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type { Trip } from '../types';

/** Zmniejsza zdjęcie do max 1280 px (JPEG), żeby zmieściło się w pamięci przeglądarki. */
export function compressImage(file: File, max = 1280, quality = 0.74): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Nie udało się wczytać zdjęcia'));
    };
    img.src = url;
  });
}

/** Link do podróży bez GitHuba: cała podróż (bez zdjęć z galerii) zakodowana w adresie. */
export function shareUrl(trip: Trip) {
  const lite: Trip = structuredClone(trip);
  if (lite.memories) lite.memories.gallery = lite.memories.gallery.filter((g) => !g.src.startsWith('data:'));
  if (lite.cover?.src?.startsWith('data:')) lite.cover = { theme: 'mountains' };
  const base = `${location.origin}${location.pathname}`;
  return `${base}#/share/${compressToEncodedURIComponent(JSON.stringify(lite))}`;
}
export function readShared(data: string): Trip | null {
  try {
    const t = JSON.parse(decompressFromEncodedURIComponent(data) || 'null');
    return t && Array.isArray(t.days) ? t : null;
  } catch {
    return null;
  }
}

/** Wyszukiwanie GPS po nazwie (OpenStreetMap Nominatim, lekkie użycie). */
export async function geocode(q: string): Promise<{ lat: number; lng: number; name: string } | null> {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=pl&q=${encodeURIComponent(q)}`);
  if (!r.ok) return null;
  const j = await r.json();
  return j[0] ? { lat: Number(Number(j[0].lat).toFixed(5)), lng: Number(Number(j[0].lon).toFixed(5)), name: j[0].display_name } : null;
}
