import * as THREE from 'three'
import { prototype, type Batch } from '../gfx/batch.ts'
import { sign } from '../gfx/signs.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { where } from './bangs.ts'
import type { Site } from './context.ts'
import { KERB } from './ground.ts'
import type { Spot } from './props.ts'

const ALLOY = 0xd1d9db, DARK = 0x18213c, PAINT = 0x26788b
const FRUIT = [0xf18224, 0xc83531, 0x8abb37, 0xecbf29] as const

function can(b: Batch, color: number): void {
  b.spin([[0, -.092], [.053, -.092], [.061, -.08], [.061, .071], [.053, .088], [0, .088]], 0, 0, 0, color, LOOK.gloss, 12)
  b.cyl(.054, .054, .007, 0, .09, 0, ALLOY, LOOK.metal, 14)
  for (const y of [-.09, .092]) b.ring(.051, .004, 0, y, 0, ALLOY, LOOK.metal, { rx: Math.PI / 2 }, 14)
  b.ring(.012, .005, 0, .096, .009, 0x556578, LOOK.metal, { rx: Math.PI / 2, s: [1, 1.45, 1] }, 9)
  b.cyl(.062, .062, .038, 0, .009, 0, 0xfff1bb, LOOK.gloss, 14)
  b.ball(.033, 0, .012, .061, color, LOOK.paint, { s: [1, 1, .23] })
  b.ball(.01, -.01, .024, .069, 0xffefb4, LOOK.paint, { s: [1, 1, .3] })
}

function cabinet(b: Batch): void {
  b.box(1.1, 1.92, .84, 0, .04, 0, PAINT, LOOK.gloss, .07)
    .box(1.036, .1, .739, 0, -.95, 0, DARK, LOOK.rubber, .02)
    .box(1.026, 1.807, .046, 0, .04, .412, 0xf5e2ac, LOOK.paint, .03)
    .box(.744, 1.029, .04, -.105, .229, .43, DARK, LOOK.gloss, .02)
  // Chrome product rails, individual price cards and a selection panel.
  for (const [row, y] of [.57, .25, -.07].entries()) {
    b.box(.696, .032, .052, -.108, y - .12, .441, 0xa8b9bd, LOOK.metal, .004)
    for (const [i, x] of [-.37, -.196, -.022, .152].entries()) {
      const color = FRUIT[(i + row) % 4]!
      b.cyl(.058, .058, .186, x, y, .449, color, LOOK.gloss, 10)
        .cyl(.058, .058, .014, x, y + .095, .45, ALLOY, LOOK.metal, 10)
        .cyl(.059, .059, .036, x, y + .007, .45, 0xfff4c8, LOOK.paint, 10)
        .box(.083, .047, .012, x, y - .123, .47, 0xfff1bc, LOOK.matte, .003)
        .box(.042, .013, .009, x, y - .123, .478, 0x834137, LOOK.matte, .002)
    }
  }
  b.box(.158, .57, .047, .376, .284, .449, ALLOY, LOOK.metal, .013)
    .box(.121, .063, .019, .376, .503, .478, DARK, LOOK.gloss, .005)
    .box(.089, .022, .021, .376, .5, .481, 0x86eb98, LOOK.lamp, .004)
    .box(.107, .022, .022, .376, .428, .48, DARK, LOOK.matte, .003)
  for (const y of [.348, .265, .182]) for (const x of [.344, .409]) b.box(.05, .064, .018, x, y, .481, DARK, LOOK.rubber, .007)
  b.box(.117, .056, .024, .376, .072, .481, 0xe8442b, LOOK.gloss, .01)
    .box(.83, .276, .042, 0, -.624, .44, DARK, LOOK.rubber, .032)
    .box(.8, .076, .032, 0, -.524, .464, 0x475470, LOOK.gloss, .01)
    .box(.89, .034, .108, 0, -.767, .45, ALLOY, LOOK.metal, .01)
  for (const x of [-.467, .26]) b.box(.012, .97, .028, x, .225, .451, 0x96ebfc, LOOK.glow, .004)
}

/** A small stock of actual cans. Empty is empty until this town resets.
 * A collision strong enough to wreck the machine still bursts the tank. */
export function sodaMachine(s: Site, [x, z, ry = 0]: Spot): Thing {
  const object = new THREE.Group()
  object.userData.stir = 0
  const badge = sign(['FIZZO'], .68, .155, { bg: '#bd392c', ink: '#fff5c5', res: 240 })
  badge.position.set(-.103, .833, .439)
  object.add(prototype('fizzo', cabinet), badge)
  const drinks = FRUIT.map((color, i) => {
    const drink = s.add({
      name: 'Fizzo can', cover: 'food', value: 12, nature: 'loose', offstage: true,
      at: [0, -32 - i, 0], mass: .42, bounce: .3, friction: .53, damping: 1.74,
      shapes: [{ kind: 'post', r: .061, h: .188 }],
      object: prototype(`fizzo${i}`, b => can(b, color)),
      onKnock: t => s.sound.play('fizz', { at: where(t) }),
    })
    drink.remove()
    const lamp = prototype('inStock', b => b.ball(.021, 0, 0, 0, 0xa6fdb8, LOOK.lamp, { s: [1, 1, .4] }))
    lamp.position.set(-.098 + i * .065, -.371, .445)
    object.add(lamp)
    return { drink, lamp }
  })
  let ready = 0, used = 0
  return s.add({
    name: 'Fizzo machine', cover: 'hazard', value: 800, nature: 'bolted', at: [x, KERB + 1, z], ry, mass: 110, grip: 70, touchy: 7, object,
    shapes: [{ kind: 'box', half: [.55, 1, .42] }], debris: { bit: 'puff', color: [0xe8792a, 0xf5c08a, 0xfbe9cf], n: 26 },
    onSmack: (t, { at }) => {
      if (t.knocked || t.state !== 'home') return
      const next = drinks[used]
      if (!next || ready > s.time) {
        s.sound.play('denied', { at, k: .47 })
        return
      }
      ready = s.time + .82
      s.sound.play('tick', { at })
      s.later(.14, () => {
        if (t.knocked || t.state !== 'home') return
        const side = used++ % 2 ? -1 : 1
        const p = new THREE.Vector3(side * .26, -.643, .574).applyQuaternion(t.home.q).add(t.home.p)
        next.lamp.visible = false
        object.userData.stir++
        next.drink.appear(p)
        const body = next.drink.body
        body.setRotation(t.home.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2)), true)
        body.setLinvel(new THREE.Vector3(.74 * side, .58, 1.68).applyQuaternion(t.home.q), true)
        body.setAngvel(new THREE.Vector3(7, -side * 2, 0).applyQuaternion(t.home.q), true)
        next.drink.sync()
        s.sound.play('fizz', { at: p })
        s.particles.burst('puff', p, { n: 5, speed: .57, size: .061, life: .24, color: [0xf9db90, 0xfbf9dc] })
      })
    },
    onReset: () => {
      used = ready = 0
      for (const { lamp } of drinks) lamp.visible = true
      object.userData.stir++
    },
    onKnock: t => {
      s.sound.play('fizz', { at: t.home.p })
      s.events.explode(where(t), .5)
    },
  })
}
