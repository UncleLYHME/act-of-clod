import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { Primaries } from './primaries.ts'
import { LOOK } from '../../gfx/surface.ts'

const WHITE = 0xfff8e9, SILVER = 0xb6c1ca, FEET = 0xe58d4a
const GOLD = 0xffb72c
const { sin, cos } = Math

export const BODY = .185

/** A short-legged, long-winged harbour gull. Local forward is +Z. */
export class Gull extends THREE.Group {
  private readonly head = prototype('gull-head', b => {
    b.gem(.087, 2, 0, .026, .046, WHITE, LOOK.matte, { s: [.852, 1.068, 1.13] })
    b.cyl(.009, .03, .147, 0, .018, .166, GOLD, LOOK.gloss, 8, { rx: 1.692 })
    b.gem(.013, 1, 0, .002, .218, 0xed5b32, LOOK.gloss)
    for (const e of [-1, 1]) {
      b.gem(.017, 1, .064 * e, .045, .085, GOLD, LOOK.paint)
      b.gem(.012, 1, .074 * e, .045, .093, 0x1c2130, LOOK.gloss)
    }
  })
  private readonly legs = prototype('gull-legs', b => {
    for (const e of [-1, 1]) {
      b.cyl(.011, .008, .121, e * .043, -.064, -.015, FEET, LOOK.paint, 6)
      b.gem(.032, 1, e * .046, -.117, .008, FEET, LOOK.paint, { s: [1, .29, 1.67], ry: e * .2 })
    }
  })
  private readonly wings = new Primaries()

  constructor() {
    super()
    this.add(prototype('gull-body', b => {
      b.gem(.112, 2, 0, 0, 0, WHITE, LOOK.matte, { s: [1, .93, 1.93], rx: -.121 })
      b.gem(.091, 1, 0, .062, .119, WHITE, LOOK.matte, { s: [.917, 1.262, 1], rx: .23 })
      b.gem(.088, 1, 0, .041, -.017, SILVER, LOOK.matte, { s: [1.17, .74, 2.29] })
      for (let j = -2; j <= 2; j++) b.gem(.108, 1, j * .031, -.016, -.216, WHITE, LOOK.matte, { s: [.298, .139, 1], ry: -.143 * j })
    }), this.head, this.legs)
    this.legs.position.y = -.06
    this.add(this.wings)
  }

  pose(t: number, open: number, power: number, phase: number, bank: number, climb: number): void {
    const flap = .193 + .895 * power * sin(phase), flex = .197 + 1.071 * power * sin(phase - .776)
    this.rotation.x = -.24 * climb - open * power * .063 * sin(phase - .47)
    this.rotation.z = bank * open
    this.legs.rotation.x = open * 1.352
    this.legs.position.y = -.06 + .019 * open
    this.head.position.set(0, .111 - .071 * open, .123 + .044 * open)
    this.head.rotation.x = -.75 * this.rotation.x + .121 * open + .133 * sin(t * 2.1)
    this.head.rotation.y = .69 * sin(t * 1.74) * (1 - open) - bank * .43
    this.wings.move(open, flap, flex, power * cos(phase))
  }
}
