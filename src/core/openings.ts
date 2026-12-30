import type { LevelDef } from './room';

/** A way in and out of the room, in the wall's own metres. It always stands on the floor. */
export interface Opening {
  wall: string;
  x: number;
  w: number;
  h: number;
  /** Shop fronts and yard doors stand open: one sees, points and carries things through. */
  through: boolean;
}

/** What lies outside an open front. */
export type Outside = 'street' | 'yard';

/** Thickness of the walls. */
export const WALL = 0.14;
/** From the inside of the front wall to where things can stand outside. */
const SILL = 0.2;
const REACH: Record<Outside, number> = { street: 2.05, yard: 2.1 };
/** Beyond the pavement: the kerb and a strip of road. */
export const ROAD = 0.65;
const DOOR = { w: 0.9, h: 2.1 };
/** Free wall a door needs on either side, frame included. */
const DOOR_ROOM = 0.14;

const FRONTS: Record<string, Outside> = { taphoa: 'street', pho: 'street', cafecoc: 'street', banhmi: 'street', hottoc: 'street', tet: 'yard' };

export const outsideOf = (level: LevelDef): Outside | null => FRONTS[level.style] ?? null;

const lengthOf = (level: LevelDef, wall: string) => (wall === 'north' || wall === 'south' ? level.room.width : level.room.depth);

/**
 * Where the door is. Worked out from the room instead of stored in it: rooms players have started
 * must stay exactly as they were described.
 */
export function openingOf(level: LevelDef): Opening | null {
  if (level.door) return { ...level.door, ...DOOR, through: false };
  const front = outsideOf(level);
  if (front) {
    // On the side nearest the player if it has no window, so the street lies in the foreground.
    const wall = ['south', 'east', 'west', 'north'].find((id) => !level.windows.some((w) => w.wall === id));
    if (!wall) return null;
    const long = lengthOf(level, wall);
    const w = front === 'yard' ? 1.9 : Math.min(4.4, long - 1.2);
    return { wall, x: (long - w) / 2, w, h: Math.min(2.4, level.room.height - 0.5), through: true };
  }
  const beside = level.shutters ? 0.45 : 0.14;
  for (const wall of ['west', 'north', 'east', 'south']) {
    const long = lengthOf(level, wall);
    const taken = level.windows.filter((w) => w.wall === wall).map((w) => [w.x - beside, w.x + w.w + beside] as const).sort((a, b) => a[0] - b[0]);
    let from = 0;
    for (const [a, b] of [...taken, [long, long] as const]) {
      const spare = a - from - DOOR.w - DOOR_ROOM * 2;
      if (spare >= 0) return { wall, x: from + DOOR_ROOM + spare * 0.4, ...DOOR, through: false };
      from = Math.max(from, b);
    }
  }
  return null;
}

export interface Area {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** A strip along the outside of a wall, in floor coordinates. */
function strip(level: LevelDef, wall: string, from: number, to: number): Area {
  const { width: W, depth: D } = level.room;
  if (wall === 'south') return { x0: 0, x1: W, y0: -to, y1: -from };
  if (wall === 'north') return { x0: 0, x1: W, y0: D + from, y1: D + to };
  if (wall === 'west') return { x0: -to, x1: -from, y0: 0, y1: D };
  return { x0: W + from, x1: W + to, y0: 0, y1: D };
}

/** Where things can stand outside, in floor coordinates; null for rooms with an ordinary door. */
export function yardOf(level: LevelDef): Area | null {
  const front = outsideOf(level);
  const door = front && openingOf(level);
  return door ? strip(level, door.wall, SILL, REACH[front]) : null;
}

/** Everything there is to see: size, and how far its middle is from the middle of the room (world x and z). */
export function extentOf(level: LevelDef): { width: number; depth: number; height: number; x: number; z: number } {
  const { width: W, depth: D, height } = level.room;
  const front = outsideOf(level);
  const door = front && openingOf(level);
  if (!door) return { width: W, depth: D, height, x: 0, z: 0 };
  const s = strip(level, door.wall, 0, REACH[front] + (front === 'street' ? ROAD : 0));
  const [x0, x1, y0, y1] = [Math.min(0, s.x0), Math.max(W, s.x1), Math.min(0, s.y0), Math.max(D, s.y1)];
  return { width: x1 - x0, depth: y1 - y0, height, x: (x0 + x1 - W) / 2, z: (D - y0 - y1) / 2 };
}

/** Depth of the paved part outside, measured from the inside of the wall. */
export const reachOf = (outside: Outside) => REACH[outside];
