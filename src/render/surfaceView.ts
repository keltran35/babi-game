import * as THREE from 'three';
import { MASK_SIZE } from '../core/surfaceMask';
import type { Surface } from '../core/room';

const PARS = /* glsl */ `
uniform sampler2D uMask;
uniform sampler2D uBase;
uniform sampler2D uGrain;
uniform vec3 uPaint;
uniform vec2 uSize;
uniform float uShine;
uniform float uHint;
uniform float uHintPaint;
uniform float uGlass;
varying vec2 vSurf;
float gWet;
`;

const COLOR = /* glsl */ `
vec4 m = texture2D(uMask, vSurf);
vec2 metres = vSurf * uSize;
float grain = texture2D(uGrain, metres * 0.55).r;
float fine = texture2D(uGrain, metres * 2.3).r;
float paintEdge = smoothstep(0.3, 0.65, m.g + (grain - 0.5) * 0.35 * (1.0 - m.g) * step(0.02, m.g));
vec3 surf = mix(texture2D(uBase, vSurf).rgb, uPaint, paintEdge);
gWet = m.b;
surf *= 1.0 - 0.10 * gWet * paintEdge;
float dirt = smoothstep(0.06, 0.95, m.r + (grain - 0.5) * 0.5 * smoothstep(0.0, 0.3, m.r));
vec3 grime = mix(vec3(0.20, 0.145, 0.09), vec3(0.27, 0.205, 0.13), fine);
diffuseColor.rgb *= surf;
diffuseColor.rgb = mix(diffuseColor.rgb, grime, dirt * 0.9);
diffuseColor.a = mix(1.0, 0.10 + dirt * 0.85, uGlass);
`;

const GLOW = /* glsl */ `
float todo = mix(smoothstep(0.1, 0.3, m.r), 1.0 - smoothstep(0.5, 0.7, m.g), uHintPaint);
totalEmissiveRadiance += vec3(1.0, 0.62, 0.15) * todo * uHint * 0.7;
float band = abs((vSurf.x + vSurf.y) * 0.5 - uShine);
totalEmissiveRadiance += vec3(1.0, 0.95, 0.8) * smoothstep(0.12, 0.0, band) * 0.55;
`;

/** Draws one Surface, uploading its mask only when it changed. */
export class SurfaceView {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly maskTex: THREE.DataTexture;
  private readonly baseTex: THREE.DataTexture;
  private dataVersion = -1;
  private baseVersion = -1;
  private readonly uniforms;

  constructor(readonly surface: Surface, grain: THREE.Texture, map: THREE.Texture | null) {
    const { mask, width, height } = surface;
    this.maskTex = dataTexture(mask.data);
    this.baseTex = dataTexture(mask.base);
    this.baseTex.colorSpace = THREE.SRGBColorSpace;
    this.uniforms = {
      uMask: { value: this.maskTex },
      uBase: { value: this.baseTex },
      uGrain: { value: grain },
      uPaint: { value: new THREE.Color('#ffffff') },
      uSize: { value: new THREE.Vector2(width, height) },
      uShine: { value: -1 },
      uHint: { value: 0 },
      uHintPaint: { value: 0 },
      uGlass: { value: surface.kind === 'glass' ? 1 : 0 },
    };
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.85, transparent: surface.kind === 'glass' });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vSurf;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${PARS}`)
        .replace('#include <map_fragment>', `#include <map_fragment>\n${COLOR}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.28, gWet);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${GLOW}`);
    };
    const geometry = new THREE.PlaneGeometry(width, height);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.receiveShadow = surface.kind !== 'glass';
    const u = new THREE.Vector3(...surface.u);
    const v = new THREE.Vector3(...surface.v);
    this.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, new THREE.Vector3(...surface.normal)));
    this.mesh.position.set(...surface.origin).addScaledVector(u, width / 2).addScaledVector(v, height / 2);
  }

  /** Pushes state to the GPU. Returns true if anything changed. */
  sync(): boolean {
    const { mask, paint } = this.surface;
    let changed = false;
    if (mask.dataVersion !== this.dataVersion) {
      this.dataVersion = mask.dataVersion;
      this.maskTex.needsUpdate = true;
      changed = true;
    }
    if (mask.baseVersion !== this.baseVersion) {
      this.baseVersion = mask.baseVersion;
      this.baseTex.needsUpdate = true;
      changed = true;
    }
    if (paint && changed)
      this.uniforms.uPaint.value.setRGB(paint[0] / 255, paint[1] / 255, paint[2] / 255, THREE.SRGBColorSpace);
    return changed;
  }

  setShine(t: number): void {
    this.uniforms.uShine.value = t;
  }

  setHint(amount: number, forPaint: boolean): void {
    this.uniforms.uHint.value = amount;
    this.uniforms.uHintPaint.value = forPaint ? 1 : 0;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.maskTex.dispose();
    this.baseTex.dispose();
  }
}

function dataTexture(data: Uint8Array<ArrayBuffer>): THREE.DataTexture {
  const t = new THREE.DataTexture(data, MASK_SIZE, MASK_SIZE, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
