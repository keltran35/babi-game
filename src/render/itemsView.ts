import * as THREE from 'three';
import { TRASH_KINDS, type ItemDef, type Placed, type RoomItems, type TrashPiece } from '../core/items';
import { pickSurface, type Surface } from '../core/room';
import { Lamps, isLamp } from './lamps';
import { ContactShadows, type Board } from './contact';
import { Crowd } from './crowd';
import { bagGeometry, boxGeometry, dyeGeometry, itemGeometry, trashGeometry } from './models';

interface View {
  group: THREE.Group;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  /** Wall id for wall items, so they hide with the wall. */
  wall: string | null;
  /** Seconds since a bounce began; negative = none. */
  bounce: number;
  /** Colour the mesh was dyed with; a dyed mesh owns its geometry. */
  dye: string | undefined;
  /** Where it is drawn together with others; null while it is drawn by itself. */
  crowd: Crowd | null;
}

interface Flight {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  t: number;
}

export type Picked = { type: 'item'; uid: string } | { type: 'box'; id: string };

const BOUNCE = 0.45;
const RING_PAD = 0.18;

/**
 * Meshes for litter, moving boxes and furniture. Follows RoomItems; owns no game state.
 * Only the piece in the player's hand is an object of its own in the scene; all others are drawn in a few crowds,
 * so a room can hold hundreds.
 */
export class ItemsView {
  readonly group = new THREE.Group();
  private readonly items = new Map<string, View>();
  private readonly boxes = new Map<string, View>();
  private readonly trash = new Map<number, THREE.Mesh>();
  private readonly flights: Flight[] = [];
  private readonly geometries = new Map<string, THREE.BufferGeometry>();
  private readonly mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  private readonly badMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, color: '#ff8a7a', emissive: '#a01808', emissiveIntensity: 0.6 });
  private readonly bag: THREE.Mesh;
  readonly lamps = new Lamps();
  private bagKick = 0;
  /** Collected litter reaches the bag. */
  onBag: () => void = () => {};
  private readonly pad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ring = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly knob: THREE.Mesh;
  private held: string | null = null;
  private selected: string | null = null;
  /** By material and by whether they cast a shadow. */
  private readonly crowds: Record<'plain' | 'lamp', { casts: Crowd; none: Crowd }>;
  private readonly contact = new ContactShadows();
  /** Walls whose inside the sun reaches. */
  private sunny = '';
  /** State was synced since the last frame, so a redraw is due even if nothing animates. */
  private stale = false;
  private readonly m = new THREE.Matrix4();
  private readonly ray = new THREE.Raycaster();
  private readonly v = new THREE.Vector3();

  constructor(private readonly state: RoomItems, private readonly surfaces: readonly Surface[]) {
    this.bag = this.mesh('bag', bagGeometry);
    this.bag.position.copy(this.floorPoint(state.level.bag.x, state.level.bag.y, 0));
    this.pad = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }),
    );
    const line = new THREE.MeshBasicMaterial({ color: '#fff4d6', transparent: true, opacity: 0.9, depthTest: false });
    this.ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2), line);
    this.knob = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c95c3e', transparent: true, depthTest: false }));
    this.ringMesh.renderOrder = 8;
    this.knob.renderOrder = 9;
    this.ring.add(this.ringMesh, this.knob);
    this.pad.visible = this.ring.visible = false;
    const pair = (m: THREE.Material) => ({ casts: new Crowd(m, true), none: new Crowd(m, false) });
    this.crowds = { plain: pair(this.mat), lamp: pair(this.lamps.material) };
    // Never seen: their shaders are built with the rest, not when the first lamp is picked up.
    for (const m of [this.lamps.material, this.badMat]) {
      const warm = new THREE.Mesh(this.bag.geometry, m);
      warm.visible = false;
      this.group.add(warm);
    }
    this.group.add(this.bag, this.pad, this.ring, this.lamps.group, this.contact.group, ...this.everyCrowd().map((c) => c.mesh));
    this.sync(null, true, null);
    for (const v of [...this.items.values(), ...this.boxes.values()]) v.bounce = -1; // no fanfare on load
  }

  static ringRadius(w: number, d: number): number {
    return Math.hypot(w, d) / 2 + RING_PAD;
  }

  /** Matches meshes to state. `held` is being dragged; `selected` shows the turning ring. */
  sync(held: string | null, ok: boolean, selected: string | null): void {
    this.held = held;
    this.selected = selected;
    this.stale = true;
    const s = this.state;

    const left = new Set(s.trash.map((t) => t.id));
    for (const t of s.trash) if (!this.trash.has(t.id)) this.trash.set(t.id, this.trashMesh(t));
    for (const [id, mesh] of this.trash)
      if (!left.has(id)) {
        mesh.removeFromParent();
        this.trash.delete(id);
      }
    this.bag.visible = left.size > 0 || this.flights.length > 0;

    const open = new Set<string>();
    for (const b of s.openBoxes()) {
      open.add(b.id);
      if (this.boxes.has(b.id)) continue;
      const v = this.view('box', boxGeometry);
      v.pos.copy(this.floorPoint(b.x, b.y, 0));
      v.group.position.copy(v.pos).setY(2.2); // drops in
      v.bounce = 0;
      this.boxes.set(b.id, v);
    }
    this.prune(this.boxes, open);

    const uids = new Set<string>();
    for (const p of s.placed) {
      uids.add(p.uid);
      let v = this.items.get(p.uid);
      const fresh = !v;
      if (!v) {
        v = this.view(p.item, () => itemGeometry(p.item));
        v.group.removeFromParent();
        this.items.set(p.uid, v);
      }
      this.recolor(p, v);
      this.target(p, v);
      if (fresh) this.snapTo(v);
      v.mesh.material = p.uid === held && !ok ? this.badMat : isLamp(s.def(p)) ? this.lamps.material : this.mat;
    }
    this.prune(this.items, uids);

    this.showPad(held ? s.find(held) : undefined, ok);
    this.showRing(selected && selected !== held ? s.find(selected) : undefined);
  }

  /** Follows wall visibility after the camera moved. */
  updateVisibility(wallVisible: (id: string) => boolean): void {
    for (const [uid, v] of this.items) {
      const visible = v.wall === null || wallVisible(v.wall);
      if (visible === v.group.visible) continue;
      v.group.visible = visible;
      v.crowd?.show(uid, visible);
    }
    this.lamps.follow(this.lit());
  }

  /** `sun` points towards the sun. Things on a wall it shines on from behind would throw shadows out of nowhere. */
  setSun(sun: THREE.Vector3): void {
    const sunny = this.surfaces.filter((s) => s.kind === 'wall' && this.v.set(...s.normal).dot(sun) > 0).map((s) => s.id).join();
    if (sunny === this.sunny) return;
    this.sunny = sunny;
    this.stale = true;
  }

  /** How brightly the player's lamps burn, 0..1. */
  setLamps(level: number): void {
    this.lamps.level = level;
    this.lamps.follow(this.lit());
  }

  /** Where an item stands on screen right now. */
  positionOf(uid: string): THREE.Vector3 | null {
    return this.items.get(uid)?.pos ?? null;
  }

  get bagAt(): THREE.Vector3 {
    return this.bag.position;
  }

  private *lit(): Iterable<{ def: ItemDef; at: THREE.Object3D }> {
    for (const p of this.state.placed) {
      const v = this.items.get(p.uid);
      const def = this.state.def(p);
      if (v?.group.visible && isLamp(def)) yield { def, at: v.group };
    }
  }

  bounce(uid: string): void {
    const v = this.items.get(uid);
    if (v) v.bounce = 0;
  }

  /** Wiggles whatever the player should touch next. */
  nudge(): void {
    for (const v of this.boxes.values()) v.bounce = 0;
    for (const mesh of this.trash.values())
      if (!this.flights.some((f) => f.mesh === mesh)) this.flights.push({ mesh, from: mesh.position.clone(), t: -1 });
  }

  /** Sends collected litter arcing into the bag. */
  collect(pieces: readonly TrashPiece[]): void {
    for (const t of pieces) {
      const mesh = this.trash.get(t.id);
      if (!mesh) continue;
      this.trash.delete(t.id);
      this.dropHop(mesh);
      this.flights.push({ mesh, from: mesh.position.clone(), t: 0 });
    }
  }

  pick(ray: THREE.Ray): Picked | null {
    return this.hit(ray)?.what ?? null;
  }

  /** The nearest item or box under a ray, and how far away it is. */
  hit(ray: THREE.Ray): { d: number; what: Picked } | null {
    this.ray.ray.copy(ray);
    let best: { d: number; what: Picked } | null = null;
    // Things on the street cannot be grabbed through the wall in front of them.
    const seen = this.state.yard && pickSurface(this.surfaces, ray.origin.toArray(), ray.direction.toArray());
    const reach = seen && seen.surface.kind !== 'floor' ? seen.distance + 0.02 : Infinity;
    const test = (v: View, what: Picked) => {
      if (!v.group.visible) return;
      v.group.updateWorldMatrix(true, true);
      const hit = this.ray.intersectObject(v.mesh, false)[0];
      if (hit && hit.distance < reach && (!best || hit.distance < best.d)) best = { d: hit.distance, what };
    };
    for (const [uid, v] of this.items) test(v, { type: 'item', uid });
    for (const [id, v] of this.boxes) test(v, { type: 'box', id });
    return best;
  }

  /** Advances animation. Returns true while anything moves. */
  update(dt: number): boolean {
    let moving = this.stale;
    this.stale = false;
    const k = 1 - Math.exp(-dt * 22);
    let shifted = moving;
    for (const [uid, v] of this.items) {
      const eased = this.ease(v, k, uid === this.held ? 0.05 : 0);
      if (this.squash(v, dt) || eased) {
        shifted = true;
        if (v.crowd) this.placeIn(v.crowd, uid, v);
      }
    }
    if (shifted) {
      moving = true;
      this.gather();
    }
    for (const v of this.boxes.values()) {
      if (this.ease(v, 1 - Math.exp(-dt * 10), 0)) moving = true;
      if (this.squash(v, dt)) moving = true;
    }
    for (let i = this.flights.length - 1; i >= 0; i--) {
      moving = true;
      const f = this.flights[i]!;
      if (f.t < 0) {
        // Hop in place (hint).
        f.t += dt * 2;
        f.mesh.position.y = f.from.y + 0.15 * Math.abs(Math.sin(f.t * Math.PI * 2));
        if (f.t >= 0) {
          f.mesh.position.copy(f.from);
          this.flights.splice(i, 1);
        }
        continue;
      }
      f.t = Math.min(1, f.t + dt * 2.4);
      f.mesh.position.lerpVectors(f.from, this.bag.position, f.t);
      f.mesh.position.y += Math.sin(f.t * Math.PI) * 0.7 + f.t * 0.35;
      f.mesh.rotation.x += dt * 9;
      f.mesh.scale.setScalar(1 - f.t * 0.6);
      if (f.t >= 1) {
        f.mesh.removeFromParent();
        this.flights.splice(i, 1);
        this.bagKick = 1;
        this.onBag();
      }
    }
    if (this.bagKick > 0) {
      this.bagKick = Math.max(0, this.bagKick - dt * 4);
      moving = true;
    }
    const full = 0.7 + 0.5 * this.state.trashProgress;
    const kick = Math.sin(this.bagKick * Math.PI) * 0.14;
    this.bag.scale.set(full * (1 + kick), full * (1 - kick), full * (1 + kick));
    const show = this.trash.size > 0 || this.flights.length > 0 || this.bagKick > 0;
    if (show !== this.bag.visible) {
      this.bag.visible = show;
      moving = true;
    }
    if (moving) this.lamps.follow(this.lit());
    return moving;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    for (const v of this.items.values()) if (v.dye) v.mesh.geometry.dispose();
    for (const m of [this.pad, this.ringMesh, this.knob]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.everyCrowd().forEach((c) => c.dispose());
    this.contact.dispose();
    this.lamps.dispose();
    this.mat.dispose();
    this.badMat.dispose();
    this.group.removeFromParent();
  }

  private everyCrowd(): Crowd[] {
    return Object.values(this.crowds).flatMap((c) => [c.casts, c.none]);
  }

  private placeIn(crowd: Crowd, uid: string, v: View): void {
    crowd.place(uid, this.m.compose(v.group.position, v.group.quaternion, v.mesh.scale));
  }

  /** Books, trinkets and rugs barely have a shadow; the patch under them does the work. */
  private casts(def: ItemDef, wall: string | null): boolean {
    return def.kind === 'wall' ? this.sunny.split(',').includes(wall!) : def.kind !== 'flat' && !(def.kind === 'small' && def.h < 0.3);
  }

  /** Puts every piece where it is drawn: on its own while in hand, else among the others. */
  private gather(): void {
    this.contact.begin();
    for (const p of this.state.placed) {
      const v = this.items.get(p.uid)!;
      const def = this.state.def(p);
      const casts = this.casts(def, v.wall);
      const alone = p.uid === this.held || p.uid === this.selected;
      const crowd = alone ? null : this.crowds[isLamp(def) ? 'lamp' : 'plain'][casts ? 'casts' : 'none'];
      v.mesh.castShadow = casts;
      if (alone && !v.group.parent) this.group.add(v.group);
      if (crowd !== v.crowd) {
        v.crowd?.remove(p.uid);
        v.crowd = crowd;
        if (crowd) {
          v.group.removeFromParent();
          crowd.add(p.uid, `${p.item}${v.dye ?? ''}`, v.mesh.geometry);
          this.placeIn(crowd, p.uid, v);
          crowd.show(p.uid, v.group.visible);
        }
      }
      if (def.kind === 'wall' || def.kind === 'flat') continue;
      // Above any rug on the floor.
      this.contact.add(this.v.set(v.group.position.x, v.pos.y + (p.on === 'floor' ? 0.024 : 0.004), v.group.position.z), v.group.quaternion, def.w, def.d, this.under(p));
    }
    this.contact.end();
  }

  /** What a piece stands on: its shadow ends where that does. */
  private under(p: Placed): Board {
    const base = this.state.find(p.on);
    if (base) {
      const { position, quaternion } = this.items.get(base.uid)!.group;
      const { w, d } = this.state.def(base);
      return { x: position.x, z: position.z, turn: 2 * Math.atan2(quaternion.y, quaternion.w), w, d };
    }
    const { width, depth } = this.state.level.room;
    const a = this.state.isOutside(p.x, p.y) ? this.state.yard! : { x0: 0, x1: width, y0: 0, y1: depth };
    const at = this.floorPoint((a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, 0);
    return { x: at.x, z: at.z, turn: 0, w: a.x1 - a.x0, d: a.y1 - a.y0 };
  }

  private dropHop(mesh: THREE.Mesh): void {
    const i = this.flights.findIndex((f) => f.mesh === mesh);
    if (i >= 0) this.flights.splice(i, 1);
  }

  private target(p: Placed, v: View): void {
    const wall = this.surfaces.find((s) => s.kind === 'wall' && s.id === p.on);
    if (wall) {
      const u = new THREE.Vector3(...wall.u);
      const up = new THREE.Vector3(...wall.v);
      const n = new THREE.Vector3(...wall.normal);
      v.pos.set(...wall.origin).addScaledVector(u, p.x).addScaledVector(up, p.y).addScaledVector(n, 0.004);
      v.quat.setFromRotationMatrix(this.m.makeBasis(u, up, n));
      if (v.wall !== wall.id) {
        // Never swing through the room from one wall to the next.
        v.wall = wall.id;
        this.snapTo(v);
        if (v.crowd) this.placeIn(v.crowd, p.uid, v); // no way left to go, so nothing else would move it
      }
      return;
    }
    v.wall = null;
    const at = this.state.stand(p);
    v.pos.copy(this.floorPoint(at.x, at.y, at.height));
    v.quat.setFromAxisAngle(this.v.set(0, 1, 0), at.rot);
  }

  private recolor(p: Placed, v: View): void {
    if (v.dye === p.color) return;
    v.crowd?.remove(p.uid); // comes back in its new colour
    v.crowd = null;
    if (v.dye) v.mesh.geometry.dispose();
    const plain = this.geometries.get(p.item)!;
    v.mesh.geometry = p.color ? dyeGeometry(plain, p.color) : plain;
    v.dye = p.color;
  }

  private snapTo(v: View): void {
    v.group.position.copy(v.pos);
    v.group.quaternion.copy(v.quat);
  }

  private ease(v: View, k: number, lift: number): boolean {
    this.v.copy(v.pos);
    if (v.wall === null) this.v.y += lift;
    const far = v.group.position.distanceToSquared(this.v) > 1e-7 || v.group.quaternion.angleTo(v.quat) > 1e-3;
    if (!far) return false;
    v.group.position.lerp(this.v, k);
    v.group.quaternion.slerp(v.quat, k);
    return true;
  }

  private squash(v: View, dt: number): boolean {
    if (v.bounce < 0) return false;
    v.bounce += dt;
    const t = v.bounce / BOUNCE;
    if (t >= 1) {
      v.bounce = -1;
      v.mesh.scale.setScalar(1);
      return true;
    }
    const a = Math.sin(t * Math.PI * 3) * 0.16 * (1 - t);
    v.mesh.scale.set(1 + a, 1 - a, 1 + a);
    return true;
  }

  private showPad(p: Placed | undefined, ok: boolean): void {
    this.pad.visible = p !== undefined;
    if (!p) return;
    const def = this.state.def(p);
    const wall = this.surfaces.find((s) => s.kind === 'wall' && s.id === p.on);
    this.pad.material.color.set(ok ? '#7cc36a' : '#e0523a');
    this.pad.scale.set(def.w + 0.08, (wall ? def.h : def.d) + 0.08, 1);
    if (wall) {
      const n = new THREE.Vector3(...wall.normal);
      this.pad.position.set(...wall.origin).addScaledVector(new THREE.Vector3(...wall.u), p.x).addScaledVector(new THREE.Vector3(...wall.v), p.y).addScaledVector(n, 0.012);
      this.pad.quaternion.setFromRotationMatrix(this.m.makeBasis(new THREE.Vector3(...wall.u), new THREE.Vector3(...wall.v), n));
    } else {
      const at = this.state.stand(p);
      this.pad.position.copy(this.floorPoint(at.x, at.y, at.height + 0.012));
      this.pad.rotation.set(-Math.PI / 2, 0, at.rot);
    }
  }

  private showRing(p: Placed | undefined): void {
    const def = p && this.state.def(p);
    this.ring.visible = def !== undefined && def.kind !== 'wall';
    if (!p || !def || def.kind === 'wall') return;
    const at = this.state.stand(p);
    const r = ItemsView.ringRadius(def.w, def.d);
    this.ring.position.copy(this.floorPoint(at.x, at.y, at.height + 0.02));
    this.ring.rotation.y = at.rot;
    this.ringMesh.scale.set(r, 1, r);
    this.knob.position.set(0, 0.001, r * 0.98);
  }

  private floorPoint(x: number, y: number, height: number): THREE.Vector3 {
    const { width: W, depth: D } = this.state.level.room;
    return new THREE.Vector3(x - W / 2, height, D / 2 - y);
  }

  private trashMesh(t: TrashPiece): THREE.Mesh {
    const kind = t.kind % TRASH_KINDS;
    const mesh = this.mesh(`trash${kind}`, () => trashGeometry(kind));
    mesh.position.copy(this.floorPoint(t.x, t.y, 0));
    mesh.rotation.y = t.rot;
    this.group.add(mesh);
    return mesh;
  }

  private mesh(key: string, make: () => THREE.BufferGeometry): THREE.Mesh {
    let g = this.geometries.get(key);
    if (!g) this.geometries.set(key, (g = make()));
    const mesh = new THREE.Mesh(g, this.mat);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  /** Models the boxes before they come, so the delivery does not hold up the picture. */
  expectBoxes(): void {
    if (!this.geometries.has('box')) this.geometries.set('box', boxGeometry());
  }

  private view(key: string, make: () => THREE.BufferGeometry): View {
    const group = new THREE.Group();
    const mesh = this.mesh(key, make);
    group.add(mesh);
    this.group.add(group);
    return { group, mesh, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), wall: null, bounce: -1, dye: undefined, crowd: null };
  }

  private prune(map: Map<string, View>, keep: ReadonlySet<string>): void {
    for (const [id, v] of map)
      if (!keep.has(id)) {
        v.crowd?.remove(id);
        if (v.dye) v.mesh.geometry.dispose();
        v.group.removeFromParent();
        map.delete(id);
      }
  }
}
