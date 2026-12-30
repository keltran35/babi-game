import { openingOf, type Opening } from './openings';
import { SurfaceMask, type Damage, type Rgb } from './surfaceMask';

export type Vec3 = readonly [number, number, number];
export type SurfaceKind = 'wall' | 'floor' | 'glass';

/** A wish tied to certain things. Names are item ids or tags. */
export interface SetWish {
  id: string;
  text: string;
  /** All on the same piece of furniture, this many of each. */
  together?: Record<string, number>;
  /** The furniture `together` has to stand on; any if left out. */
  on?: string;
  /** `count` of `item` within `within` metres of one `center`. */
  around?: { center: string; item: string; count: number; within: number };
  /** Hung with its middle at least this high. */
  high?: { item: string; y: number };
}

export interface LevelDef {
  id: string;
  name: string;
  style: string;
  blurb: string;
  seed: number;
  room: { width: number; depth: number; height: number };
  wallColor: string;
  wall: 'plaster' | 'brick';
  skirting: string;
  frame: string;
  slab: string;
  pipes?: boolean;
  /** Mouldings under the ceiling, in the frame colour. */
  cornice?: boolean;
  /** Timber posts and a top beam. */
  beams?: boolean;
  /** Open shutters beside every window. */
  shutters?: boolean;
  /** Striped canvas over every window: its two colours. */
  awning?: [string, string];
  /** What this place in particular needs, ahead of the usual wishes. */
  sets?: SetWish[];
  /** Said when everything is done, instead of the usual line. */
  done?: string;
  /** Walls that need repair before washing. */
  damage?: Partial<Record<string, Damage>>;
  /** Clean and whole from the start, with nothing to do but decorate. */
  free?: boolean;
  /** Where the door is, if someone chose it. */
  door?: { wall: string; x: number };
  windows: { wall: string; x: number; y: number; w: number; h: number; cols: number; rows: number }[];
  /** Floor pattern the room starts with, and the ones on offer (indices into render/floors). */
  floor: number;
  floors: number[];
  /** Wallpapers on offer (indices into render/papers). */
  papers: number[];
  /** New floors are part of the job here; otherwise they are optional. */
  mustLayFloor: boolean;
  /** Suggested wall colours. */
  paints: string[];
  look: { background: string; sun: string; sunPower: number; ground: string };
  /** Pieces of litter, scattered from the seed. */
  trash: number;
  bag: { x: number; y: number };
  boxes: { id: string; label: string; x: number; y: number; items: string[] }[];
}

/** Share of a surface after which the game finishes the rest by itself. */
export const FINISH_AT = 0.95;

/** A flat rectangle in the world: `origin` is its u=0,v=0 corner and u × v = normal. */
export interface Surface {
  id: string;
  kind: SurfaceKind;
  /** The wall that carries this surface; hidden together with it. */
  parent: string;
  origin: Vec3;
  u: Vec3;
  v: Vec3;
  normal: Vec3;
  width: number;
  height: number;
  mask: SurfaceMask;
  /** Colour of the fresh paint layer. */
  paint: Rgb | null;
  damage: Damage | null;
  /** The door in this wall. */
  opening: Opening | null;
  repairDone: boolean;
  cleanDone: boolean;
  /** Walls: painted or papered. Floor: newly laid. */
  paintDone: boolean;
}

export interface SurfaceHit {
  surface: Surface;
  x: number;
  y: number;
  distance: number;
}

export const GLASS_OFFSET = 0.05;

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function buildSurfaces(level: LevelDef): Surface[] {
  const { width: W, depth: D, height: H } = level.room;
  const up: Vec3 = [0, 1, 0];
  const make = (
    id: string, kind: SurfaceKind, parent: string, origin: Vec3, u: Vec3, v: Vec3, normal: Vec3,
    width: number, height: number, color: Rgb,
  ): Surface => ({
    id, kind, parent, origin, u, v, normal, width, height,
    mask: new SurfaceMask(width, height, color),
    paint: null, damage: null, opening: null, repairDone: true, cleanDone: false, paintDone: false,
  });
  const wall = hexToRgb(level.wallColor);
  const white: Rgb = [255, 255, 255];
  const surfaces = [
    make('floor', 'floor', 'floor', [-W / 2, 0, D / 2], [1, 0, 0], [0, 0, -1], up, W, D, [level.floor, 0, 0]),
    make('north', 'wall', 'north', [-W / 2, 0, -D / 2], [1, 0, 0], up, [0, 0, 1], W, H, wall),
    make('south', 'wall', 'south', [W / 2, 0, D / 2], [-1, 0, 0], up, [0, 0, -1], W, H, wall),
    make('west', 'wall', 'west', [-W / 2, 0, D / 2], [0, 0, -1], up, [1, 0, 0], D, H, wall),
    make('east', 'wall', 'east', [W / 2, 0, -D / 2], [0, 0, 1], up, [-1, 0, 0], D, H, wall),
  ];
  level.windows.forEach((w, i) => {
    const host = surfaces.find((s) => s.id === w.wall && s.kind === 'wall');
    if (!host) throw new Error(`Level ${level.id}: window ${i} is on unknown wall "${w.wall}"`);
    if (w.x < 0 || w.y < 0 || w.x + w.w > host.width || w.y + w.h > host.height)
      throw new Error(`Level ${level.id}: window ${i} does not fit on wall "${w.wall}"`);
    host.mask.exclude(w.x, w.y, w.w, w.h);
    const at = (k: 0 | 1 | 2) =>
      host.origin[k] + host.u[k] * w.x + host.v[k] * w.y + host.normal[k] * GLASS_OFFSET;
    surfaces.push(
      make(`glass${i}`, 'glass', host.id, [at(0), at(1), at(2)], host.u, host.v, host.normal, w.w, w.h, white),
    );
  });
  const opening = openingOf(level);
  const host = opening && surfaces.find((s) => s.id === opening.wall);
  if (host) {
    host.opening = opening;
    host.mask.exclude(opening.x, 0, opening.w, opening.h);
  }
  if (level.free) {
    for (const s of surfaces) s.cleanDone = true;
    return surfaces;
  }
  surfaces.forEach((s, i) => s.mask.fillDirt(level.seed + i * 101, s.kind === 'glass' ? 0.8 : 0.95));
  surfaces.forEach((s, i) => {
    const damage = s.kind === 'wall' ? level.damage?.[s.id] : undefined;
    if (!damage) return;
    s.damage = damage;
    s.repairDone = false;
    s.mask.breakUp(damage, level.seed + 13 + i * 37);
    s.repairDone = s.mask.repairProgress() === 1; // every crack was where the door is
  });
  return surfaces;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Where a ray meets the surface's plane, unbounded, so a locked stroke can slide off the edge. */
export function hitPlane(s: Surface, from: Vec3, dir: Vec3): SurfaceHit | null {
  const facing = dot(dir, s.normal);
  if (facing > -1e-4) return null; // seen from behind, or edge-on
  const rel: Vec3 = [s.origin[0] - from[0], s.origin[1] - from[1], s.origin[2] - from[2]];
  const distance = dot(rel, s.normal) / facing;
  if (distance <= 0) return null;
  const p: Vec3 = [dir[0] * distance - rel[0], dir[1] * distance - rel[1], dir[2] * distance - rel[2]];
  return { surface: s, x: dot(p, s.u), y: dot(p, s.v), distance };
}

/** Nothing there: one looks straight through. */
const inDoorway = ({ opening: o }: Surface, x: number, y: number) => o !== null && o.through && x > o.x && x < o.x + o.w && y < o.h;

/** Nearest front-facing surface under the ray. Walls hidden from the camera face away, so they never match. */
export function pickSurface(surfaces: readonly Surface[], from: Vec3, dir: Vec3): SurfaceHit | null {
  let best: SurfaceHit | null = null;
  for (const s of surfaces) {
    const hit = hitPlane(s, from, dir);
    if (!hit || hit.x < 0 || hit.y < 0 || hit.x > s.width || hit.y > s.height || inDoorway(s, hit.x, hit.y)) continue;
    if (!best || hit.distance < best.distance) best = hit;
  }
  return best;
}
