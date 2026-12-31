import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import { barrel } from '../bangs.ts'
import { beacon } from '../city/beacon.ts'
import type { Site } from '../context.ts'
import { original, type Forecourt } from './locations.ts'
import { board } from '../signage.ts'
import { Hoses } from './hose.ts'
import { Pocket } from './pocket.ts'
import { Pump } from './pump.ts'
import { FuelTrail } from './trail.ts'

const RED = 0xcf3a2f, CREAM = 0xffefce, YELLOW = 0xffc83e

/** Each half of the canopy can come down independently. */
function roof(s: Site, x: number, z: number, place: Forecourt): Thing {
  const { tower } = place
  const shapes: Shape[] = [
    { kind: 'box', half: [3.55, .3, 4] }, { kind: 'post', r: .18, h: 4.6, at: [0, -2.5, 0] },
  ]
  if (tower !== undefined) {
    const rise = [4.8, 2.6, 1.55] as const
    const half = rise[tower] / 2
    shapes.push({ kind: 'box', half: [.79, half, .78], at: [0, .26 + half, 0] })
  }
  const slab = prototype('canopy-' + (tower ?? 'west'), b => {
    if (tower !== undefined) b.at(0, .26, 0, 0, () => beacon(b, tower))
    b.box(7.1, .52, 8, 0, 0, 0, CREAM, LOOK.paint, .081)
      .box(7.19, .383, 8.1, 0, .046, 0, RED, LOOK.paint, .072)
      .box(7.18, .07, 8.08, 0, -.131, 0, YELLOW, LOOK.paint, .02)
      .cyl(.18, .18, 4.65, 0, -2.49, 0, 0xc2c1ba, LOOK.metal, 14)
      .cyl(.23, .24, 1.06, 0, -4.31, 0, RED, LOOK.paint, 14)
      .cyl(.244, .244, .12, 0, -3.93, 0, YELLOW, LOOK.paint, 14)
    for (const e of [-1, 1]) {
      b.box(.286, .063, 5.4, e * 1.84, -.277, 0, 0x594f55, LOOK.metal, .026)
      for (const k of [-1, 1]) b.box(.225, .061, 2.52, e * 1.84, -.312, k * 1.33, 0xfff2cb, LOOK.glow, .024)
    }
  })
  for (const e of [-1, 1]) {
    const fascia = sign(['P E T R O L'], 2.36, .32, { bg: '#cf3a2f', ink: '#fff4d6', backlit: true })
    fascia.position.set(0, .067, e * 4.055)
    if (e < 0) fascia.rotation.y = Math.PI
    slab.add(fascia)
  }
  return s.add({
    name: 'Forecourt roof', cover: 'building', value: 900, nature: 'bolted', at: [x, 4.86 + place.floor, z], mass: 130, grip: 420,
    bounce: .3, shapes,
    debris: { bit: 'crumb', color: [RED, CREAM], n: 24 }, object: slab,
  })
}

/** The centre lane works in either direction. Flat markings only,
 * so there's no physical bump across the pavement into the bay. */
export class Station {
  readonly pumps: Pump[] = []
  readonly trail: FuelTrail
  readonly pocket: Pocket
  private readonly hoses = new Hoses()

  readonly place: Forecourt
  private readonly roofs: Thing[] = []

  constructor(s: Site, place = original, pocket = new Pocket(s.scene)) {
    this.place = place
    this.trail = new FuelTrail(s, place)
    this.pocket = pocket
    const { x, z, floor } = place, b = s.scenery, y = floor + .017
    const { compact } = place
    if (place !== original) {
      b.box(compact ? 14.98 : 19.07, .04, compact ? 16.48 : 19.38, x, -.015, z, 0x938e90, LOOK.asphalt, 0)
      // Run the paving under the footpath, even on a double block.
      const length = (place.drive ?? 18) - 11
      for (const e of [-1, 1])
        b.box(4.97, .012, length, x, .001, z + e * (6.25 + length / 2), 0x908a8c, LOOK.asphalt, 0)
    }
    b.box(compact ? 14.8 : 17, .09, 13, x, y - .05, z, 0x88828a, LOOK.asphalt, 0)
    for (const e of [-1, 1]) {
      const island = x + e * 3.6
      b.box(.096, .006, 9.7, x + e * 1.74, y, z, CREAM, LOOK.paint, 0)
        .box(1.72, .01, 6.94, island, y, z, 0x625b64, LOOK.asphalt, .003)
      for (const k of [-1, 1]) {
        b.box(.55, .007, .106, x + e * 1.52, y, z + k * 4.8, CREAM, LOOK.paint, 0)
          .box(.064, .01, 6.94, island + k * .862, y, z, YELLOW, LOOK.paint, 0)
          .box(1.73, .008, .068, island, y, z + k * 3.46, YELLOW, LOOK.paint, 0)
          .box(.136, .008, 1.02, x + e * .396, y, z + k * 5.57, CREAM, LOOK.paint, 0, { ry: e * k * .91 })
      }
      this.roofs.push(roof(s, island, z, place))
      for (const k of [-1, 1]) {
        const number = (k > 0 ? 1 : 3) + (e > 0 ? 1 : 0)
        this.pumps.push(new Pump(s, number, island, z + k * 2.2, -e, this.trail))
      }
    }
    board(s, { name: place === original ? 'Petrol prices' : place.name, lines: [place.name.toUpperCase(), 'NO SMOKING, NO FALLING'],
      w: 5.4, h: 1.7, bg: '#cf3a2f', ink: '#fff2d0', at: [x - (compact ? 4.7 : 6), 3.06 + floor, z + 6.4], legs: 2.2 })
    for (const [dx, dz] of [[-6.6, -4.4], [-5.8, -4.9], [6.8, 4]] as const) barrel(s, [x + dx, z + dz], floor)
    this.hoses.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 1, z), 12)
    this.hoses.count = 0
    s.scene.add(this.hoses)
  }

  underCover(p: THREE.Vector3) {
    if (p.y > this.place.floor + 4.56 || Math.abs(p.z - this.place.z) > 4) return false
    return this.roofs.some(o => o.state === 'home' && Math.abs(p.x - o.home.p.x) <= 3.61)
  }

  get open(): boolean { return this.pumps.some(p => p.intact && !p.leak.active) }

  step(h: number): void {
    for (const p of this.pumps) p.step(h)
    this.trail.step(h)
  }

  draw(dt: number): void {
    this.trail.draw()
    if (!this.pumps.some(p => p.dirty || p.held)) return
    this.hoses.count = 0
    for (const pump of this.pumps) {
      pump.dirty = false
      if (!pump.intact) continue
      pump.draw(dt)
      this.hoses.span(pump.outlet, pump.nozzle, pump.side, this.trail.paving, pump.leak.active ? pump.leak.end : undefined)
    }
    this.hoses.instanceMatrix.needsUpdate = true
  }
}
