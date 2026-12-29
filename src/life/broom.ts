import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Limbs } from './crowd.ts'

const low = { arm: .31, elbow: .911, out: -.46 }
const high = { arm: 1.23, elbow: 1.866, out: 1.35 }
const centre = new THREE.Vector3(-.272, -.29, 0)

/** Same two hinges and shoulder turn as the crowd vertex shader.
 * Build the brush in the low hand's frame, through both fists. */
function palm(side: number, grip: typeof low) {
  const { arm, elbow, out } = grip
  const x = side * (.057 + .045 * .15)
  const y = -.24 * Math.cos(arm) - .25 * Math.cos(arm + elbow)
  const z = .24 * Math.sin(arm) + .25 * Math.sin(arm + elbow)
  return new THREE.Vector3(.215 * side + x * Math.cos(out) - y * Math.sin(side * out),
    .2 + x * Math.sin(side * out) + y * Math.cos(out), z)
}

export function broom(b: Batch): void {
  const fist = palm(-1, low), axis = palm(1, high).sub(fist).normalize()
  const undo = new THREE.Quaternion().setFromEuler(new THREE.Euler(-low.arm - low.elbow, 0, -low.out, 'ZXY')).invert()
  const point = (v: THREE.Vector3) => v.sub(fist).applyQuaternion(undo).add(centre).toArray()
  const turn = (q: THREE.Quaternion) => {
    const { x: rx, y: ry, z: rz } = new THREE.Euler().setFromQuaternion(q)
    return { rx, ry, rz }
  }
  const level = turn(undo), y = -.74, reach = (fist.y - y) / axis.y
  const brush = fist.clone().addScaledVector(axis, -reach)
  const wood = turn(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis).premultiply(undo))
  const along = (d: number) => point(fist.clone().addScaledVector(axis, d))
  b.cyl(.021, .023, reach + .559, ...along((.559 - reach) / 2), 0xc5824e, LOOK.wood, 9, wood)
    .cyl(.027, .026, .134, ...along(.491), 0x354e64, LOOK.rubber, 9, wood)
    .cyl(.032, .043, .104, ...along(.054 - reach), 0x485767, LOOK.metal, 9, wood)
    .box(.176, .058, .51, ...point(brush.clone()), 0xb84732, LOOK.paint, .013, level)
  // Bristles flex a little wider than the ferrule.
  for (let j = -4; j <= 4; j++) {
    const pos = brush.clone().add(new THREE.Vector3(0, -.069, j * .056))
    b.box(.162, .088, .051, ...point(pos), j % 2 ? 0xe0aa58 : 0xf2c369, LOOK.matte, .002, level)
  }
}

export function sweep(l: Limbs, t: number): void {
  const push = Math.sin(t * 3.44)
  l.armR = low.arm
  l.elbowR = low.elbow
  l.outR = low.out
  l.armL = high.arm
  l.elbowL = high.elbow
  l.outL = high.out
  l.waist = .357 + push * .495
  l.nod = .416
  l.turn = -.212 + .117 * Math.cos(t * 3.44)
}

export function carryBroom(l: Limbs): void {
  l.armR = low.arm + .342
  l.elbowR = low.elbow
  l.outR = low.out + .093
}
