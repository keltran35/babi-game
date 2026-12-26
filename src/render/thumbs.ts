import * as THREE from 'three';
import type { ItemDef } from '../core/items';
import { itemGeometry } from './models';

/** Renders catalogue pictures once, on a throwaway renderer so the game canvas never flickers. */
export function renderThumbs(defs: readonly ItemDef[], size = 112): Map<string, string> {
  const out = new Map<string, string>();
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#ffffff', 2.4);
  sun.position.set(2, 4, 3);
  scene.add(sun, new THREE.HemisphereLight('#ffffff', '#d8ccc0', 2.2));
  const camera = new THREE.PerspectiveCamera(25, 1, 0.01, 50);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  for (const def of defs) {
    const mesh = new THREE.Mesh(itemGeometry(def.id), material);
    mesh.geometry.computeBoundingSphere();
    const { center, radius } = mesh.geometry.boundingSphere!;
    const dir = def.kind === 'wall' ? new THREE.Vector3(0.25, 0.1, 1) : def.kind === 'flat' ? new THREE.Vector3(0.3, 1.4, 1) : new THREE.Vector3(0.7, 0.6, 1);
    camera.position.copy(center).addScaledVector(dir.normalize(), radius / Math.sin((12.5 * Math.PI) / 180));
    camera.lookAt(center);
    scene.add(mesh);
    renderer.render(scene, camera);
    out.set(def.id, renderer.domElement.toDataURL());
    scene.remove(mesh);
    mesh.geometry.dispose();
  }
  material.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
