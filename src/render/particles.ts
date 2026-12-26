import * as THREE from 'three';
import type { Surface } from '../core/room';

const MAX = 420;
export type Shape = 'dot' | 'chip' | 'star' | 'heart';
const SHAPES: readonly Shape[] = ['dot', 'chip', 'star', 'heart'];

export interface Burst {
  count: number;
  colors: readonly string[];
  shape: Shape;
  /** Metres. */
  size: number;
  /** Seconds, give or take a third. */
  life: number;
  /** m/s in every direction, on top of `push`. */
  speed: number;
  push?: THREE.Vector3;
  /** m/s²; negative floats up. */
  gravity: number;
  /** Half extents of the box they start in. */
  spread?: THREE.Vector3;
}

/** One draw call of short-lived specks. Costs nothing while empty, so the room can go back to sleep. */
export class Particles {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly pos = new Float32Array(MAX * 3);
  private readonly col = new Float32Array(MAX * 3);
  /** Size, opacity, shape, spin. */
  private readonly look = new Float32Array(MAX * 4);
  private readonly vel = new Float32Array(MAX * 3);
  /** Age, life, gravity, full size. */
  private readonly time = new Float32Array(MAX * 4);
  private alive = 0;
  private readonly tint = new THREE.Color();
  /** Share of particles shown; players who ask for less motion get few. */
  private readonly share = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;

  constructor() {
    const g = new THREE.BufferGeometry();
    for (const [name, data, n] of [['position', this.pos, 3], ['aColor', this.col, 3], ['aLook', this.look, 4]] as const) g.setAttribute(name, new THREE.BufferAttribute(data, n).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uHalf: { value: 400 } },
      vertexShader: `attribute vec3 aColor; attribute vec4 aLook; uniform float uHalf; varying vec3 vCol; varying vec3 vLook;
void main() {
  vCol = aColor; vLook = aLook.yzw;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aLook.x * projectionMatrix[1][1] * uHalf / -mv.z;
}`,
      fragmentShader: `varying vec3 vCol; varying vec3 vLook;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float c = cos(vLook.z), s = sin(vLook.z);
  vec2 q = mat2(c, s, -s, c) * p;
  float d;
  if (vLook.y < 0.5) d = length(p) - 0.9;
  else if (vLook.y < 1.5) d = max(abs(q.x) - 0.65, abs(q.y) - 0.4);
  else if (vLook.y < 2.5) d = (sqrt(abs(q.x)) + sqrt(abs(q.y)) - 0.95) * 0.6;
  else {
    vec2 h = vec2(abs(p.x), -p.y) * 0.62 + vec2(0.0, 0.56);
    vec2 k = h - vec2(0.0, 1.0), m = h - 0.5 * max(h.x + h.y, 0.0);
    d = h.x + h.y > 1.0 ? length(h - vec2(0.25, 0.75)) - 0.3536 : sqrt(min(dot(k, k), dot(m, m))) * sign(h.x - h.y);
  }
  float a = vLook.x * (1.0 - smoothstep(-0.08, 0.06, d));
  if (a < 0.02) discard;
  gl_FragColor = vec4(vCol, a);
  #include <colorspace_fragment>
}`,
    }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = 5;
  }

  emit(at: THREE.Vector3, b: Burst): void {
    const n = Math.round(b.count * this.share + (this.share < 1 ? Math.random() * 0.5 : 0));
    for (let k = 0; k < n && this.alive < MAX; k++) {
      const i = this.alive++;
      const dir = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5] as const;
      ([['x', 0], ['y', 1], ['z', 2]] as const).forEach(([axis, a]) => {
        this.pos[i * 3 + a] = at[axis] + (Math.random() * 2 - 1) * (b.spread?.[axis] ?? 0);
        this.vel[i * 3 + a] = dir[a]! * 2 * b.speed + (b.push?.[axis] ?? 0) * (0.6 + Math.random() * 0.8);
      });
      this.tint.set(b.colors[Math.floor(Math.random() * b.colors.length)]!).toArray(this.col, i * 3);
      this.time.set([0, b.life * (0.7 + Math.random() * 0.6), b.gravity, b.size * (0.7 + Math.random() * 0.6)], i * 4);
      this.look.set([0, 0, SHAPES.indexOf(b.shape), Math.random() * 6.28], i * 4);
    }
    this.points.visible = this.alive > 0;
  }

  /** Returns true while anything is in the air. `halfHeight`: of the drawing buffer, in pixels. */
  update(dt: number, halfHeight: number): boolean {
    if (!this.alive) return false;
    this.points.material.uniforms.uHalf!.value = halfHeight;
    for (let i = 0; i < this.alive; i++) {
      const t = (this.time[i * 4]! += dt);
      const life = this.time[i * 4 + 1]!;
      if (t >= life) {
        this.drop(i--);
        continue;
      }
      this.vel[i * 3 + 1]! -= this.time[i * 4 + 2]! * dt;
      const drag = Math.exp(-dt * 1.6);
      for (let a = 0; a < 3; a++) {
        this.vel[i * 3 + a]! *= drag;
        this.pos[i * 3 + a]! += this.vel[i * 3 + a]! * dt;
      }
      if (this.pos[i * 3 + 1]! < 0.012 && this.time[i * 4 + 2]! > 0) {
        this.pos[i * 3 + 1] = 0.012;
        this.vel[i * 3] = this.vel[i * 3 + 1] = this.vel[i * 3 + 2] = 0;
      } else this.look[i * 4 + 3]! += dt * 4;
      const k = t / life;
      this.look[i * 4] = this.time[i * 4 + 3]! * Math.min(1, k * 8);
      this.look[i * 4 + 1] = Math.min(1, (1 - k) * 2.5);
    }
    const g = this.points.geometry;
    for (const name of ['position', 'aColor', 'aLook']) g.getAttribute(name).needsUpdate = true;
    g.setDrawRange(0, this.alive);
    this.points.visible = this.alive > 0;
    return true;
  }

  /** The last one takes the place of one that ended. */
  private drop(i: number): void {
    const last = --this.alive;
    for (const [data, n] of [[this.pos, 3], [this.col, 3], [this.vel, 3], [this.look, 4], [this.time, 4]] as const) data.copyWithin(i * n, last * n, last * n + n);
  }
}

/** World position of a point on a surface, `out` metres in front of it. */
export function onSurface(s: Surface, x: number, y: number, out = 0.02): THREE.Vector3 {
  return new THREE.Vector3(...s.origin).addScaledVector(new THREE.Vector3(...s.u), x).addScaledVector(new THREE.Vector3(...s.v), y).addScaledVector(new THREE.Vector3(...s.normal), out);
}
