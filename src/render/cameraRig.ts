import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;

/** Damped orbit around the room centre. */
export class CameraRig {
  private yaw = 0.62;
  private pitch = 0.62;
  private dist: number;
  private tYaw = this.yaw;
  private tPitch = this.pitch;
  private tDist: number;
  private readonly far: number;
  private readonly target: THREE.Vector3;

  constructor(private readonly camera: THREE.PerspectiveCamera, room: { width: number; depth: number; height: number }) {
    this.dist = this.tDist = 14.5 * Math.max(Math.hypot(room.width, room.depth) / 6.4, room.height / 2.8);
    this.far = this.dist * 1.25;
    this.target = new THREE.Vector3(0, room.height * 0.34, 0);
    this.apply();
  }

  drag(dx: number, dy: number, zoom: number): void {
    this.tYaw -= dx * 0.0055;
    this.tPitch = clamp(this.tPitch + dy * 0.0045, 0.12, 1.35);
    this.tDist = clamp(this.tDist / zoom, 4, this.far);
  }

  /** Returns true while the camera is still moving. */
  update(dt: number): boolean {
    const k = 1 - Math.exp(-dt * 16);
    const a = this.tYaw - this.yaw;
    const b = this.tPitch - this.pitch;
    const c = this.tDist - this.dist;
    if (Math.abs(a) + Math.abs(b) + Math.abs(c) < 1e-4) return false;
    this.yaw += a * k;
    this.pitch += b * k;
    this.dist += c * k;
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
