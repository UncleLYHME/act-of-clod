import * as THREE from 'three'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { notice, sign as enamel } from '../gfx/signs.ts'
import type { Shape } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { FIELD } from './football.ts'

const WHITE = 0xfffae3, FRAME = 0x373946, SILVER = 0x9e9da2
export const CLUBS = [0xd33730, 0x3565a4] as const
export const BENCH = FIELD.z - FIELD.width - 2

/** Short mown strips, fresh lime, two penalty spots and a centre circle. */
export function turf(s: Site, centre = { x: 0, z: FIELD.z }): void {
  const { length: l, width: w } = FIELD
  const pitch = prototype('Five-a-side pitch', b => {
    for (let i = -10; i < 10; i++) {
      b.box(2, .04, 2 * w + 2.2, 2 * i + 1, -.019, 0, i % 2 ? 0x59934e : 0x679f52, LOOK.grass, 0)
    }
    const line = (x: number, z: number, dx: number, dz: number) => b.box(dx, .012, dz, x, .01, z, WHITE, LOOK.matte, 0)
    const arc = (x: number, z: number, r: number, a = 0, d = 2 * Math.PI) =>
      b.put(new THREE.RingGeometry(r - .052, r + .052, Math.ceil(d * 10), 1, a, d), WHITE, LOOK.matte, x, .014, z, { rx: -Math.PI / 2 })
    line(0, 0, .105, 2 * w)
    arc(0, 0, 3.04)
    for (const x of [-l + 5.6, 0, l - 5.6]) b.cyl(.164, .164, .012, x, .012, 0, WHITE, LOOK.matte, 14)
    for (const e of [-1, 1]) {
      line(e * l, 0, .105, 2 * w + .105)
      line(0, e * w, 2 * l, .105)
      line(e * (l - 4.6), 0, .105, 10.78)
      line(e * (l - 1.75), 0, .105, 7.065)
      arc(e * (l - 4.6), 0, 2.18, e < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI)
      for (const k of [-1, 1]) {
        line(e * (l - 2.3), k * 5.34, 4.6, .105)
        line(e * (l - .875), k * 3.48, 1.75, .105)
        arc(e * l, k * w, .75, (e > 0 ? 1 : 0) * Math.PI + (k === e ? -Math.PI / 2 : 0), Math.PI / 2)
      }
    }
  })
  pitch.position.set(centre.x, 0, centre.z)
  pitch.castShadow = false
  s.scene.add(pitch)
}

/** Covered benches flank the board on the north touchline. */
export function terraces(s: Site): void {
  const b = new Batch(), shapes: Shape[] = []
  for (const e of [-1, 1]) {
    const x = e * 9.5, club = e < 0 ? CLUBS[0] : CLUBS[1]
    b.at(x, 0, 0, 0, () => {
      b.box(10.6, .18, 2.8, 0, .064, 0, 0xc5b79c, LOOK.paving, 0)
      b.box(10.4, 2.54, .18, 0, 1.4, -1.13, 0xefe3c2, LOOK.plaster, 0)
      b.box(10.55, .61, .2, 0, 1.42, -1.13, club, LOOK.paint, 0)
      b.box(10.87, .15, 2.85, 0, 2.76, .08, FRAME, LOOK.metal, 0, { rx: -.09 })
      for (let i = -6; i <= 6; i++) {
        const u = i * .814
        b.box(.816, .32, .164, u, 2.827, 1.51, i % 2 ? club : WHITE, LOOK.gloss, 0)
        b.box(.7, .11, .59, u, .565, 0, i % 5 ? club : WHITE, LOOK.gloss, .045)
        b.box(.7, .52, .125, u, .824, -.317, i % 5 ? club : WHITE, LOOK.gloss, .04, { rx: -.14 })
        b.box(.12, .411, .136, u, .335, -.045, FRAME, LOOK.metal, 0)
      }
      for (const side of [-1, 1]) {
        b.cyl(.077, .077, 2.7, side * 5.13, 1.48, 1.26, WHITE, LOOK.metal, 9)
        b.box(.21, 2.7, .22, side * 5.13, 1.49, -1.05, FRAME, LOOK.metal, 0)
        shapes.push({ kind: 'post', r: .078, h: 2.72, at: [x + side * 5.13, 1.48, 1.26] })
      }
    })
    shapes.push({ kind: 'box', half: [5.3, .09, 1.4], at: [x, .064, 0] },
      { kind: 'box', half: [5.25, 1.3, .117], at: [x, 1.4, -1.13] },
      { kind: 'box', half: [5.435, .09, 1.43], at: [x, 2.76, .08], rx: -.09 },
      { kind: 'box', half: [5.24, .23, .3], at: [x, .383, 0] },
      { kind: 'box', half: [5.24, .26, .074], at: [x, .824, -.317], rx: -.14 })
  }
  s.add({ name: 'The cheap seats', nature: 'fixed', cover: 'building', value: 420, at: [0, 0, BENCH], object: b.mesh(), shapes })
}

/** Insulated from the advertising rotation. The score survives the next advert. */
export function scoreboard(s: Site, school?: { x: number; z: number }): (home: number, away: number) => void {
  const b = new Batch(), object = new THREE.Group(), shapes: Shape[] = []
  b.box(6.95, 2.97, .45, 0, 0, 0, FRAME, LOOK.gloss, .12)
  b.box(6.68, 2.77, .07, 0, 0, .227, 0x161f2e, LOOK.paint, .045)
  for (const e of [-1, 1]) {
    b.cyl(.138, .138, 3.26, e * 2.6, -1.61, 0, SILVER, LOOK.metal, 10)
    shapes.push({ kind: 'post', r: .138, h: 3.26, at: [e * 2.6, -1.61, 0] })
    b.box(2.92, .156, .08, e * 1.63, 1.12, .24, e < 0 ? CLUBS[0] : CLUBS[1], LOOK.gloss, 0)
    for (let i = -3; i <= 3; i++) {
      b.cyl(.037, .037, .085, e * 3.202, i * .31, .255, 0xffcb6c, LOOK.lamp, 8, { rx: Math.PI / 2 })
    }
  }
  const sign = notice(['HOME     AWAY', '0   –   0'], 6, 2.16, { bg: '#141f2c', ink: '#ffe3a2', res: 80 })
  const face = sign.face()
  face.position.set(0, -.095, .27)
  // Coming off the ferry, east is on the left. Keep this face with
  // the scoreboard when a wild tackle takes it off its legs.
  const reverse = (text: string, x: number, y: number, w: number, h: number, bg: string) => {
    const label = enamel([text], w, h, { bg, ink: '#fff2ce', backlit: true, res: 79 })
    label.position.set(x, y, -.258)
    label.rotation.y = Math.PI
    object.add(label)
  }
  const sea = '#104457'
  b.box(6.76, 2.83, .04, 0, 0, -.227, 0xd79943, LOOK.metal, .012)
  reverse(school ? 'PINE PARK SCHOOL' : 'LOWER PREMIUM', 0, .48, 6.56, 1.67, sea)
  reverse(school ? 'HEIGHTS' : 'CAR WASH', 1.38, -.879, 1.99, .765, '#226da3')
  reverse(school ? 'CITY HALL' : 'STUNT STRIP', -1.38, -.879, 1.99, .765, '#a22c37')
  for (const e of [-1, 1]) {
    b.box(.923, .765, .02, e * 2.82, -.879, -.254, e > 0 ? 0x226da3 : 0xa22c37, LOOK.paint, 0)
    b.box(.619, .109, .018, e * 2.789, -.879, -.271, WHITE, LOOK.glow, 0)
    for (const k of [-1, 1]) b.box(.369, .109, .018, e * 2.971, -.879 + k * .103, -.273,
      WHITE, LOOK.glow, 0, { rz: -e * k * .78 })
  }
  object.add(b.mesh(), face)
  shapes.push({ kind: 'box', half: [3.46, 1.485, .249] })
  s.add({ name: 'Final score', nature: 'bolted', cover: 'street', value: 850, at: [school?.x ?? 0, 3.24, school ? school.z - FIELD.width - 1.921 : BENCH - .4],
    mass: 125, grip: 210, shapes, object, onKnock: t => s.sound.play('fizz', { at: t.home.p }) })
  return (red, blue) => sign.write(['HOME     AWAY', red + '   –   ' + blue])
}
