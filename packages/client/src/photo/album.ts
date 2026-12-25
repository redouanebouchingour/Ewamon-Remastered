/**
 * A small copy of the pictures the player kept, in this browser only (IndexedDB), so the memory book can show one beside its line. Nothing leaves the
 * machine; on another computer the line stands there without its picture. Every failure is silent: the picture itself is a file the player has.
 */
const DB = 'ewa-album';
const STORE = 'pictures';
/** The long side of the small copy (px), and how many are kept: the oldest go first. */
const LONG = 720;
const MOST = 120;

interface Kept { readonly key: string; readonly at: number; readonly blob: Blob }

export const albumKey = (creatureId: string, of: string): string => `${creatureId}:${of}`;

function open(): Promise<IDBDatabase> {
  return new Promise((done, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'key' }).createIndex('at', 'at');
    r.onsuccess = () => done(r.result);
    r.onerror = () => fail(r.error ?? new Error('no album'));
  });
}

const ended = (t: IDBTransaction): Promise<void> => new Promise((done, fail) => { t.oncomplete = () => done(); t.onerror = t.onabort = () => fail(t.error ?? new Error('album')); });

async function small(blob: Blob): Promise<Blob | null> {
  const img = await createImageBitmap(blob);
  const k = Math.min(1, LONG / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return new Promise((done) => c.toBlob(done, 'image/jpeg', 0.86));
}

/** Keeps the picture beside each of `keys`; one that is there already stays (the page is about the first). */
export async function keepInAlbum(blob: Blob, keys: readonly string[], at: number): Promise<void> {
  if (typeof indexedDB === 'undefined' || keys.length === 0) return;
  try {
    const s = await small(blob);
    if (s === null) return;
    const db = await open();
    const t = db.transaction(STORE, 'readwrite');
    const st = t.objectStore(STORE);
    for (const key of keys) { const g = st.getKey(key); g.onsuccess = () => { if (g.result === undefined) st.put({ key, at, blob: s } satisfies Kept); }; }
    const n = st.count();
    n.onsuccess = () => {
      let over = n.result - MOST;
      if (over <= 0) return;
      const cur = st.index('at').openCursor();
      cur.onsuccess = () => { if (cur.result !== null && over-- > 0) { cur.result.delete(); cur.result.continue(); } };
    };
    await ended(t);
    db.close();
  } catch (_e) {
    // no room, a private window: the file is saved all the same
  }
}

/** The small copies there are of `keys`. */
export async function fromAlbum(keys: readonly string[]): Promise<ReadonlyMap<string, Blob>> {
  const out = new Map<string, Blob>();
  if (typeof indexedDB === 'undefined' || keys.length === 0) return out;
  try {
    const db = await open();
    const t = db.transaction(STORE, 'readonly');
    for (const key of keys) { const g = t.objectStore(STORE).get(key); g.onsuccess = () => { const k = g.result as Kept | undefined; if (k !== undefined) out.set(key, k.blob); }; }
    await ended(t);
    db.close();
  } catch (_e) {
    return out;
  }
  return out;
}
