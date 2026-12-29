import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { notice } from '../../gfx/signs.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { followCap } from '../plunger.ts'
import type { Commuters } from './commuters.ts'
import type { Helm } from './helm.ts'
import type { Reflection } from './reflection.ts'
import { DECK, NORTH, SOUTH } from './chart.ts'
import { HULL, type Bank, type Signal } from './crossing.ts'

const INK = 0x1e3547, RED = 0xd43f28, CREAM = 0xffefcd, TRIM = 0x16736a
const PALE = 0xe4c596, LIGHT = 0xffd87a, GREEN = 0x46ed98

/** A walk-through launch. Low boarding ramps at both ends, with the
 * helm, seats and lifebelts clear of the centre of the deck. */
export function launch(s: Site, reflection: Reflection, helm: Helm, commuters: Commuters, whistle: () => void): Thing {
  const g = new THREE.Group(), b = new Batch(), shapes: Shape[] = []
  const solid = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    shapes.push({ kind: 'box', at: [x, y, z], half: [w / 2, h / 2, d / 2] })
  b.box(3.31, .685, 5.36, 0, -.382, 0, RED, LOOK.gloss, .122)
  b.box(3.395, .114, 5.37, 0, -.285, 0, INK, LOOK.rubber, .049)
  b.box(3.41, .127, 5.4, 0, -.078, 0, CREAM, LOOK.gloss, .046)
  solid(0, -.35, 0, 3.38, .70, HULL * 2)
  for (let i = -5; i <= 5; i++) b.box(.279, .086, 4.66, i * .288, -.041, 0, i % 2 ? 0xb87c52 : 0xc98c5b, LOOK.wood, 0)
  for (const side of [-1, 1]) {
    b.box(3.314, .077, .35, 0, -.027, 2.51 * side, 0xf0b331, LOOK.metal, .015)
    for (let i = -4; i <= 4; i++) b.box(.123, .012, .33, i * .355, .017, 2.512 * side, INK, LOOK.rubber, 0, { ry: .35 })
    // White pinstriping, high rails, tyre fenders.
    const x = 1.61 * side
    for (let i = -3; i <= 3; i++) {
      b.cyl(.038, .042, 1, x, .5, .831 * i, RED, LOOK.paint, 8)
      if (i % 2 === 0) {
        b.ring(.254, .071, 1.716 * side, -.192, .934 * i, 0x282735, LOOK.rubber, { ry: Math.PI / 2 }, 14)
        b.box(.052, .526, .054, 1.694 * side, .31, .934 * i, PALE, LOOK.wood, 0, { rz: side * .21 })
      }
    }
    for (const y of [.49, 1]) b.cyl(.048, .048, 5, x, y, 0, y === 1 ? CREAM : RED, LOOK.gloss, 9, { rx: Math.PI / 2 })
    solid(x, .49, 0, .105, 1.03, 5)
    for (const e of [-1, 1]) {
      const z = e * 1.44
      b.box(.105, 2.434, .104, x * .94, 1.21, z, CREAM, LOOK.paint, 0)
      solid(x * .94, 1.213, z, .11, 2.416, .11)
      b.ring(.271, .093, x * 1.06, .59, z, 0xff542a, LOOK.rubber, { ry: Math.PI / 2 }, 17)
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2
        b.box(.19, .191, .15, x * 1.06, .59 + Math.cos(a) * .271, z + Math.sin(a) * .271, CREAM, LOOK.paint, .046, { rx: a })
      }
      b.box(.497, .423, 1.41, 1.206 * side, .21, z, TRIM, LOOK.paint, .046)
      b.box(.508, .069, 1.49, 1.206 * side, .442, z, PALE, LOOK.wood, .024)
      solid(1.206 * side, .239, z, .52, .48, 1.49)
    }
    b.box(3.58, .25, .12, 0, 2.444, side * 1.774, RED, LOOK.paint, .021)
    b.box(.25, .205, .26, x, 2.688, -.46, side < 0 ? 0xff4426 : GREEN, LOOK.lamp, .06)
    b.cyl(.11, .07, .325, -.81, 2.778, .5 * side, LIGHT, LOOK.metal, 10, { rx: Math.PI / 2 * side })
  }
  b.box(3.55, .155, 3.57, 0, 2.443, 0, CREAM, LOOK.gloss, .04)
  for (let i = -3; i <= 3; i++) b.box(.25, .064, 3.55, i * .5, 2.51, 0, RED, LOOK.gloss, 0)
  solid(0, 2.44, 0, 3.57, .234, 3.6)
  b.cyl(.123, .147, .29, -.81, 2.658, 0, INK, LOOK.metal, 9)
  b.cyl(.047, .042, 1, -.81, 2.773, 0, INK, LOOK.metal, 8, { rx: Math.PI / 2 })
  helm.mount(g, b, shapes)
  commuters.mount(shapes)
  const name = notice(['THE DEDUCTIBLE'], 2.26, .303, { bg: '#143a47', ink: '#ffeece', res: 110 })
  for (const side of [-1, 1]) {
    const face = name.face()
    face.position.set(0, 2.447, 1.84 * side)
    face.rotation.y = side < 0 ? Math.PI : 0
    g.add(face)
  }
  g.add(b.mesh())
  reflection.add(g)
  return s.add({ name: 'The Deductible', nature: 'moved', mass: 2900, grip: Infinity, wilful: true,
    at: [0, DECK, SOUTH - HULL - .09], value: 3150, cover: 'motor', object: g, shapes,
    plunger: (t, at) => helm.onButton(t, at) ? followCap(t, helm.cap) : undefined,
    onSmack: (t, hit) => {
      if (helm.onButton(t, hit.at)) whistle()
      else commuters.startle(t, hit.at)
    },
  })
}

export interface CallBox {
  side: Bank
  thing: Thing
  show(ready: boolean): void
}

export function callBox(s: Site, side: Bank, mirror: Reflection, press: (bank: Bank) => Signal): CallBox {
  const g = new THREE.Group(), b = new Batch(), red = new Batch(), light = new Batch()
  const x = 2.39 * side, z = (side === 1 ? SOUTH : NORTH) + side * .64
  b.cyl(.101, .13, 1.28, 0, -.408, 0, INK, LOOK.metal, 10)
  b.box(.66, .76, .416, 0, .146, 0, 0xf9b526, LOOK.gloss, .06)
  b.box(.545, .494, .061, 0, .101, .208, INK, LOOK.metal, .018)
  b.cyl(.221, .226, .103, 0, .094, .266, PALE, LOOK.metal, 18, { rx: Math.PI / 2 })
  red.cyl(.163, .174, .113, 0, 0, 0, 0xf23818, LOOK.gloss, 16, { rx: Math.PI / 2 })
  const cap = red.mesh(), green = light.ball(.132, 0, .616, 0, GREEN, LOOK.lamp, { s: [1, 1, .88] }).mesh(false)
  cap.position.set(0, .094, .35)
  b.ball(.13, 0, .61, 0, 0x1c593d, LOOK.gloss)
  const sig = notice(['FERRY', 'CALL'], .9, .63, { bg: '#134455', ink: '#fff5d7', backlit: true, res: 126 })
  b.box(1.02, .76, .169, 0, 1.205, -.08, CREAM, LOOK.paint, .046)
  b.box(.117, .61, .091, 0, .732, -.118, INK, LOOK.metal, 0)
  const face = sig.face()
  face.position.set(0, 1.205, .012)
  const back = notice([side === 1 ? 'TOWN' : 'MARKET'], .924, .416, { bg: '#134455', ink: '#ffefbf', backlit: true, res: 148 }).face()
  back.rotation.y = Math.PI
  back.position.set(0, 1.205, -.171)
  g.add(b.mesh(), cap, green, face, back)
  g.userData.stir = 0
  mirror.add(g)
  let down = -1
  const touch = () => {
    if (s.time - down < .39) return 0
    down = s.time
    const signal = press(side)
    const at = new THREE.Vector3(x, DECK + 1.175, z)
    s.sound.play('tick', { at })
    if (signal === 'closed') {
      s.events.shout('Ferry out of service', at.setY(3.93))
      return 0
    }
    s.sound.play('toll', { at, k: .65 })
    s.events.shout(signal === 'board' ? 'All aboard!' : 'Ferry called', at.setY(3.93))
    return 0
  }
  const thing = s.add({ name: 'Ferry call button', nature: 'fixed', cover: 'street', value: 100,
    at: [x, DECK + 1.06, z], ry: side === 1 ? 0 : Math.PI, object: g,
    shapes: [{ kind: 'post', r: .119, h: 1.14, at: [0, -.49, 0] },
      { kind: 'box', half: [.33, .38, .21], at: [0, .146, 0] },
      { kind: 'post', axis: 'z', r: .181, h: .19, at: [0, .094, .302] },
      { kind: 'box', half: [.51, .38, .084], at: [0, 1.205, -.08] }],
    onSmack: touch, onStrike: touch, onReset: () => { down = -1 },
  })
  return { side, thing, show(ready) {
    const elapsed = s.time - down
    const depth = .35 - .052 * Math.max(0, Math.min(elapsed / .029, 1 - (elapsed - .029) / .156))
    if (green.visible !== ready || cap.position.z !== depth) {
      green.visible = ready
      cap.position.z = depth
      g.userData.stir++
    }
  } }
}
