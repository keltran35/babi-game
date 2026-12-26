/**
 * Linear undo/redo. Each entry is one `swap` that exchanges the current state with the state it holds,
 * so the same function serves undo and redo as long as entries run strictly in order.
 */
export class History {
  private readonly past: (() => void)[] = [];
  private readonly future: (() => void)[] = [];

  constructor(private readonly limit = 30) {}

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  push(swap: () => void): void {
    this.past.push(swap);
    if (this.past.length > this.limit) this.past.shift();
    this.future.length = 0;
  }

  undo(): boolean {
    return this.step(this.past, this.future);
  }

  redo(): boolean {
    return this.step(this.future, this.past);
  }

  private step(from: (() => void)[], to: (() => void)[]): boolean {
    const swap = from.pop();
    if (!swap) return false;
    swap();
    to.push(swap);
    return true;
  }
}
