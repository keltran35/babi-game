import * as THREE from 'three';
import type { Vec3 } from '../core/room';

const clamp = THREE.MathUtils.clamp;
/** Metres from what is looked at: near enough for the small things on a table. */
const NEAREST = 1.5;
const LOWEST = 0.4;

/** Damped orbit around the middle of what there is to see; `x` and `z` say how far that is from the room's own. */
export class CameraRig {
  private yaw = 0.62;
  private pitch = 0.62;
  private dist: number;
  private tYaw = this.yaw;
  private tPitch = this.pitch;
  private tDist: number;
  private readonly home: number;
  private readonly far: number;
  private readonly centre: THREE.Vector3;
  /** What the camera looks at: the room's middle, or nearer to where the player zoomed in. */
  private readonly target: THREE.Vector3;
  private readonly tTarget: THREE.Vector3;
  private readonly to = new THREE.Vector3();

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly room: { width: number; depth: number; height: number; x?: number; z?: number }) {
    this.home = this.dist = this.tDist = 14.5 * Math.max(Math.hypot(room.width, room.depth) / 6.4, room.height / 2.8);
    this.far = this.dist * 1.25;
    this.centre = new THREE.Vector3(room.x ?? 0, room.height * 0.34, room.z ?? 0);
    this.target = this.centre.clone();
    this.tTarget = this.centre.clone();
    this.apply();
  }

  /** `at`: the place in the room to zoom towards; it keeps its place on the screen. */
  drag(dx: number, dy: number, zoom: number, at?: Vec3): void {
    const before = this.tDist;
    this.tYaw -= dx * 0.0055;
    this.tPitch = clamp(this.tPitch + dy * 0.0045, 0.12, 1.35);
    this.tDist = clamp(this.tDist / zoom, NEAREST, this.far);
    if (at && zoom !== 1) this.tTarget.sub(this.to.set(...at)).multiplyScalar(this.tDist / before).add(this.to);
    // The further in, the further from the middle; zoomed out again, the room is back in the centre.
    const free = clamp((1 - this.tDist / this.home) * 1.6, 0, 1);
    const { width, depth, height } = this.room;
    for (const [axis, half] of [['x', width / 2], ['y', height / 2], ['z', depth / 2]] as const)
      this.tTarget[axis] = this.centre[axis] + clamp(this.tTarget[axis] - this.centre[axis], -half * free, half * free);
    // Never low enough to look from under the floor.
    this.tTarget.y = clamp(this.tTarget.y, Math.max(0, LOWEST - Math.sin(this.tPitch) * this.tDist), height);
  }

  /** Returns true while the camera is still moving. */
  update(dt: number): boolean {
    const k = 1 - Math.exp(-dt * 16);
    const a = this.tYaw - this.yaw;
    const b = this.tPitch - this.pitch;
    const c = this.tDist - this.dist;
    if (Math.abs(a) + Math.abs(b) + Math.abs(c) + this.target.distanceTo(this.tTarget) < 1e-4) return false;
    this.yaw += a * k;
    this.pitch += b * k;
    this.dist += c * k;
    this.target.lerp(this.tTarget, k);
    this.apply();
    return true;
  }

  private apply(): void {
    const r = Math.cos(this.pitch) * this.dist;
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * r,
      this.target.y + Math.sin(this.pitch) * this.dist,
      this.target.z + Math.cos(this.yaw) * r,
    );
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }
}
