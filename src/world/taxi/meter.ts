import * as THREE from 'three'
import { type Batch, prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Axles } from '../axles.ts'
import { carPart, distance } from '../cars/views.ts'
import { letter } from '../plates.ts'

const INK = 0x192333, SUN = 0xffb113, RIM = 0xbdb9a8
const LED = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f]

/** One face for the passenger and one for the person behind the cab. */
function lantern(b: Batch, lit: boolean): void {
  b.box(.802, .207, .256, 0, 1.21, -.31, lit ? SUN : 0x9a692b, lit ? LOOK.glow : LOOK.paint, .042)
  if (distance(b) === 2) return
  for (const end of [-1, 1]) {
    b.at(0, 1.21, -.31 + end * .13, end === 1 ? 0 : Math.PI, () => {
      for (const [i, ch] of Array.from('TAXI').entries()) {
        b.put(letter(ch), INK, LOOK.matte, (i - 1.5) * .106, 0, .002, { s: .0115 })
      }
      for (const e of [-1, 1]) for (let i = 0; i < 3; i++) {
        b.box(.039, .039, .004, e * (.254 + i * .039), i === 1 ? .0195 : -.0195, 0, INK, LOOK.paint, 0)
      }
    })
  }
}

function unit(b: Batch): void {
  b.box(.228, .022, .09, 0, -.052, 0, INK, LOOK.rubber, .009)
  b.box(.238, .098, .078, 0, 0, 0, 0x333545, LOOK.matte, .013)
  b.box(.222, .083, .012, 0, 0, .038, RIM, LOOK.metal, .005)
  b.box(.216, .077, .011, 0, 0, .041, 0x141826, LOOK.rubber, .005)
  b.box(.202, .048, .006, 0, .01, .046, 0x250e1a, LOOK.gloss, .003)
  b.put(letter('S'), SUN, LOOK.glow, -.078, .01, .051, { s: .0022 })
  b.box(.002, .035, .002, -.078, .01, .051, SUN, LOOK.glow, 0)
  for (const [i, color] of [0xcf3543, 0xe26e3d, 0xffc03d, 0x3ab39a].entries()) {
    b.cyl(.007, .008, .011, .002 + i * .028, -.025, .048, color, LOOK.gloss, 12, { rx: Math.PI / 2 })
  }
  for (const [i, ch] of Array.from('FARE').entries()) {
    b.put(letter(ch), 0xf9eeda, LOOK.paint, -.086 + .014 * i, -.025, .048, { s: .00135 })
  }
}

/** The fare window is built once. Switch the bars, never the geometry,
 * when the meter ticks over. Passing cabs only need the roof light. */
export class Taximeter {
  private readonly car: Axles
  private readonly free = carPart('taxi light', b => lantern(b, true))
  private readonly busy = carPart('taxi shade', b => lantern(b, false))
  private readonly digits: THREE.Mesh[][] = []
  private reading: number | null = null

  constructor(car: Axles) {
    this.car = car
    this.busy.visible = false
    car.roof = 1.314
    car.chassis.add(this.free, this.busy, carPart('taxi socket', b => {
      b.box(.849, .048, .282, 0, 1.104, -.31, INK, LOOK.rubber, .019)
      b.box(.788, .012, .283, 0, 1.107, -.31, RIM, LOOK.metal, .005)
    }))
  }

  fit(fascia: THREE.Group): void {
    const box = prototype('taximeter', unit)
    box.position.set(-.095, .187, -.048)
    box.castShadow = false
    fascia.add(box)
    for (let i = 0; i < 4; i++) {
      const bars = []
      for (const [x, y] of [[0, 1], [1, .5], [1, -.5], [0, -1], [-1, -.5], [-1, .5], [0, 0]] as const) {
        const led = prototype('fare segment', b => {
          b.box(.015, .0037, .002, 0, 0, 0, 0xff4437, LOOK.lamp, .001)
        })
        led.castShadow = false
        led.position.set(-.033 + .036 * i + .009 * x, .01 + .016 * y, .051)
        if (x) led.rotation.z = Math.PI / 2
        box.add(led)
        bars.push(led)
      }
      this.digits.push(bars)
    }
    this.draw()
  }

  get fare(): number | null { return this.reading }

  show(fare: number | null): void {
    if (fare !== null) fare = Number.isFinite(fare) ? Math.min(9999, Math.max(0, Math.floor(fare))) : 0
    if (fare === this.reading) return
    this.reading = fare
    this.free.visible = fare === null
    this.busy.visible = fare !== null
    this.draw()
    this.car.root.userData.stir++
  }

  private draw(): void {
    const cost = this.reading ?? 0
    this.digits.forEach((digit, i) => {
      const value = Math.floor(cost / 10 ** (3 - i))
      const bits = value === 0 && i !== 3 ? 0 : LED[value % 10]!
      digit.forEach((segment, k) => { segment.visible = !!(bits & (1 << k)) })
    })
  }
}
