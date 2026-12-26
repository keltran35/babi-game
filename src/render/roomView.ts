import * as THREE from 'three';
import type { LevelDef, Surface } from '../core/room';
import { SurfaceView } from './surfaceView';
import { makeCementTile, makeGrain } from './textures';

const WALL = 0.14;
const TILE = 0.4; // metres

/** Builds the dollhouse and hides whichever walls stand between the camera and the room. */
export class RoomView {
  readonly group = new THREE.Group();
  readonly views: SurfaceView[] = [];
  private readonly walls: { surface: Surface; group: THREE.Group }[] = [];
  private readonly grain = makeGrain();
  private readonly tile = makeCementTile();
  private readonly owned: (THREE.BufferGeometry | THREE.Material)[] = [];

  constructor(level: LevelDef, surfaces: readonly Surface[]) {
    const { width: W, depth: D, height: H } = level.room;
    this.tile.repeat.set(W / TILE, D / TILE);
    const plaster = this.own(new THREE.MeshStandardMaterial({ color: '#e9d8bd', roughness: 0.95 }));
    const wood = this.own(new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.7 }));
    const sky = this.own(new THREE.MeshBasicMaterial({ color: '#bfe3ee' }));

    const slab = this.box(W + WALL * 2, 0.25, D + WALL * 2, wood);
    slab.position.y = -0.127;
    slab.receiveShadow = false;
    this.group.add(slab);

    const groups = new Map<string, THREE.Group>();
    for (const s of surfaces) {
      const view = new SurfaceView(s, this.grain, s.kind === 'floor' ? this.tile : null);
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
        g.add(slabWall);
      }
      g.add(view.mesh);
      if (s.kind === 'glass') g.add(this.windowFrame(s, view.mesh, wood, sky));
    }
  }

  private windowFrame(s: Surface, glass: THREE.Mesh, wood: THREE.Material, sky: THREE.Material): THREE.Group {
    const f = new THREE.Group();
    f.position.copy(glass.position);
    f.quaternion.copy(glass.quaternion);
    const T = 0.07;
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
    const mid = this.box(0.035, h, 0.02, wood);
    mid.position.z = -0.015;
    const cross = this.box(w, 0.035, 0.02, wood);
    cross.position.z = -0.015;
    f.add(mid, cross);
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
    this.tile.dispose();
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
