import { loadPref, savePref } from '../ui/dom';
import type { RoomSummary } from './saveSlot';

/** A set of names kept on this device. */
class Kept {
  private ids: Set<string>;

  constructor(private readonly key: string) {
    this.ids = new Set(read(key));
  }

  has(id: string): boolean {
    return this.ids.has(id);
  }

  add(ids: Iterable<string>): void {
    this.ids = new Set(read(this.key)); // another tab may have added to it
    const before = this.ids.size;
    for (const id of ids) this.ids.add(id);
    if (this.ids.size !== before) this.write();
  }

  /** Returns whether it is in now. */
  toggle(id: string): boolean {
    const on = !this.ids.has(id);
    this.ids = new Set(read(this.key));
    if (on) this.ids.add(id);
    else this.ids.delete(id);
    this.write();
    return on;
  }

  private write(): void {
    savePref(this.key, JSON.stringify([...this.ids]));
  }
}

function read(key: string): string[] {
  try {
    const raw = JSON.parse(loadPref(key) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export const favourites = () => new Kept('babi.favourites');

/** Every kind of piece that ever stood in a room. Rooms begun before there was a collection count too. */
export function collection(saves: ReadonlyMap<string, RoomSummary>): Kept {
  const kept = new Kept('babi.collection');
  kept.add([...saves.values()].flatMap((s) => s.placed));
  return kept;
}
export type { Kept };
