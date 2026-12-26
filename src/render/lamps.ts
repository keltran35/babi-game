import * as THREE from 'three';
import type { ItemDef } from '../core/items';

/** Real lights are costly on every pixel; further lamps still glow but light nothing around them. */
const LIGHTS = 3;
const HEIGHT: Record<string, number> = { 'm-lamp': 0.5, 'j-andon': 0.5, 'n-lantern': 0.75 };

export const isLamp = (def: ItemDef) => def.tags?.includes('lamp') ?? false;

/** Makes the player's lamps burn: a glowing material for them, and a few lights that follow the first ones. */
export class Lamps {
  readonly group = new THREE.Group();
  /** For lamp meshes: the bright parts of the model shine, stands and frames stay dark. */
  readonly material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  private readonly glow = { value: 0 };
  private readonly lights: THREE.PointLight[] = [];
  private lit = 0;

  constructor() {
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.uGlow = this.glow;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlow;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vec3(1.0, 0.8, 0.52) * uGlow * smoothstep(0.42, 0.78, max(vColor.r, max(vColor.g, vColor.b)));');
    };
    for (let i = 0; i < LIGHTS; i++) {
      const l = new THREE.PointLight('#ffc182', 0, 6, 1.7);
      this.lights.push(l);
      this.group.add(l);
    }
    this.group.visible = false;
  }

  /** 0 = off. By day the lights are out of the scene, so they cost nothing. */
  set level(v: number) {
    this.glow.value = v * 1.5;
    this.group.visible = v > 0.01;
    this.lit = v;
  }

  /** Runs `job` once as if the lamps were off and once as if they were on. */
  eachWay(job: () => void): void {
    const was = this.group.visible;
    for (const on of [false, true]) {
      this.group.visible = on;
      job();
    }
    this.group.visible = was;
  }

  /** `lamps`: every lamp in view, with the group its mesh hangs in. */
  follow(lamps: Iterable<{ def: ItemDef; at: THREE.Object3D }>): void {
    if (!this.group.visible) return;
    let i = 0;
    for (const { def, at } of lamps) {
      const l = this.lights[i++];
      if (!l) return;
      if (def.kind === 'wall') l.position.set(0, 0, def.d + 0.5);
      else l.position.set(0, def.h * (HEIGHT[def.id] ?? 0.85), 0);
      l.position.applyQuaternion(at.quaternion).add(at.position);
      l.intensity = this.lit * (def.kind === 'floor' ? 5.5 : 4);
    }
    for (; i < LIGHTS; i++) this.lights[i]!.intensity = 0;
  }

  dispose(): void {
    this.material.dispose();
    this.lights.forEach((l) => l.dispose());
  }
}
