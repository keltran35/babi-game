import { openDB, type IDBPDatabase } from 'idb';
import { expand, squeeze } from '../core/rle';
import { MASK_BYTES, MASK_SIZE } from '../core/surfaceMask';
import { SCHEMA_VERSION, readSave, type MetaSave, type SaveData, type SurfaceSave } from '../core/save';

const DB = 'babi';
const DELAY = 400;
const N = MASK_SIZE * MASK_SIZE;

/** Surfaces are run-length coded on disk since schema 4; older records are plain. */
type Stored = SurfaceSave & { packed?: true };
const pack = (s: SurfaceSave): Stored => ({ ...s, mask: squeeze(s.mask, MASK_BYTES), base: squeeze(s.base, 4), packed: true });
const unpack = ({ packed, ...s }: Stored): SurfaceSave => (packed ? { ...s, mask: expand(s.mask, MASK_BYTES, N * MASK_BYTES), base: expand(s.base, 4, N * 4) } : s);

export interface SaveSource {
  meta(): MetaSave;
  surface(id: string): SurfaceSave;
}

export interface RoomSummary {
  progress: number;
  thumb: string | null;
  wishes: string[];
  /** Kinds of pieces standing in the room. */
  placed: string[];
}

/** The menu reads every room at once: a damaged one must not take the others with it. */
const kinds = (placed: unknown) => (Array.isArray(placed) ? placed : []).map((p: { item?: unknown } | null) => p?.item).filter((id) => typeof id === 'string');

/** Autosave for one level. Writes only the surfaces that changed, in one transaction with the rest. */
export class SaveSlot {
  private readonly dirty = new Set<string>();
  private pending = false;
  /** The last write failed, so the newest changes exist only in memory. */
  failing = false;
  private timer = 0;
  private queue: Promise<void> = Promise.resolve();
  private source: SaveSource | null = null;
  onError: (e: unknown) => void = () => {};

  private db: IDBPDatabase | null = null;

  private constructor(private readonly levelId: string) {}

  static async open(levelId: string): Promise<SaveSlot> {
    const slot = new SaveSlot(levelId);
    await slot.connect();
    return slot;
  }

  /** Safari may drop the connection while the app is in the background, so it is reopened on demand. */
  private async connect(): Promise<IDBPDatabase> {
    this.db ??= await openDB(DB, 1, {
      upgrade(d) {
        d.createObjectStore('meta');
        d.createObjectStore('surfaces');
      },
      // Another tab wants a newer database version: step aside.
      blocking: (_c, _b, e) => {
        (e.target as IDBDatabase).close();
        this.db = null;
      },
      terminated: () => (this.db = null),
    });
    return this.db;
  }

  /** Progress of every room, for the menu. Empty when storage is unavailable. */
  static async summaries(): Promise<Map<string, RoomSummary>> {
    const slot = await SaveSlot.open('');
    const metas = (await slot.db!.getAll('meta')) as Partial<MetaSave>[];
    slot.db!.close();
    // Rooms saved by an older version have no numbers yet.
    return new Map(metas.map((m) => [String(m.levelId), { progress: m.progress ?? (m.delivered ? 0.7 : 0.1), thumb: m.thumb ?? null, wishes: m.wishes ?? [], placed: kinds(m.items?.placed) }]));
  }

  /** Returns null when there is no save. Throws SaveError when there is one that cannot be used. */
  async load(): Promise<SaveData | null> {
    const tx = (await this.connect()).transaction(['meta', 'surfaces']);
    const meta = await tx.objectStore('meta').get(this.levelId);
    if (!meta) return null;
    const range = this.range();
    const [keys, values] = await Promise.all([tx.objectStore('surfaces').getAllKeys(range), tx.objectStore('surfaces').getAll(range)]);
    const prefix = this.levelId.length + 1;
    const data = readSave({ meta, surfaces: Object.fromEntries(keys.map((k, i) => [String(k).slice(prefix), unpack(values[i] as Stored)])) });
    // The next save stamps the new version on everything, so upgraded surfaces must go with it.
    if (meta.schemaVersion !== SCHEMA_VERSION) for (const id of Object.keys(data.surfaces)) this.dirty.add(id);
    return data;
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
      .then(() => void (this.failing = false))
      .catch((e: unknown) => {
        // Keep the changes marked so the next save retries them.
        ids.forEach((id) => this.dirty.add(id));
        this.pending = this.failing = true;
        this.onError(e);
      });
    return this.queue;
  }

  /** Replaces the save with an imported one. The game should be reloaded afterwards. */
  async replace(data: SaveData): Promise<void> {
    await this.exclusively(() => this.write(data.meta, Object.entries(data.surfaces), true));
  }

  async erase(): Promise<void> {
    await this.exclusively(() =>
      this.retrying(async (db) => {
        const tx = db.transaction(['meta', 'surfaces'], 'readwrite');
        await Promise.all([tx.objectStore('meta').delete(this.levelId), tx.objectStore('surfaces').delete(this.range()), tx.done]);
      }),
    );
  }

  /** Stops autosave so it cannot undo `work`; resumes if `work` fails and the game goes on. */
  private async exclusively(work: () => Promise<void>): Promise<void> {
    const source = this.source;
    clearTimeout(this.timer);
    this.source = null;
    try {
      await this.queue;
      await work();
    } catch (e) {
      this.source = source;
      if (this.pending) this.mark();
      throw e;
    }
  }

  /** Runs `work`, once more on a fresh connection if the first one turns out to be dead. */
  private async retrying(work: (db: IDBPDatabase) => Promise<void>): Promise<void> {
    try {
      await work(await this.connect());
    } catch (e) {
      if ((e as DOMException).name === 'QuotaExceededError') throw e;
      this.db?.close();
      this.db = null;
      await work(await this.connect());
    }
  }

  private write(meta: MetaSave, surfaces: (readonly [string, SurfaceSave])[], clear: boolean): Promise<void> {
    return this.retrying((db) => this.put(db, meta, surfaces, clear));
  }

  private async put(db: IDBPDatabase, meta: MetaSave, surfaces: (readonly [string, SurfaceSave])[], clear: boolean): Promise<void> {
    const tx = db.transaction(['meta', 'surfaces'], 'readwrite');
    const store = tx.objectStore('surfaces');
    const ops: Promise<unknown>[] = [];
    if (clear) ops.push(store.delete(this.range()));
    ops.push(tx.objectStore('meta').put(meta, this.levelId));
    for (const [id, s] of surfaces) ops.push(store.put(pack(s), `${this.levelId}/${id}`));
    await Promise.all([...ops, tx.done]);
  }

  private range(): IDBKeyRange {
    return IDBKeyRange.bound(`${this.levelId}/`, `${this.levelId}/\uffff`);
  }
}
