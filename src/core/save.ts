import type { ItemsSnapshot } from './items';
import type { Rgb } from './surfaceMask';
import { Channel, MASK_BYTES, MASK_SIZE, NO_PAPER } from './surfaceMask';
import { FINISH_AT, type Surface } from './room';

export const SCHEMA_VERSION = 5;
const N = MASK_SIZE * MASK_SIZE;

export const TIMES = ['day', 'dusk', 'night'] as const;
export type TimeOfDay = (typeof TIMES)[number];

export interface SurfaceSave {
  /** Interleaved dirt, paint and damage, 3 bytes per texel. */
  mask: Uint8Array;
  /** sRGB and wallpaper pattern, 4 bytes per texel. */
  base: Uint8Array;
  paint: Rgb | null;
  repairDone: boolean;
  cleanDone: boolean;
  paintDone: boolean;
  /** From before version 5: earlier colours on the wall are not marked as painted yet. */
  unmarked?: true;
}

export interface MetaSave {
  schemaVersion: number;
  levelId: string;
  savedAt: number;
  items: ItemsSnapshot;
  delivered: boolean;
  /** 0..1 and a small picture, for the room menu. */
  progress: number;
  thumb: string | null;
  /** Light the player left the room in; day when absent. */
  time?: TimeOfDay;
  /** Begun before walls could be damaged: they never will be, stored or not. */
  sound?: boolean;
  /** Ids of the owner's wishes that came true; each is worth one heart. */
  wishes: string[];
  /** Steps the game did for the player, who is not praised for those. */
  helped?: string[];
  /** Steps the player took back from the game, to do them by hand. */
  own?: string[];
}

export interface SaveData {
  meta: MetaSave;
  surfaces: Record<string, SurfaceSave>;
}

export class SaveError extends Error {
  constructor(readonly reason: 'newer' | 'damaged') {
    super(`Save is ${reason}`);
  }
}

/** migrations[n] turns a version n save into version n + 1. Add one whenever SCHEMA_VERSION goes up. */
const migrations: Record<number, (old: SaveData) => SaveData> = {
  // 1 → 2: shelves got several boards (only the top one existed), items can be stored, the menu shows progress.
  1: (old) => ({
    ...old,
    // The floor's colour layer now holds pattern numbers; every old room had pattern 0.
    surfaces: Object.fromEntries(
      Object.entries(old.surfaces).map(([id, s]) => [id, id === 'floor' ? { ...s, base: new Uint8Array(s.base.length) } : s]),
    ),
    meta: {
      ...old.meta,
      schemaVersion: 2,
      progress: old.meta.delivered ? 0.7 : 0.1,
      thumb: null,
      items: {
        ...old.meta.items,
        stored: [],
        placed: old.meta.items.placed.map((p) => ({ ...p, level: p.on === 'b:0' ? 4 : 0 })),
      },
    },
  }),
  // 2 → 3: early version 2 saves could keep a version 1 floor, whose white (255) is not a pattern number.
  2: (old) => {
    const floor = old.surfaces.floor;
    if (!floor) return { ...old, meta: { ...old.meta, schemaVersion: 3 } };
    const base = floor.base.slice();
    for (let i = 0; i < base.length; i += 3) if (base[i] === 255) base.fill(0, i, i + 3);
    return { surfaces: { ...old.surfaces, floor: { ...floor, base } }, meta: { ...old.meta, schemaVersion: 3 } };
  },
  // 3 → 4: walls can be damaged and papered. Rooms already under way have neither.
  3: (old) => ({
    surfaces: Object.fromEntries(
      Object.entries(old.surfaces).map(([id, s]) => {
        if (s.mask.length !== N * 2 || s.base.length !== N * 3) throw new Error('size');
        const mask = new Uint8Array(N * MASK_BYTES);
        const base = new Uint8Array(N * 4).fill(NO_PAPER);
        for (let k = 0; k < N; k++) {
          mask.set(s.mask.subarray(k * 2, k * 2 + 2), k * MASK_BYTES);
          base.set(s.base.subarray(k * 3, k * 3 + 3), k * 4);
        }
        return [id, { ...s, mask, base, repairDone: true }];
      }),
    ),
    meta: { ...old.meta, schemaVersion: 4, wishes: [], sound: true },
  }),
  // 4 → 5: every colour on a wall counts as painted. Telling them apart needs the wall itself: see restoreSurface.
  4: (old) => ({
    surfaces: Object.fromEntries(Object.entries(old.surfaces).map(([id, s]) => [id, { ...s, unmarked: true as const }])),
    meta: { ...old.meta, schemaVersion: 5 },
  }),
};

/** Upgrades and checks a save from disk or from a file the player picked. Throws SaveError. */
export function readSave(raw: unknown): SaveData {
  let data = raw as SaveData;
  const version = data?.meta?.schemaVersion;
  if (!Number.isInteger(version) || version < 1) throw new SaveError('damaged');
  if (version > SCHEMA_VERSION) throw new SaveError('newer');
  try {
    for (let v = version; v < SCHEMA_VERSION; v++) data = migrations[v]!(data);
  } catch {
    throw new SaveError('damaged');
  }

  const { meta, surfaces } = data;
  const itemsOk =
    typeof meta.levelId === 'string' && typeof meta.delivered === 'boolean' &&
    Array.isArray(meta.items?.trash) && Array.isArray(meta.items?.placed) && Array.isArray(meta.items?.stored) && Array.isArray(meta.wishes) &&
    meta.items.placed.every((p) => p !== null && typeof p === 'object');
  if (!itemsOk || typeof surfaces !== 'object' || surfaces === null) throw new SaveError('damaged');
  for (const s of Object.values(surfaces)) {
    const paintOk = s?.paint === null || (Array.isArray(s?.paint) && s.paint.length === 3 && s.paint.every(Number.isFinite));
    if (!(s?.mask instanceof Uint8Array) || s.mask.length !== N * MASK_BYTES || !(s.base instanceof Uint8Array) || s.base.length !== N * 4 || !paintOk)
      throw new SaveError('damaged');
  }
  return data;
}

export function captureSurface(s: Surface): SurfaceSave {
  return { ...s.mask.capture(), paint: s.paint, repairDone: s.repairDone, cleanDone: s.cleanDone, paintDone: s.paintDone };
}

/**
 * For a wall that got a door after it was saved: what was left to do may have been just there,
 * and then there is nothing left to touch.
 */
export function catchUp(s: Surface): void {
  if (!s.opening) return;
  if (!s.repairDone && s.mask.repairProgress() >= FINISH_AT) s.repairDone = s.mask.settle(Channel.Damage, 255);
  if (s.repairDone && !s.cleanDone && s.mask.cleanProgress() >= FINISH_AT) s.cleanDone = s.mask.settle(Channel.Dirt, 255);
  if (s.cleanDone && !s.paintDone && s.paint && s.mask.paintProgress() >= FINISH_AT && !s.mask.missingStrips().length) {
    s.paintDone = true;
    s.mask.closeGaps();
  }
}

export function restoreSurface(s: Surface, from: SurfaceSave): void {
  s.paint = from.paint;
  s.repairDone = from.repairDone;
  s.cleanDone = from.cleanDone;
  s.paintDone = from.paintDone;
  s.mask.restore(from.mask, from.base);
  if (from.unmarked && s.kind === 'wall') {
    // Done without paper meant one colour, perhaps saved while it was still filling itself in.
    if (s.paintDone && s.mask.paperShare() === 0) s.mask.settle(Channel.Paint, 255);
    s.mask.recognisePaint();
    if (!s.paintDone && s.paint && s.repairDone && s.cleanDone && s.mask.paintProgress() >= FINISH_AT && !s.mask.missingStrips().length) s.paintDone = true;
    if (s.paintDone) s.mask.closeGaps();
  }
  // Captured mid auto-finish: complete it.
  if (s.repairDone) s.mask.settle(Channel.Damage, 255);
  if (s.cleanDone) s.mask.settle(Channel.Dirt, 255);
}
