import * as THREE from 'three'
import { type Batch, prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const ink = 0x162330
export const STOCK = [
  { name: 'SALMON', skin: 0x719daa, fin: 0x365463, flesh: 0xf28968, bar: 0xb73c2b },
  { name: 'RED MULLET', skin: 0xee886b, fin: 0xb1392c, flesh: 0xf9b490, bar: 0x157673 },
  { name: 'MACKEREL', skin: 0x87c5bb, fin: 0x254a62, flesh: 0xe3a285, bar: 0x286491 },
] as const
type Kind = typeof STOCK[number]

/** The head points towards +X. The lateral line follows the change
 * from a dark back to a silver belly. */
export function fish(b: Batch, kind: Kind, whole = true, gold = false): void {
  const skin = gold ? 0xffb328 : kind.skin, fin = gold ? 0xd17a11 : kind.fin
  const belly = gold ? 0xffdf76 : 0xeee5cf, turn = { rz: -Math.PI / 2, s: [1, 1, .72] as const }
  b.spin([[0, -.298], [.03, -.298], [.078, -.12], [.105, .063], [.1, .17], [.076, .264],
    [.033, .358], [0, .36]], 0, 0, 0, skin, LOOK.gloss, 12, turn)
  b.gem(.071, 2, .047, -.046, 0, belly, LOOK.gloss, { s: [3.96, .96, .93] })
  b.gem(.053, 1, -.017, .108, 0, fin, LOOK.gloss, { s: [2.09, 1.04, .29], rz: .24 })
  for (const e of [-1, 1]) {
    b.gem(.04, 1, .091, -.015, e * .07, fin, LOOK.gloss, { s: [2.14, .62, .28], rz: .38 })
    b.gem(.029, 1, .265, .025, e * .049, 0xfff3b8, LOOK.gloss, { s: [1, 1, .55] })
    b.gem(.019, 1, .268, .025, e * .059, ink, LOOK.gloss, { s: [1, 1, .66] })
    for (let i = 0; i < 5; i++) {
      const y = i < 2 ? .03 : .049
      b.gem(.011, 0, -.144 + i * .075, y, e * (.05 + .004 * i), fin, LOOK.gloss, { s: [.96, 2.22, .8], rz: -.41 })
    }
  }
  b.box(.062, .007, .053, .337, -.011, 0, ink, LOOK.matte, 0)
  if (whole) b.at(-.262, 0, 0, 0, () => fins(b, fin))
}

function fins(b: Batch, fin: number): void {
  for (const e of [-1, 1]) {
    b.gem(.052, 1, -.068, .041 * e, 0, fin, LOOK.gloss, { s: [2.15, .66, .21], rz: -.65 * e })
  }
}

export function catchOfDay(kind: Kind): { object: THREE.Group; tail: THREE.Mesh } {
  const object = new THREE.Group()
  const tail = prototype('forked-tail' + kind.fin, b => fins(b, kind.fin))
  tail.position.x = -.262
  object.userData.stir = 0
  object.add(prototype('fish' + kind.name, b => fish(b, kind, false)), tail)
  return { object, tail }
}
