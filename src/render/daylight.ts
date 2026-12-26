import * as THREE from 'three';
import type { LevelDef } from '../core/room';
import type { TimeOfDay } from '../core/save';

/** Everything about the light that changes with the time of day. */
export interface Light {
  background: THREE.Color;
  sun: THREE.Color;
  sunPower: number;
  sunAt: THREE.Vector3;
  /** Soft light from above and below. */
  above: THREE.Color;
  below: THREE.Color;
  fill: number;
  /** What shows through the windows. */
  sky: THREE.Color;
  /** How brightly lamps burn, 0..1. */
  lamps: number;
}

const c = (hex: string) => new THREE.Color(hex);

export function lightAt(time: TimeOfDay, look: LevelDef['look']): Light {
  if (time === 'dusk')
    return {
      background: c(look.background).lerp(c('#e79a72'), 0.55), sun: c('#ff9d5c'), sunPower: 2.9, sunAt: new THREE.Vector3(6.4, 4, 3.4),
      above: c('#ffd2bd'), below: c(look.ground).lerp(c('#a86a5c'), 0.5), fill: 1.35, sky: c('#ffb27a'), lamps: 0.65,
    };
  if (time === 'night')
    return {
      background: c(look.background).lerp(c('#26305a'), 0.97), sun: c('#a9bdff'), sunPower: 0.7, sunAt: new THREE.Vector3(-2.5, 7, 5),
      above: c('#8c9bd6'), below: c('#43395c'), fill: 1.25, sky: c('#1b2750'), lamps: 1,
    };
  return {
    background: c(look.background), sun: c(look.sun), sunPower: look.sunPower, sunAt: new THREE.Vector3(3.5, 7, 4.5),
    above: c('#ffffff'), below: c(look.ground), fill: 2.1, sky: c('#bfe3ee'), lamps: 0,
  };
}

/** `out` = the light `k` of the way from `a` to `b`. */
export function blend(out: Light, a: Light, b: Light, k: number): Light {
  for (const key of ['background', 'sun', 'above', 'below', 'sky'] as const) out[key].lerpColors(a[key], b[key], k);
  for (const key of ['sunPower', 'fill', 'lamps'] as const) out[key] = a[key] + (b[key] - a[key]) * k;
  out.sunAt.lerpVectors(a.sunAt, b.sunAt, k);
  return out;
}
