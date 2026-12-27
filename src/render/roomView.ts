import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AWNING, SHUTTER } from '../core/items';
import type { LevelDef, Surface } from '../core/room';
import { WALL, outsideOf } from '../core/openings';
import { doorGeometry, frontGeometry, outsideGeometry } from './fronts';
import { SurfaceView, around } from './surfaceView';
import { makeGrain } from './textures';
import { makeFloorArray } from './floors';
import { makePaperArray } from './papers';

/** Textures every room shares: slow to draw, so a second view of a room borrows them. */
export interface Looks {
  grain: ReturnType<typeof makeGrain>;
  floors: ReturnType<typeof makeFloorArray>;
  papers: ReturnType<typeof makePaperArray>;
}

/**
 * Builds the dollhouse and hides whichever walls stand between the camera and the room.
 * Nothing here casts a shadow: walls let the sun through, so mouldings, window frames or awnings would draw
 * stripes with nothing visible behind them, and those would come and go with the walls as the camera turns.
 */
export class RoomView {
  readonly group = new THREE.Group();
  readonly views: SurfaceView[] = [];
  private readonly walls: { surface: Surface; group: THREE.Group }[] = [];
  private readonly looks: Looks;
  /** What shows through the windows. */
  private readonly sky = new THREE.MeshBasicMaterial();
  private readonly owned: (THREE.BufferGeometry | THREE.Material)[] = [];

  constructor(level: LevelDef, surfaces: readonly Surface[], private readonly lender?: RoomView) {
    this.looks = lender?.looks ?? { grain: makeGrain(), floors: makeFloorArray(), papers: makePaperArray() };
    const { grain, floors, papers } = this.looks;
    const { width: W, depth: D, height: H } = level.room;
    const plaster = this.own(new THREE.MeshStandardMaterial({ color: '#e9d8bd', roughness: 0.95 }));
    const wood = this.own(new THREE.MeshStandardMaterial({ color: level.frame, roughness: 0.7 }));
    const base = this.own(new THREE.MeshStandardMaterial({ color: level.slab, roughness: 0.8 }));
    const skirting = this.own(new THREE.MeshStandardMaterial({ color: level.skirting, roughness: 0.7 }));
    const pipe = this.own(new THREE.MeshStandardMaterial({ color: '#55595c', roughness: 0.45 }));

    const slab = this.box(W + WALL * 2, 0.25, D + WALL * 2, base);
    slab.position.y = -0.127;
    slab.receiveShadow = false;
    this.group.add(slab);

    const groups = new Map<string, THREE.Group>();
    for (const s of surfaces) {
      const view = new SurfaceView(s, grain, floors, papers, level.wall === 'brick');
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
        const past = alongX ? WALL : 0; // these two walls close the corners
        const o = s.opening;
        const solid = o?.through ? around(-past, s.width + past, H, o) : [[-past, s.width + past, 0, H] as const];
        g.add(this.boxes(s, plaster, solid.map(([x0, x1, y0, y1]) => [x1 - x0, y1 - y0, WALL, (x0 + x1) / 2, (y0 + y1) / 2]), -WALL - 0.002));
        const foot = o ? [[0, o.x], [o.x + o.w, s.width]] : [[0, s.width]];
        g.add(this.boxes(s, skirting, foot.map(([a, b]) => [b! - a!, 0.09, 0.02, (a! + b!) / 2, 0.045])));
        if (o) this.addOpening(level, s, g, base);
        if (level.pipes) g.add(this.pipes(s, pipe));
        if (level.cornice) g.add(this.boxes(s, wood, [[s.width, 0.05, 0.07, s.width / 2, s.height - 0.025], [s.width, 0.07, 0.035, s.width / 2, s.height - 0.085]]));
        if (level.beams) g.add(this.boxes(s, wood, [[s.width, 0.14, 0.05, s.width / 2, s.height - 0.07], [0.09, s.height, 0.045, 0.045, s.height / 2], [0.09, s.height, 0.045, s.width - 0.045, s.height / 2]]));
      }
      g.add(view.mesh);
      if (s.kind === 'glass') {
        const w = level.windows[Number(s.id.slice('glass'.length))]!;
        g.add(this.windowFrame(s, view.mesh, wood, this.sky, w.cols, w.rows, level.style === 'hanoi' ? 0.07 : 0.045));
        if (level.awning) g.add(...this.awning(surfaces.find((q) => q.id === s.parent)!, w, level.awning));
        if (level.shutters) g.add(this.shutters(surfaces.find((q) => q.id === s.parent)!, w, skirting));
      }
    }
  }

  /** A door in the wall, or an open front with what lies outside it. */
  private addOpening(level: LevelDef, s: Surface, wall: THREE.Group, cut: THREE.Material): void {
    const o = s.opening!;
    const painted = this.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    const add = (to: THREE.Group, geometry: THREE.BufferGeometry) => {
      const mesh = new THREE.Mesh(this.own(geometry), painted);
      mesh.receiveShadow = true;
      to.add(this.onWall(s, mesh, 0, 0));
    };
    if (!o.through) return add(wall, doorGeometry(level, o, s.width));
    add(wall, frontGeometry(level, o, s.width));
    // Outside stays in view when the wall is cut away, and so does the foot of the wall, to show where the way in is.
    add(this.group, outsideGeometry(level, outsideOf(level)!, o, s.width));
    const past = Math.abs(s.u[0]) > 0.5 ? WALL : 0;
    this.group.add(this.boxes(s, cut, [[-past, o.x], [o.x + o.w, s.width + past]].map(([a, b]) => [b! - a!, 0.1, WALL - 0.01, (a! + b!) / 2, 0.05]), -WALL + 0.003));
  }

  /** Boxes on a wall, merged into one draw call: width, height, depth, then centre along and up the wall. `out` is where their backs are. */
  private boxes(s: Surface, material: THREE.Material, list: [w: number, h: number, d: number, x: number, y: number][], out = 0): THREE.Mesh {
    const parts = list.map(([w, h, d, x, y]) => new THREE.BoxGeometry(w, h, d).translate(x - s.width / 2, y, d / 2));
    const mesh = new THREE.Mesh(this.own(mergeGeometries(parts)), material);
    parts.forEach((p) => p.dispose());
    mesh.receiveShadow = true;
    return this.onWall(s, mesh, 0, out);
  }

  private shutters(s: Surface, w: LevelDef['windows'][number], material: THREE.Material): THREE.Mesh {
    const list: [number, number, number, number, number][] = [];
    for (const x of [w.x - SHUTTER / 2 - 0.06, w.x + w.w + SHUTTER / 2 + 0.06]) {
      const wide = SHUTTER - 0.02;
      for (const side of [-1, 1]) list.push([0.04, w.h, 0.035, x + side * (wide / 2 - 0.02), w.y + w.h / 2]);
      const slats = Math.round(w.h / 0.09);
      for (let i = 0; i < slats; i++) list.push([wide - 0.06, 0.06, i === 0 || i === slats - 1 ? 0.035 : 0.022, x, w.y + ((i + 0.5) * w.h) / slats]);
    }
    return this.boxes(s, material, list);
  }

  /** Sloping canvas in two colours with a hanging edge. */
  private awning(s: Surface, w: LevelDef['windows'][number], colors: readonly [string, string]): THREE.Mesh[] {
    const wide = w.w + 0.16;
    const n = Math.max(4, Math.round(wide / 0.16));
    const out = 0.36;
    return colors.map((color, c) => {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = c; i < n; i += 2) {
        const x = w.x + w.w / 2 - wide / 2 + ((i + 0.5) * wide) / n - s.width / 2;
        const top = w.y + w.h + AWNING;
        parts.push(new THREE.BoxGeometry(wide / n, Math.hypot(out, 0.22), 0.012).rotateX(-Math.atan2(out, 0.22)).translate(x, top - 0.11, out / 2));
        parts.push(new THREE.BoxGeometry(wide / n, 0.09, 0.012).translate(x, top - 0.26, out));
      }
      const mesh = new THREE.Mesh(this.own(mergeGeometries(parts)), this.own(new THREE.MeshStandardMaterial({ color, roughness: 0.9 })));
      parts.forEach((p) => p.dispose());
      mesh.receiveShadow = true;
      return this.onWall(s, mesh, 0, 0);
    });
  }

  private onWall(s: Surface, mesh: THREE.Mesh, y: number, out: number): THREE.Mesh {
    mesh.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(new THREE.Vector3(...s.u), new THREE.Vector3(...s.v), new THREE.Vector3(...s.normal)),
    );
    mesh.position.set(...s.origin).addScaledVector(new THREE.Vector3(...s.u), s.width / 2).addScaledVector(new THREE.Vector3(...s.normal), out).setY(y);
    return mesh;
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
    return this.onWall(s, mesh, s.height - 0.2, 0.08);
  }

  private windowFrame(s: Surface, glass: THREE.Mesh, wood: THREE.Material, sky: THREE.Material, cols: number, rows: number, T: number): THREE.Group {
    const f = new THREE.Group();
    f.position.copy(glass.position);
    f.quaternion.copy(glass.quaternion);
    const bar = (w: number, h: number, x: number, y: number, d = 0.1) => {
      const b = this.box(w, h, d, wood);
      b.position.set(x, y, -0.01);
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

  setSky(color: THREE.Color): void {
    this.sky.color.copy(color);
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
    this.sky.dispose();
    if (!this.lender) for (const t of Object.values(this.looks)) t.dispose();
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
