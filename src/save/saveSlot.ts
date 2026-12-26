import { openDB, type IDBPDatabase } from 'idb';
import { readSave, type MetaSave, type SaveData, type SurfaceSave } from '../core/save';

const DB = 'babi';
const DELAY = 400;

export interface SaveSource {
  meta(): MetaSave;
  surface(id: string): SurfaceSave;
}

/** Autosave for one level. Writes only the surfaces that changed, in one transaction with the rest. */
export class SaveSlot {
  private readonly dirty = new Set<string>();
  private pending = false;
  private timer = 0;
  private queue: Promise<void> = Promise.resolve();
  private source: SaveSource | null = null;
  onError: (e: unknown) => void = () => {};

  private constructor(private readonly db: IDBPDatabase, private readonly levelId: string) {}

  static async open(levelId: string): Promise<SaveSlot> {
    const db = await openDB(DB, 1, {
      upgrade(d) {
        d.createObjectStore('meta');
        d.createObjectStore('surfaces');
      },
      // Another tab wants a newer database version: step aside.
      blocking: (_c, _b, e) => (e.target as IDBDatabase).close(),
    });
    return new SaveSlot(db, levelId);
  }

  /** Returns null when there is no save. Throws SaveError when there is one that cannot be used. */
  async load(): Promise<SaveData | null> {
    const tx = this.db.transaction(['meta', 'surfaces']);
    const meta = await tx.objectStore('meta').get(this.levelId);
    if (!meta) return null;
    const range = this.range();
    const [keys, values] = await Promise.all([tx.objectStore('surfaces').getAllKeys(range), tx.objectStore('surfaces').getAll(range)]);
    const prefix = this.levelId.length + 1;
    return readSave({ meta, surfaces: Object.fromEntries(keys.map((k, i) => [String(k).slice(prefix), values[i]])) });
  }

  /** Starts autosaving from `source`. Until then nothing is ever written. */
  attach(source: SaveSource): void {
    this.source = source;
    const flush = () => void this.flush();
    document.addEventListener('visibilitychange', () => document.hidden && flush());
    window.addEventListener('pagehide', flush);
  }

  mark(surfaceId?: string): void {
    if (!this.source) return;
    if (surfaceId) this.dirty.add(surfaceId);
    this.pending = true;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), DELAY);
  }

  flush(): Promise<void> {
    clearTimeout(this.timer);
    const src = this.source;
    if (!this.pending || !src) return this.queue;
    this.pending = false;
    const ids = [...this.dirty];
    this.dirty.clear();
    const meta = src.meta();
    const surfaces = ids.map((id) => [id, src.surface(id)] as const);
    this.queue = this.queue
      .then(() => this.write(meta, surfaces, false))
      .catch((e: unknown) => {
        // Keep the changes marked so the next save retries them.
        ids.forEach((id) => this.dirty.add(id));
        this.pending = true;
        this.onError(e);
      });
    return this.queue;
  }

  /** Replaces the save with an imported one. The game should be reloaded afterwards. */
  async replace(data: SaveData): Promise<void> {
    this.detach();
    await this.queue;
    await this.write(data.meta, Object.entries(data.surfaces), true);
  }

  async erase(): Promise<void> {
    this.detach();
    await this.queue;
    const tx = this.db.transaction(['meta', 'surfaces'], 'readwrite');
    await Promise.all([tx.objectStore('meta').delete(this.levelId), tx.objectStore('surfaces').delete(this.range()), tx.done]);
  }

  private detach(): void {
    clearTimeout(this.timer);
    this.source = null;
  }

  private async write(meta: MetaSave, surfaces: (readonly [string, SurfaceSave])[], clear: boolean): Promise<void> {
    const tx = this.db.transaction(['meta', 'surfaces'], 'readwrite');
    const store = tx.objectStore('surfaces');
    const ops: Promise<unknown>[] = [];
    if (clear) ops.push(store.delete(this.range()));
    ops.push(tx.objectStore('meta').put(meta, this.levelId));
    for (const [id, s] of surfaces) ops.push(store.put(s, `${this.levelId}/${id}`));
    await Promise.all([...ops, tx.done]);
  }

  private range(): IDBKeyRange {
    return IDBKeyRange.bound(`${this.levelId}/`, `${this.levelId}/\uffff`);
  }
}
