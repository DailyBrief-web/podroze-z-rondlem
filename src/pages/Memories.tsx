import { useRef, useState } from 'react';
import { BookOpen, Camera, Check, ImagePlus, Link2, Plus, Trash2, X } from 'lucide-react';
import type { Memories as Mem, Trip } from '../types';
import { useStore } from '../lib/store';
import { compressImage } from '../lib/media';
import { fmtDay, pointsDone, todayISO, uid } from '../lib/utils';
import { PhotoImg } from '../components/Art';
import { Button, Card, Stars, cx, inputCls, useToast } from '../components/ui';

export default function Memories({ trip, readOnly }: { trip: Trip; readOnly: boolean }) {
  const store = useStore();
  const toast = useToast();
  const mem: Mem = trip.memories || { summary: '', journal: [], gallery: [] };
  const [summary, setSummary] = useState(mem.summary || '');
  const [editing, setEditing] = useState(false);
  const [entry, setEntry] = useState({ date: trip.start <= todayISO() && todayISO() <= trip.end ? todayISO() : trip.start, text: '' });
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [url, setUrl] = useState('');
  const file = useRef<HTMLInputElement>(null);

  const editMem = (fn: (m: Mem) => void) => {
    const err = store.update(trip.id, (t) => {
      t.memories ||= { summary: '', journal: [], gallery: [] };
      fn(t.memories);
      return t;
    });
    if (err) toast(err);
  };

  const pd = pointsDone(trip);
  const rated = trip.days.flatMap((d, di) => [
    ...d.points.filter((p) => p.category !== 'transport' && p.category !== 'jedzenie').map((p) => ({ id: p.id, di, kind: 'p' as const, name: p.title, sub: `Dzień ${di + 1} · ${d.city}`, rating: p.rating || 0, done: !!p.done })),
    ...d.restaurants.map((r) => ({ id: r.id, di, kind: 'r' as const, name: r.name, sub: `${r.meal} · Dzień ${di + 1}`, rating: r.rating || 0, done: true })),
  ]);
  const setRating = (it: (typeof rated)[number], v: number) =>
    store.update(trip.id, (t) => {
      const d = t.days[it.di];
      const x = it.kind === 'p' ? d.points.find((q) => q.id === it.id) : d.restaurants.find((q) => q.id === it.id);
      if (x) x.rating = v;
      return t;
    });
  const restaurants = rated.filter((r) => r.kind === 'r').sort((a, b) => b.rating - a.rating);
  const places = rated.filter((r) => r.kind === 'p');

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="space-y-8">
        {/* PODSUMOWANIE */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Podsumowanie po powrocie</h2>
            {!readOnly && !editing && <Button size="sm" variant="quiet" onClick={() => setEditing(true)}>Edytuj</Button>}
          </div>
          {editing ? (
            <div className="space-y-2">
              <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={5} className={inputCls} placeholder="Co było najlepsze? Co zrobić inaczej następnym razem?" />
              <div className="flex gap-2">
                <Button variant="primary" size="sm" onClick={() => { editMem((m) => { m.summary = summary; }); setEditing(false); toast('Zapisano podsumowanie'); }}>Zapisz</Button>
                <Button size="sm" onClick={() => { setSummary(mem.summary || ''); setEditing(false); }}>Anuluj</Button>
              </div>
            </div>
          ) : mem.summary ? (
            <blockquote className="border-l-4 border-copper pl-4 font-display text-xl leading-8 text-ink">{mem.summary}</blockquote>
          ) : (
            <p className="text-ink-soft">Jeszcze bez podsumowania.</p>
          )}
        </section>

        {/* GALERIA */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-2xl font-semibold"><Camera size={22} className="text-copper" aria-hidden /> Galeria</h2>
            {!readOnly && (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => file.current?.click()}><ImagePlus size={15} aria-hidden /> Dodaj zdjęcia</Button>
                <input
                  ref={file} type="file" accept="image/*" multiple hidden
                  onChange={async (e) => {
                    const files = [...(e.target.files || [])];
                    e.target.value = '';
                    if (!files.length) return;
                    try {
                      const srcs = await Promise.all(files.map((f) => compressImage(f)));
                      editMem((m) => { srcs.forEach((src) => m.gallery.push({ id: uid('g'), src })); });
                      toast(`Dodano ${files.length} zdj.`);
                    } catch { toast('Nie udało się dodać zdjęcia'); }
                  }}
                />
              </div>
            )}
          </div>
          {mem.gallery.length ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {mem.gallery.map((g, i) => (
                <figure key={g.id} className="group relative overflow-hidden rounded-xl border border-line bg-paper-2">
                  <button type="button" className="block aspect-[4/3] w-full" onClick={() => setLightbox(i)} aria-label={`Powiększ: ${g.caption || 'zdjęcie'}`}>
                    <PhotoImg src={g.src} alt={g.caption || 'Zdjęcie z podróży'} className="h-full w-full" />
                  </button>
                  {g.caption && <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 bg-ink/75 px-2.5 py-1.5 text-xs font-medium text-white">{g.caption}</figcaption>}
                  {!readOnly && (
                    <button type="button" onClick={() => editMem((m) => { m.gallery = m.gallery.filter((x) => x.id !== g.id); })}
                      className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-surface/90 text-danger opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100" aria-label="Usuń zdjęcie">
                      <Trash2 size={14} />
                    </button>
                  )}
                </figure>
              ))}
            </div>
          ) : <p className="text-ink-soft">Brak zdjęć.</p>}
          {!readOnly && (
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!/^https?:\/\//.test(url)) return toast('Wklej pełny link do zdjęcia (https://…)'); editMem((m) => { m.gallery.push({ id: uid('g'), src: url }); }); setUrl(''); }}>
              <input value={url} onChange={(e) => setUrl(e.target.value)} className={inputCls} placeholder="…albo wklej link do zdjęcia (np. z folderu photos/ w repozytorium)" aria-label="Link do zdjęcia" />
              <Button type="submit" size="md"><Link2 size={15} aria-hidden /> Dodaj</Button>
            </form>
          )}
          {!readOnly && <p className="mt-2 text-xs text-ink-soft">Zdjęcia z dysku są zmniejszane i zapisywane w tej przeglądarce (mieści się ok. 20–30). Żeby widzieli je inni, wgraj je do repozytorium i dodaj linkiem.</p>}
        </section>

        {/* DZIENNIK */}
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-2xl font-semibold"><BookOpen size={22} className="text-copper" aria-hidden /> Dziennik wspomnień</h2>
          <div className="space-y-3">
            {[...mem.journal].sort((a, b) => a.date.localeCompare(b.date)).map((j) => (
              <Card key={j.id} className="group p-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-[0.1em] text-copper-deep">{fmtDay(j.date)}</div>
                  {!readOnly && <button onClick={() => editMem((m) => { m.journal = m.journal.filter((x) => x.id !== j.id); })} className="text-ink-soft opacity-0 hover:text-danger group-hover:opacity-100 focus:opacity-100" aria-label="Usuń wpis"><X size={16} /></button>}
                </div>
                <p className="mt-1">{j.text}</p>
              </Card>
            ))}
            {!mem.journal.length && <p className="text-ink-soft">Brak wpisów.</p>}
          </div>
          {!readOnly && (
            <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); if (!entry.text.trim()) return; editMem((m) => { m.journal.push({ id: uid('j'), date: entry.date, text: entry.text.trim() }); }); setEntry({ ...entry, text: '' }); toast('Dodano wpis'); }}>
              <div className="flex gap-2">
                <input type="date" value={entry.date} onChange={(e) => setEntry({ ...entry, date: e.target.value })} className={cx(inputCls, 'w-auto')} aria-label="Data wpisu" />
                <Button type="submit" variant="primary"><Plus size={15} aria-hidden /> Dodaj wpis</Button>
              </div>
              <textarea value={entry.text} onChange={(e) => setEntry({ ...entry, text: e.target.value })} rows={3} className={inputCls} placeholder="Co dziś się wydarzyło?" aria-label="Treść wpisu" />
            </form>
          )}
        </section>
      </div>

      <aside className="space-y-6">
        <Card className="p-5">
          <div className="text-sm font-semibold text-ink-soft">Zrealizowany plan</div>
          <div className="mt-1 flex items-end gap-2">
            <span className="font-display text-4xl font-semibold text-sage tnum">{pd.done}</span>
            <span className="pb-1 text-ink-soft tnum">/ {pd.total} punktów</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper-2">
            <div className="h-full rounded-full bg-sage transition-[width]" style={{ width: `${pd.total ? (pd.done / pd.total) * 100 : 0}%` }} />
          </div>
          <p className="mt-2 text-xs text-ink-soft">Punkty odhaczasz kółkiem przy każdej pozycji w planie dnia.</p>
        </Card>

        <Card className="p-5">
          <h3 className="mb-3 text-xl font-semibold">Oceny restauracji</h3>
          {restaurants.length ? (
            <ul className="space-y-3">
              {restaurants.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0"><span className="block truncate font-semibold">{r.name}</span><span className="text-xs text-ink-soft">{r.sub}</span></span>
                  <Stars value={r.rating} onChange={readOnly ? undefined : (v) => setRating(r, v)} />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-soft">Brak restauracji w tej podróży.</p>}
        </Card>

        <Card className="p-5">
          <h3 className="mb-3 text-xl font-semibold">Odwiedzone miejsca</h3>
          <ul className="space-y-2.5">
            {places.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <span className={cx('grid h-5 w-5 shrink-0 place-items-center rounded-full', r.done ? 'bg-sage text-white' : 'border border-line')}>{r.done && <Check size={12} strokeWidth={3} />}</span>
                  <span className="min-w-0"><span className={cx('block truncate text-sm font-semibold', !r.done && 'text-ink-soft')}>{r.name}</span><span className="text-xs text-ink-soft">{r.sub}</span></span>
                </span>
                <Stars value={r.rating} size={14} onChange={readOnly ? undefined : (v) => setRating(r, v)} />
              </li>
            ))}
          </ul>
        </Card>
      </aside>

      {lightbox !== null && mem.gallery[lightbox] && (
        <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-ink/90 p-4" onClick={() => setLightbox(null)} role="dialog" aria-modal="true">
          <button className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white" aria-label="Zamknij"><X size={20} /></button>
          <figure className="max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <PhotoImg src={mem.gallery[lightbox].src} alt={mem.gallery[lightbox].caption || ''} className="max-h-[80vh] w-full rounded-xl" />
            {mem.gallery[lightbox].caption && <figcaption className="mt-2 text-center text-white">{mem.gallery[lightbox].caption}</figcaption>}
          </figure>
        </div>
      )}
    </div>
  );
}
