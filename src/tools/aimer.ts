import * as THREE from 'three';
import { hitPlane, pickSurface, type Surface, type SurfaceHit, type Vec3 } from '../core/room';

/** Turns screen positions into rays and surface hits. */
export class Aimer {
  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    readonly surfaces: readonly Surface[],
    private readonly camera: THREE.PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
  ) {}

  cast(x: number, y: number): THREE.Ray {
    this.ndc.set((x / this.canvas.clientWidth) * 2 - 1, 1 - (y / this.canvas.clientHeight) * 2);
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.ray;
  }

  line(x: number, y: number): [Vec3, Vec3] {
    const { origin: o, direction: d } = this.cast(x, y);
    return [[o.x, o.y, o.z], [d.x, d.y, d.z]];
  }

  pick(x: number, y: number): SurfaceHit | null {
    return pickSurface(this.surfaces, ...this.line(x, y));
  }

  project(s: Surface, x: number, y: number): SurfaceHit | null {
    return hitPlane(s, ...this.line(x, y));
  }
}
