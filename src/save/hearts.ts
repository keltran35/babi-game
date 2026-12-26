import { loadPref, savePref } from '../ui/dom';
import type { RoomSummary } from './saveSlot';

const KEY = 'babi.hearts';

/**
 * Wishes granted per room, kept apart from the rooms themselves: starting a room over or importing
 * an older save must not take hearts away.
 */
export class Hearts {
  private readonly rooms: Map<string, Set<string>>;

  constructor(saves: ReadonlyMap<string, RoomSummary>) {
    this.rooms = new Map(Object.entries(read()).map(([id, wishes]) => [id, new Set(wishes)]));
    for (const [id, s] of saves) for (const w of s.wishes) this.add(id, w, false);
    this.write();
  }

  of(room: string): ReadonlySet<string> {
    return this.rooms.get(room) ?? new Set();
  }

  get total(): number {
    return [...this.rooms.values()].reduce((n, r) => n + r.size, 0);
  }

  add(room: string, wish: string, write = true): void {
    const set = this.rooms.get(room) ?? new Set();
    this.rooms.set(room, set.add(wish));
    if (write) this.write();
  }

  private write(): void {
    savePref(KEY, JSON.stringify(Object.fromEntries([...this.rooms].map(([id, w]) => [id, [...w]]))));
  }
}

function read(): Record<string, string[]> {
  try {
    const raw = JSON.parse(loadPref(KEY) ?? '{}') as unknown;
    if (typeof raw !== 'object' || raw === null) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, w]) => Array.isArray(w) && w.every((x) => typeof x === 'string'))) as Record<string, string[]>;
  } catch {
    return {}; // Unreadable: rebuilt from the rooms that are saved.
  }
}
