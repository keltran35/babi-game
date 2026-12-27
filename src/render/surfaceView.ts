import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Opening } from '../core/openings';
import { MASK_SIZE } from '../core/surfaceMask';
import type { Surface } from '../core/room';
import { FLOORS } from './floors';
import { PAPERS } from './papers';
import type { PatternArray } from './pattern';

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
#ifdef FLOOR
uniform sampler2DArray uFloors;
uniform float uScale[FLOOR];
#endif
#ifdef PAPER
uniform sampler2DArray uPapers;
uniform float uPaperScale[PAPER];
vec3 paperAt(int i, vec2 metres) {
  metres.y = -metres.y; // pictures are stored top row first
  float k = uPaperScale[i];
  return textureGrad(uPapers, vec3(metres * k, float(i)), dFdx(metres) * k, dFdy(metres) * k).rgb;
}
#endif
varying vec2 vSurf;
float gWet;
`;

const COLOR = /* glsl */ `
vec4 m = texture2D(uMask, vSurf);
vec2 metres = vSurf * uSize;
float grain = texture2D(uGrain, metres * 0.55).r;
float fine = texture2D(uGrain, metres * 2.3).r;
float paintEdge = smoothstep(0.3, 0.65, m.g + (grain - 0.5) * 0.35 * (1.0 - m.g) * step(0.02, m.g));
#ifdef FLOOR
vec4 tileInfo = texture2D(uBase, vSurf);
int layer = int(tileInfo.r * 255.0 + 0.5);
float perMetre = uScale[layer];
// Explicit gradients: the pattern changes abruptly between tiles, which would confuse mip selection.
vec3 surf = textureGrad(uFloors, vec3(metres * perMetre, float(layer)), dFdx(metres) * perMetre, dFdy(metres) * perMetre).rgb;
paintEdge = 0.0;
#else
vec3 surf = texture2D(uBase, vSurf).rgb;
#ifdef PAPER
// Clamped: antialiasing samples just past the wall's edge, where a fetch reads 0, the old paper.
ivec2 last = textureSize(uBase, 0) - 1;
int sheet = int(texelFetch(uBase, clamp(ivec2(vSurf * vec2(last + 1)), ivec2(0), last), 0).a * 255.0 + 0.5);
bool papered = sheet < PAPER;
if (papered) surf = paperAt(sheet, metres);
#endif
surf = mix(surf, uPaint, paintEdge);
#endif
#ifdef BRICK
vec2 course = metres / vec2(0.26, 0.085);
course.x += 0.5 * mod(floor(course.y), 2.0);
vec2 cell = fract(course);
vec2 edge = min(cell, 1.0 - cell) * vec2(0.26, 0.085);
float blur = fwidth(metres.x) + fwidth(metres.y);
float mortar = (1.0 - smoothstep(0.004, 0.012 + blur * 0.5, min(edge.x, edge.y))) * clamp(1.4 - blur * 18.0, 0.0, 1.0);
float tone = fract(sin(dot(floor(course), vec2(12.9898, 78.233))) * 43758.5453);
#ifndef PAPER
const bool papered = false;
#endif
surf *= mix(1.0, papered && paintEdge < 0.5 ? 0.94 : 0.68, mortar) * (0.88 + 0.2 * tone);
#endif
gWet = m.b;
surf *= 1.0 - 0.10 * gWet * paintEdge;
float dirt = smoothstep(0.06, 0.95, m.r + (grain - 0.5) * 0.5 * smoothstep(0.0, 0.3, m.r));
vec3 grime = mix(vec3(0.20, 0.145, 0.09), vec3(0.27, 0.205, 0.13), fine);
float grimeAmount = 0.9;
#if defined(PAPER) && defined(OLD_PAPER)
float old = smoothstep(0.35, 0.5, m.a + (grain - 0.5) * 0.3 * step(0.02, m.a));
surf = mix(surf, vec3(0.86, 0.82, 0.72), smoothstep(0.2, 0.35, m.a + (grain - 0.5) * 0.3 * step(0.02, m.a)));
surf = mix(surf, paperAt(0, metres), old);
grimeAmount = mix(0.9, 0.3, old);
#endif
diffuseColor.rgb *= surf;
diffuseColor.rgb = mix(diffuseColor.rgb, grime, dirt * grimeAmount);
#ifdef CRACKS
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.72, 0.62), smoothstep(0.08, 0.3, m.a));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.05, 0.04), smoothstep(0.4, 0.62, m.a + (fine - 0.5) * 0.3 * step(0.05, m.a)));
#endif
diffuseColor.a = mix(1.0, 0.10 + dirt * 0.85, uGlass);
`;

const GLOW = /* glsl */ `
#ifdef FLOOR
float todo = mix(smoothstep(0.1, 0.3, m.r), 1.0 - tileInfo.g, uHintPaint);
#else
float todo = uHintPaint < 0.5 ? smoothstep(0.1, 0.3, m.r) : 1.0 - smoothstep(0.5, 0.7, m.g);
#ifdef PAPER
if (uHintPaint > 0.5 && sheet < 255) todo = 0.0; // papered, or painted in another colour
#endif
#endif
if (uHintPaint > 1.5) todo = smoothstep(0.1, 0.3, m.a);
totalEmissiveRadiance += vec3(1.0, 0.62, 0.15) * todo * uHint * 0.7;
float band = abs((vSurf.x + vSurf.y) * 0.5 - uShine);
totalEmissiveRadiance += vec3(1.0, 0.95, 0.8) * smoothstep(0.12, 0.0, band) * 0.55;
`;

/** Draws one Surface, uploading its mask only when it changed. */
export class SurfaceView {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly maskTex: THREE.DataTexture;
  private readonly baseTex: THREE.DataTexture;
  private dataVersion = -1;
  private baseVersion = -1;
  private readonly uniforms;

  constructor(readonly surface: Surface, grain: THREE.Texture, private readonly floors: PatternArray, private readonly papers: PatternArray, brick: boolean) {
    const { mask, width, height } = surface;
    this.maskTex = dataTexture(mask.data);
    this.baseTex = dataTexture(mask.base);
    const isFloor = surface.kind === 'floor';
    if (isFloor) this.baseTex.minFilter = this.baseTex.magFilter = THREE.NearestFilter; // holds pattern numbers
    else this.baseTex.colorSpace = THREE.SRGBColorSpace;
    this.uniforms = {
      uMask: { value: this.maskTex },
      uBase: { value: this.baseTex },
      uGrain: { value: grain },
      uPaint: { value: new THREE.Color('#ffffff') },
      uSize: { value: new THREE.Vector2(width, height) },
      uShine: { value: -1 },
      uHint: { value: 0 },
      uHintPaint: { value: 0 },
      uFloors: { value: floors },
      uScale: { value: FLOORS.map((f) => 1 / f.size) },
      uPapers: { value: papers },
      uPaperScale: { value: PAPERS.map((p) => 1 / p.size) },
      uGlass: { value: surface.kind === 'glass' ? 1 : 0 },
    };
    const material = new THREE.MeshStandardMaterial({ roughness: 0.85, transparent: surface.kind === 'glass' });
    material.defines = { ...material.defines, ...(isFloor && { FLOOR: FLOORS.length }), ...(surface.kind === 'wall' && { PAPER: PAPERS.length, ...(brick && { BRICK: 1 }), ...(surface.damage === 'paper' && { OLD_PAPER: 1 }), ...(surface.damage === 'cracks' && { CRACKS: 1 }) }) };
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
    const geometry = plane(width, height, surface.opening?.through ? surface.opening : null);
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
      this.needPatterns();
      changed = true;
    }
    if (paint && changed)
      this.uniforms.uPaint.value.setRGB(paint[0] / 255, paint[1] / 255, paint[2] / 255, THREE.SRGBColorSpace);
    return changed;
  }

  /** Has the patterns on this surface drawn, whichever way they got here: laid, undone or loaded. */
  private needPatterns(): void {
    const { kind, damage, mask: { base } } = this.surface;
    if (kind === 'glass') return;
    const [array, at] = kind === 'floor' ? [this.floors, 0] : [this.papers, 3];
    let last = -1;
    for (let i = at; i < base.length; i += 4) if (base[i] !== last) array.need((last = base[i]!));
    if (damage === 'paper') this.papers.need(0);
  }

  setShine(t: number): void {
    this.uniforms.uShine.value = t;
  }

  setHint(amount: number, what: 'dirt' | 'cover' | 'damage'): void {
    this.uniforms.uHint.value = amount;
    this.uniforms.uHintPaint.value = what === 'dirt' ? 0 : what === 'cover' ? 1 : 2;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.maskTex.dispose();
    this.baseTex.dispose();
  }
}

/** A wall's face, left out where the front stands open. */
function plane(width: number, height: number, o: Opening | null): THREE.BufferGeometry {
  if (!o) return new THREE.PlaneGeometry(width, height);
  const parts = around(0, width, height, o).map(([x0, x1, y0, y1]) => {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1 - width) / 2, (y0 + y1 - height) / 2, 0);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / width, (y0 + uv.getY(i) * (y1 - y0)) / height);
    return g;
  });
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** The parts of a wall from `from` to `to` that are left beside and above its door: x0, x1, y0, y1. */
export function around(from: number, to: number, height: number, o: Opening): [number, number, number, number][] {
  const all: [number, number, number, number][] = [[from, o.x, 0, height], [o.x + o.w, to, 0, height], [o.x, o.x + o.w, o.h, height]];
  return all.filter(([x0, x1, y0, y1]) => x1 - x0 > 1e-3 && y1 - y0 > 1e-3);
}

function dataTexture(data: Uint8Array<ArrayBuffer>): THREE.DataTexture {
  const t = new THREE.DataTexture(data, MASK_SIZE, MASK_SIZE, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
