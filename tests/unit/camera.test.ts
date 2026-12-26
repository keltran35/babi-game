import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CameraRig } from '../../src/render/cameraRig';

const room = { width: 5, depth: 5, height: 3.4 };
const make = () => {
  const camera = new THREE.PerspectiveCamera(30, 1.4, 0.1, 60);
  const rig = new CameraRig(camera, room);
  const settle = () => { for (let i = 0; i < 400 && rig.update(0.016); i++); };
  return { camera, rig, settle };
};
const looksAt = (camera: THREE.Camera) => new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);

describe('camera', () => {
  it('never sinks below the floor, however low the player tilts and pinches', () => {
    const { camera, rig, settle } = make();
    rig.drag(0, -2000, 1);
    settle();
    for (let i = 0; i < 40; i++) {
      rig.drag(0, 0, 1.2, { x: 0, y: -1 });
      settle();
      expect(camera.position.y).toBeGreaterThan(0.3);
    }
  });

  it('comes back to the middle of the room when zoomed out', () => {
    const { camera, rig, settle } = make();
    const start = camera.position.clone();
    for (let i = 0; i < 10; i++) rig.drag(0, 0, 1.1, { x: 0.8, y: 0.3 });
    settle();
    expect(looksAt(camera).angleTo(start.clone().sub(new THREE.Vector3(0, room.height * 0.34, 0)).negate())).toBeLessThan(0.01); // same direction, moved sideways
    expect(camera.position.x).not.toBeCloseTo(0, 1);
    for (let i = 0; i < 10; i++) rig.drag(0, 0, 1 / 1.1, { x: -0.5, y: 0.2 });
    settle();
    expect(camera.position.distanceTo(start)).toBeLessThan(0.05);
  });
});
