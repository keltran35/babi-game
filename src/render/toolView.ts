import * as THREE from 'three';
import type { Surface } from '../core/room';
import type { BrushId, BrushShape } from '../core/brush';

/** The cloth or roller that follows the pen, plus a footprint ring shown on hover. */
export class ToolView {
  readonly group = new THREE.Group();
  private readonly cloth: THREE.Mesh;
  private readonly roller = new THREE.Group();
  private readonly scraper = new THREE.Group();
  private readonly blade: THREE.Mesh;
  private readonly drum: THREE.Mesh;
  private readonly drumMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
  private readonly ring: THREE.LineLoop;
  private readonly basis = new THREE.Matrix4();
  private readonly spin = new THREE.Quaternion();
  private readonly u = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly n = new THREE.Vector3();
  private readonly zAxis = new THREE.Vector3(0, 0, 1);

  constructor() {
    this.cloth = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 10),
      new THREE.MeshStandardMaterial({ color: '#f2b84b', roughness: 0.95 }),
    );
    this.drum = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 24).rotateZ(Math.PI / 2), this.drumMat);
    const metal = new THREE.MeshStandardMaterial({ color: '#8b8f94', roughness: 0.4 });
    const grip = new THREE.MeshStandardMaterial({ color: '#c95c3e', roughness: 0.6 });
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24).translate(0, -0.16, 0.07), metal);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.2).translate(0, -0.36, 0.07), grip);
    this.roller.add(this.drum, arm, handle);
    this.blade = new THREE.Mesh(new THREE.BoxGeometry(2, 0.09, 0.008).translate(0, -0.045, 0), metal);
    this.scraper.add(this.blade, new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.2).translate(0, -0.18, 0), grip));
    this.scraper.rotation.x = 0.7;
    const pts = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r = 1 / Math.pow(c ** 4 + s ** 4, 0.25); // matches the stamp's superellipse
      return new THREE.Vector3(c * r, s * r, 0);
    });
    this.ring = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false }),
    );
    this.ring.renderOrder = 10;
    this.group.add(this.cloth, this.roller, this.scraper, this.ring);
    this.group.visible = false;
  }

  hide(): boolean {
    const was = this.group.visible;
    this.group.visible = false;
    return was;
  }

  show(
    tool: BrushId, s: Surface, x: number, y: number, shape: BrushShape, angle: number,
    drawing: boolean, press: number, color: string,
  ): void {
    this.u.set(...s.u);
    this.v.set(...s.v);
    this.n.set(...s.normal);
    this.group.position.set(...s.origin).addScaledVector(this.u, x).addScaledVector(this.v, y).addScaledVector(this.n, 0.006);
    this.group.quaternion
      .setFromRotationMatrix(this.basis.makeBasis(this.u, this.v, this.n))
      .multiply(this.spin.setFromAxisAngle(this.zAxis, angle));
    this.ring.scale.set(shape.rx, shape.ry, 1);
    this.ring.visible = !drawing;
    const lift = drawing ? 0 : 0.05;
    this.cloth.visible = tool === 'clean';
    this.roller.visible = tool === 'paint';
    this.scraper.visible = tool === 'repair';
    if (tool === 'clean') {
      const thick = 0.045 * (1.25 - 0.6 * (drawing ? press : 0)); // squashes under pressure
      this.cloth.scale.set(shape.rx * 0.62, shape.ry * 0.62, thick);
      this.cloth.position.z = lift + thick * 0.6;
    } else if (tool === 'repair') {
      this.blade.scale.set(shape.rx * 0.95, Math.min(2, Math.max(0.6, shape.ry / 0.065)), 1);
      this.scraper.position.z = lift + 0.01;
    } else {
      const thick = Math.min(0.09, Math.max(0.022, shape.ry * 0.6));
      this.drum.scale.set(shape.rx * 0.95, thick, thick);
      this.roller.position.z = lift + thick;
      this.drumMat.color.set(color);
    }
    this.group.visible = true;
  }
}
