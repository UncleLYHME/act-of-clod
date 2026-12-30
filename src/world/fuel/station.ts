import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import { barrel } from '../bangs.ts'
import type { Site } from '../context.ts'
import { KERB } from '../ground.ts'
import { PETROL } from '../layout.ts'
import { board } from '../signage.ts'
import { Hoses } from './hose.ts'
import { Pocket } from './pocket.ts'
import { Pump } from './pump.ts'
import { FuelTrail } from './trail.ts'

const RED = 0xcf3a2f, CREAM = 0xffefce, YELLOW = 0xffc83e

/** Each half of the canopy can come down independently. */
function roof(s: Site, x: number, z: number): void {
  const slab = prototype('canopy', b => {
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
  s.add({
    name: 'Forecourt roof', cover: 'building', value: 900, nature: 'bolted', at: [x, 5, z], mass: 130, grip: 420,
    bounce: .3, shapes: [{ kind: 'box', half: [3.55, .3, 4] }, { kind: 'post', r: .18, h: 4.6, at: [0, -2.5, 0] }],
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

  constructor(s: Site) {
    this.trail = new FuelTrail(s)
    this.pocket = new Pocket(s.scene)
    const { x, z } = PETROL, b = s.scenery, y = KERB + .017
    b.box(17, .09, 13, x, y - .05, z, 0x88828a, LOOK.asphalt, 0)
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
      roof(s, island, z)
      for (const k of [-1, 1]) {
        const number = (k > 0 ? 1 : 3) + (e > 0 ? 1 : 0)
        this.pumps.push(new Pump(s, number, island, z + k * 2.2, -e))
      }
    }
    board(s, { name: 'Petrol prices', lines: ['PUMP & CIRCUMSTANCE', 'NO SMOKING, NO FALLING'],
      w: 5.4, h: 1.7, bg: '#cf3a2f', ink: '#fff2d0', at: [x - 6, 3.2, z + 6.4], legs: 2.2 })
    for (const [dx, dz] of [[-6.6, -4.4], [-5.8, -4.9], [6.8, 4]] as const) barrel(s, [x + dx, z + dz])
    this.hoses.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 1, z), 12)
    this.hoses.count = 0
    s.scene.add(this.hoses)
  }

  get open(): boolean { return this.pumps.some(p => p.intact && !p.leak.active) }

  step(h: number): void {
    for (const p of this.pumps) p.step(h, this.trail)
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
      this.hoses.span(pump.outlet, pump.nozzle, pump.side, pump.leak.active ? pump.leak.end : undefined)
    }
    this.hoses.instanceMatrix.needsUpdate = true
  }
}
