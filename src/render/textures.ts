import * as THREE from 'three';
import { tileNoise } from '../core/random';

/** Tileable grain shared by every surface: breaks up brush edges and dirt. */
export function makeGrain(): THREE.DataTexture {
  const size = 256;
  const noise = tileNoise(size, 7, 8, 5);
  const data = new Uint8Array(size * size);
  for (let i = 0; i < data.length; i++) data[i] = Math.max(0, Math.min(255, (noise[i]! - 0.5) * 460 + 128));
  const t = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
