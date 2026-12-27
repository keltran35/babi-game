import * as THREE from 'three';

const BLUR = 0.09; // metres past the footprint

/** A flat top or floor, seen from above. */
export interface Board {
  x: number;
  z: number;
  turn: number;
  w: number;
  d: number;
}

/** The soft dark patch where things touch what they stand on; without it they seem to float. */
export class ContactShadows {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private size = 64;
  private used = 0;
  private readonly plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 aBoard; // middle, then half the size
      attribute float aTurn;
      varying vec2 vAt;
      varying vec2 vHalf;
      varying vec2 vOn;
      varying vec2 vBoard;
      void main() {
        vec4 world = instanceMatrix * vec4(position, 1.0);
        vec2 off = world.xz - aBoard.xy;
        float c = cos(aTurn), s = sin(aTurn);
        vOn = vec2(off.x * c - off.y * s, off.x * s + off.y * c);
        vBoard = aBoard.zw;
        vec2 size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz));
        vAt = position.xz * size;
        vHalf = size * 0.5 - ${BLUR.toFixed(3)};
        gl_Position = projectionMatrix * modelViewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying vec2 vHalf;
      varying vec2 vOn;
      varying vec2 vBoard;
      void main() {
        if (abs(vOn.x) > vBoard.x || abs(vOn.y) > vBoard.y) discard; // no shadow on thin air
        float d = length(max(abs(vAt) - vHalf, 0.0)) / ${BLUR.toFixed(3)};
        float k = 1.0 - min(1.0, d);
        gl_FragColor = vec4(0.13, 0.08, 0.05, 0.34 * k * k);
      }`,
  });
  private readonly m = new THREE.Matrix4();
  private readonly scale = new THREE.Vector3();

  constructor() {
    this.mesh = this.make();
  }

  begin(): void {
    this.used = 0;
  }

  add(at: THREE.Vector3, turn: THREE.Quaternion, w: number, d: number, on: Board): void {
    if (this.used === this.size) {
      const old = this.mesh;
      this.size *= 2;
      this.mesh = this.make();
      this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      for (const name of ['aBoard', 'aTurn']) this.mesh.geometry.getAttribute(name).array.set(old.geometry.getAttribute(name).array);
      old.removeFromParent();
      old.geometry.dispose();
      old.dispose();
    }
    this.mesh.geometry.getAttribute('aBoard').setXYZW(this.used, on.x, on.z, on.w / 2, on.d / 2);
    this.mesh.geometry.getAttribute('aTurn').setX(this.used, on.turn);
    this.mesh.setMatrixAt(this.used++, this.m.compose(at, turn, this.scale.set(w + BLUR * 2, 1, d + BLUR * 2)));
  }

  end(): void {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const name of ['aBoard', 'aTurn']) this.mesh.geometry.getAttribute(name).needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.plane.dispose();
    this.material.dispose();
  }

  private make(): THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const shape: THREE.BufferGeometry = new THREE.BufferGeometry().copy(this.plane);
    shape.setAttribute('aBoard', new THREE.InstancedBufferAttribute(new Float32Array(this.size * 4), 4));
    shape.setAttribute('aTurn', new THREE.InstancedBufferAttribute(new Float32Array(this.size), 1));
    const mesh = new THREE.InstancedMesh(shape, this.material, this.size);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }
}
