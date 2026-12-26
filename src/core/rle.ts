/**
 * Run-length coding of interleaved bytes, one plane after another. Finished surfaces are nearly
 * uniform, so a room shrinks from megabytes to kilobytes. Synchronous on purpose: it must finish
 * while the page is being hidden.
 */
export function squeeze(data: Uint8Array, planes: number): Uint8Array {
  const out = new Uint8Array(data.length);
  let o = 0;
  for (let p = 0; p < planes; p++)
    for (let i = p; i < data.length; ) {
      const v = data[i]!;
      let n = 1;
      while (n < 255 && i + n * planes < data.length && data[i + n * planes] === v) n++;
      if (o + 2 >= data.length) return data; // noise does not shrink: keep it as it is
      out[o++] = n;
      out[o++] = v;
      i += n * planes;
    }
  return out.slice(0, o);
}

export function expand(packed: Uint8Array, planes: number, length: number): Uint8Array {
  if (packed.length === length) return packed;
  const out = new Uint8Array(length);
  let p = 0;
  let i = 0;
  for (let o = 0; o + 1 < packed.length; o += 2)
    for (let n = packed[o]!; n > 0; n--) {
      out[i] = packed[o + 1]!;
      i += planes;
      if (i >= length) i = ++p;
    }
  return out;
}
