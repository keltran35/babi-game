import { readSave, type SaveData } from '../core/save';

const MAGIC = 'babi-save';

/** Packs a save into one gzip file: JSON with the byte arrays as base64. */
export async function packSave(data: SaveData): Promise<Blob> {
  const json = JSON.stringify({ magic: MAGIC, ...data }, (_k, v: unknown) => (v instanceof Uint8Array ? { b64: toBase64(v) } : v));
  return new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
}

/** Throws when the file is not a usable save. */
export async function unpackSave(file: Blob): Promise<SaveData> {
  const text = await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const raw = JSON.parse(text, (_k, v: unknown) =>
    v !== null && typeof v === 'object' && 'b64' in v && typeof v.b64 === 'string' ? fromBase64(v.b64) : v,
  ) as SaveData & { magic?: string };
  if (raw?.magic !== MAGIC) throw new Error('Not a babi save');
  return readSave({ meta: raw.meta, surfaces: raw.surfaces });
}

/** Share sheet on iPad (downloads are awkward in an installed app), plain download elsewhere. */
export async function offerFile(blob: Blob, name: string): Promise<void> {
  const file = new File([blob], name, { type: blob.type || 'application/gzip' });
  if (navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return; // the player closed the sheet
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}
