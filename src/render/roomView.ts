import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LevelDef, Surface } from '../core/room';
import { SurfaceView } from './surfaceView';
import { makeGrain } from './textures';
import { makeFloorArray } from './floors';

const WALL = 0.14;

/** Builds the dollhouse and hides whichever walls stand between the camera and the room. */
export class RoomView {
  readonly group = new THREE.Group();
  readonly views: SurfaceView[] = [];
  private readonly walls: { surface: Surface; group: THREE.Group }[] = [];
  private readonly grain = makeGrain();
  private readonly floors = makeFloorArray();
  private readonly owned: (THREE.BufferGeometry | THREE.Material)[] = [];

  constructor(level: LevelDef, surfaces: readonly Surface[]) {
    const { width: W, depth: D, height: H } = level.room;
    const plaster = this.own(new THREE.MeshStandardMaterial({ color: '#e9d8bd', roughness: 0.95 }));
    const wood = this.own(new THREE.MeshStandardMaterial({ color: level.frame, roughness: 0.7 }));
    const base = this.own(new THREE.MeshStandardMaterial({ color: level.slab, roughness: 0.8 }));
    const skirting = this.own(new THREE.MeshStandardMaterial({ color: level.skirting, roughness: 0.7 }));
    const pipe = this.own(new THREE.MeshStandardMaterial({ color: '#55595c', roughness: 0.45 }));
    const sky = this.own(new THREE.MeshBasicMaterial({ color: '#bfe3ee' }));

    const slab = this.box(W + WALL * 2, 0.25, D + WALL * 2, base);
    slab.position.y = -0.127;
    slab.receiveShadow = false;
    this.group.add(slab);

    const groups = new Map<string, THREE.Group>();
    for (const s of surfaces) {
      const view = new SurfaceView(s, this.grain, this.floors, level.wall === 'brick');
      this.views.push(view);
      if (s.kind === 'floor') {
        this.group.add(view.mesh);
        continue;
      }
      let g = groups.get(s.parent);
      if (!g) {
        g = new THREE.Group();
        groups.set(s.parent, g);
        this.group.add(g);
        this.walls.push({ surface: s, group: g });
        const alongX = Math.abs(s.u[0]) > 0.5;
        const slabWall = this.box(alongX ? W + WALL * 2 : WALL, H, alongX ? WALL : D, plaster);
        slabWall.position.set(
          -s.normal[0] * (W / 2 + WALL / 2 + 0.002), H / 2, -s.normal[2] * (D / 2 + WALL / 2 + 0.002),
        );
        g.add(slabWall, this.skirting(s, skirting));
        if (level.pipes) g.add(this.pipes(s, pipe));
      }
      g.add(view.mesh);
      if (s.kind === 'glass') {
        const w = level.windows[Number(s.id.slice('glass'.length))]!;
        g.add(this.windowFrame(s, view.mesh, wood, sky, w.cols, w.rows, level.style === 'hanoi' ? 0.07 : 0.045));
      }
    }
  }

  private onWall(s: Surface, mesh: THREE.Mesh, y: number, out: number): THREE.Mesh {
    mesh.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(new THREE.Vector3(...s.u), new THREE.Vector3(...s.v), new THREE.Vector3(...s.normal)),
    );
    mesh.position.set(...s.origin).addScaledVector(new THREE.Vector3(...s.u), s.width / 2).addScaledVector(new THREE.Vector3(...s.normal), out).setY(y);
    return mesh;
  }

  private skirting(s: Surface, material: THREE.Material): THREE.Mesh {
    return this.onWall(s, this.box(s.width, 0.09, 0.02, material), 0.045, 0.01);
  }

  /** Two exposed pipes under the ceiling. */
  private pipes(s: Surface, material: THREE.Material): THREE.Mesh {
    const run = (r: number, y: number) => new THREE.CylinderGeometry(r, r, s.width, 14).rotateZ(Math.PI / 2).translate(0, y, 0);
    const joints = Array.from({ length: Math.floor(s.width / 1.4) }, (_, i) =>
      new THREE.CylinderGeometry(0.065, 0.065, 0.05, 14).rotateZ(Math.PI / 2).translate(-s.width / 2 + 0.7 + i * 1.4, 0, 0),
    );
    const parts = [run(0.05, 0), run(0.028, -0.13), ...joints];
    const mesh = new THREE.Mesh(this.own(mergeGeometries(parts)), material);
    parts.forEach((p) => p.dispose());
    mesh.castShadow = true;
    return this.onWall(s, mesh, s.height - 0.2, 0.08);
  }

  private windowFrame(s: Surface, glass: THREE.Mesh, wood: THREE.Material, sky: THREE.Material, cols: number, rows: number, T: number): THREE.Group {
    const f = new THREE.Group();
    f.position.copy(glass.position);
    f.quaternion.copy(glass.quaternion);
    const bar = (w: number, h: number, x: number, y: number, d = 0.1) => {
      const b = this.box(w, h, d, wood);
      b.position.set(x, y, -0.01);
      b.castShadow = true;
      f.add(b);
    };
    const { width: w, height: h } = s;
    bar(w + T * 2, T, 0, h / 2 + T / 2);
    bar(w + T * 2 + 0.1, T, 0, -h / 2 - T / 2, 0.2);
    bar(T, h, -w / 2 - T / 2, 0);
    bar(T, h, w / 2 + T / 2, 0);
    const back = new THREE.Mesh(this.own(new THREE.PlaneGeometry(w, h)), sky);
    back.position.z = -0.03;
    f.add(back);
    const pane = (bw: number, bh: number, x: number, y: number) => {
      const b = this.box(bw, bh, 0.02, wood);
      b.position.set(x, y, -0.015);
      f.add(b);
    };
    for (let i = 1; i < cols; i++) pane(T / 2, h, -w / 2 + (w * i) / cols, 0);
    for (let i = 1; i < rows; i++) pane(w, T / 2, 0, -h / 2 + (h * i) / rows);
    return f;
  }

  updateVisibility(camera: THREE.Vector3): void {
    for (const { surface: s, group } of this.walls) {
      const side =
        (camera.x - s.origin[0]) * s.normal[0] + (camera.y - s.origin[1]) * s.normal[1] + (camera.z - s.origin[2]) * s.normal[2];
      group.visible = side > 0;
    }
  }

  isWallVisible(id: string): boolean {
    return this.walls.find((w) => w.surface.parent === id)?.group.visible ?? true;
  }

  dispose(): void {
    this.views.forEach((v) => v.dispose());
    this.owned.forEach((o) => o.dispose());
    this.grain.dispose();
    this.floors.dispose();
    this.group.removeFromParent();
  }

  private box(w: number, h: number, d: number, material: THREE.Material): THREE.Mesh {
    const m = new THREE.Mesh(this.own(new THREE.BoxGeometry(w, h, d)), material);
    m.receiveShadow = true;
    return m;
  }

  private own<T extends THREE.BufferGeometry | THREE.Material>(o: T): T {
    this.owned.push(o);
    return o;
  }
}
