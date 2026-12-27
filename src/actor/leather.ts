import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { cut } from './clothing.ts'
import type { Outfit } from './outfits.ts'

/** Keep the bottom of the sole at the contact point used by gait and
 * stance. A raised heel counter blends into a low rounded toe. */
export function shoe(o: Outfit): THREE.Mesh {
  const b = new Batch(), dark = new THREE.Color(o.shoes).multiplyScalar(.28)
  const welt = o.torso === 'office' ? 0xb37542 : o.torso === 'dummy' ? 0x636375 : 0xeee4d0
  b.put(cut([
    [-.071, 0, .05, .05], [-.071, .079, -.107, .207], [-.066, .0825, -.11, .21],
    [-.042, .0825, -.11, .21], [-.039, .075, -.105, .2],
  ]), dark, LOOK.rubber)
  b.put(cut([[-.046, .0825, -.11, .21], [-.039, .0825, -.11, .21],
    [-.036, .08, -.106, .206]]), welt, LOOK.matte)
  b.put(cut([
    [-.042, .081, -.108, .208], [-.008, .082, -.105, .206], [.021, .079, -.1, .184],
    [.032, .078, -.095, .135], [.06, .073, -.091, .095], [.085, .07, -.09, .07],
    [.088, .064, -.081, .063], [.073, .05, -.066, .049], [.068, 0, 0, 0],
  ]), o.shoes, LOOK.gloss)
  b.box(.023, .105, .012, 0, .022, -.097, dark, LOOK.paint, .005, { rx: .14 })
  b.box(.024, .016, .013, 0, .069, -.091, welt, LOOK.paint, .005)
  for (let i = 0; i < 3; i++) {
    const z = .066 + .022 * i, y = .075 - .015 * i
    b.pipe([[-.045, y - .019, z], [0, y, z], [.045, y - .019, z]], .006, 0xf2e4ce, LOOK.matte, 6)
  }
  return b.mesh()
}

/** Hard leather case. The handle passes through the centre of the grip.
 * Keep the trim inside the envelope used to roll it onto the floor. */
export function briefcase(): { body: THREE.Mesh; handle: THREE.Mesh } {
  const b = new Batch(), leather = 0x904e27, trim = 0x4c281d, brass = 0xf3b950
  b.box(.117, .328, .456, 0, -.27, 0, leather, LOOK.paint, .024)
  b.box(.125, .09, .46, 0, -.152, 0, 0x9f5831, LOOK.paint, .017)
  b.box(.127, .016, .46, 0, -.197, 0, trim, LOOK.paint, .007)
  b.box(.13, .036, .072, 0, -.269, 0, brass, LOOK.metal, .006)
  const loop = new Batch()
  loop.pipe([[0, -.115, -.081], [0, -.022, -.069], [0, -.022, .069], [0, -.115, .081]], .015, trim, LOOK.paint, 12)
  for (const s of [-1, 1]) {
    b.box(.037, .014, .047, 0, -.106, s * .08, brass, LOOK.metal, .005)
    b.box(.132, .057, .04, 0, -.182, s * .14, brass, LOOK.metal, .006)
    b.box(.134, .007, .027, 0, -.19, s * .14, trim, LOOK.paint, 0)
    b.box(.113, .044, .048, 0, -.412, s * .204, trim, LOOK.paint, .009)
    b.box(.123, .22, .021, 0, -.312, s * .171, 0x71381c, LOOK.paint, .005)
  }
  const body = b.mesh(), handle = loop.mesh()
  body.add(handle)
  return { body, handle }
}

/** Curled fingers meet the handle on the other side of the palm. */
export function grip(o: Outfit): THREE.Mesh {
  const b = new Batch(), c = o.gloves ?? o.skin
  b.ball(.065, 0, 0, 0, c, LOOK.matte, { s: [.74, .96, 1.06] })
  for (let i = 0; i < 4; i++) {
    b.ball(.019, .018, -.053 + .003 * Math.abs(1.3 - i), .045 - .03 * i, c, LOOK.matte, { s: [1.45, 1.13, 1] })
  }
  b.ball(.024, .036, -.026, .037, c, LOOK.matte, { s: [.88, 1.24, 1.53], rx: -.61 })
  return b.mesh()
}
