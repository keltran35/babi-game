import * as THREE from 'three';
import type { ItemDef } from '../core/items';
import { itemGeometry } from './models';

/**
 * Draws catalogue pictures one per frame, so the game never freezes, on a throwaway renderer so its canvas never flickers.
 * `next` gives the piece to draw, or nothing when there is no more to do for now; `taken` says it is drawn, `done` brings the picture.
 */
export async function drawThumbs(next: () => ItemDef | undefined, taken: (id: string) => void, done: (id: string, url: string | null) => void, size = 112): Promise<void> {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.debug.checkShaderErrors = false; // asking for the log waits for the compiler
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#ffffff', 2.4);
  sun.position.set(2, 4, 3);
  scene.add(sun, new THREE.HemisphereLight('#ffffff', '#d8ccc0', 2.2));
  const camera = new THREE.PerspectiveCamera(25, 1, 0.01, 50);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const first = new THREE.Mesh(new THREE.BoxGeometry().setAttribute('color', new THREE.BufferAttribute(new Float32Array(72), 3)), material);
  scene.add(first);
  await renderer.compileAsync(scene, camera);
  scene.remove(first);
  first.geometry.dispose();
  for (let def = next(); def; def = next()) {
    await frame();
    const mesh = new THREE.Mesh(itemGeometry(def.id), material);
    mesh.geometry.computeBoundingSphere();
    const { center, radius } = mesh.geometry.boundingSphere!;
    const dir = def.kind === 'wall' ? new THREE.Vector3(0.25, 0.1, 1) : def.kind === 'flat' ? new THREE.Vector3(0.3, 1.4, 1) : new THREE.Vector3(0.7, 0.6, 1);
    camera.position.copy(center).addScaledVector(dir.normalize(), radius / Math.sin((12.5 * Math.PI) / 180));
    camera.lookAt(center);
    scene.add(mesh);
    renderer.render(scene, camera);
    // Encoded away from the game's own thread. The picture is taken now, so the next piece may be drawn at once.
    const { id } = def;
    taken(id);
    renderer.domElement.toBlob((b) => done(id, b && URL.createObjectURL(b)));
    scene.remove(mesh);
    mesh.geometry.dispose();
  }
  material.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}
