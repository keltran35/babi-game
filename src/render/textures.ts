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

/** Vietnamese encaustic cement tile ("gạch bông"), one repeat = one tile. */
export function makeCementTile(): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d')!;
  const disc = (x: number, y: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  g.fillStyle = '#efe3cb';
  g.fillRect(0, 0, S, S);
  for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]] as const) {
    disc(x, y, 92, '#4f7f86');
    disc(x, y, 72, '#efe3cb');
    disc(x, y, 50, '#c96a4a');
    disc(x, y, 22, '#f0cf8e');
  }
  g.translate(S / 2, S / 2);
  for (let i = 0; i < 8; i++) {
    g.rotate(Math.PI / 4);
    g.fillStyle = i % 2 ? '#c96a4a' : '#4f7f86';
    g.beginPath();
    g.ellipse(0, -44, 13, 36, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  disc(S / 2, S / 2, 15, '#f0cf8e');
  g.strokeStyle = 'rgba(90,70,55,.5)';
  g.lineWidth = 3;
  g.strokeRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
