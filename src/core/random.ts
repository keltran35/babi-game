/** Deterministic PRNG so a level always starts with the same dirt. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable fractal value noise in 0..1, `size` must be a power of two. */
export function tileNoise(size: number, seed: number, baseCells = 4, octaves = 5): Float32Array {
  const rnd = mulberry32(seed);
  const out = new Float32Array(size * size);
  const low = new Int32Array(size);
  const part = new Float64Array(size);
  let amp = 1;
  let total = 0;
  for (let o = 0, cells = baseCells; o < octaves; o++, cells *= 2) {
    const grid = Float32Array.from({ length: cells * cells }, rnd);
    // Rows and columns fall on the same cells.
    for (let i = 0; i < size; i++) {
      const at = (i / size) * cells;
      low[i] = Math.floor(at);
      part[i] = smooth(at - low[i]!);
    }
    /** Every grid row stretched to full width, so each point only blends two numbers. */
    const wide = new Float64Array(cells * size);
    for (let r = 0; r < cells; r++)
      for (let x = 0; x < size; x++) {
        const x0 = low[x]!;
        const tx = part[x]!;
        const x1 = (x0 + 1) % cells;
        wide[r * size + x] = grid[r * cells + x0]! * (1 - tx) + grid[r * cells + x1]! * tx;
      }
    for (let y = 0, k = 0; y < size; y++) {
      const upper = low[y]! * size;
      const lower = ((low[y]! + 1) % cells) * size;
      const ty = part[y]!;
      for (let x = 0; x < size; x++, k++) out[k]! += (wide[upper + x]! * (1 - ty) + wide[lower + x]! * ty) * amp;
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i]! /= total;
  return out;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
