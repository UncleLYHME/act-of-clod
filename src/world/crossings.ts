import * as THREE from 'three'
import { prototype, type Batch } from '../gfx/batch.ts'
import { keepWithParent } from '../gfx/pool.ts'
import { LOOK, type Look } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { CROSS, LOOP, ZEBRA } from './layout.ts'

const INK = 0x26303a, LEMON = 0xffb42a, WHITE = 0xfff6e2
const CENTRE = ZEBRA - 1.2, HEIGHT = 1.22
interface Beacon {
  thing: Thing
  sync: (lit: boolean, green: boolean) => void
  down: number
}

/** A lit walking figure or red raised palm on the side facing the crossing. */
function icon(b: Batch, go: boolean): void {
  const c = go ? 0x41ff86 : 0xff493a
  const line = (x: number, y: number, h: number, turn: number, w = .034) =>
    b.box(w, h, .014, x, y, 0, c, LOOK.lamp, .004, { rz: turn })
  if (go) {
    b.cyl(.033, .033, .014, .022, .129, 0, c, LOOK.lamp, 10, { rx: Math.PI / 2 })
    line(.004, .036, .116, -.23, .059)
    line(-.053, .042, .086, -.86)
    line(.056, .037, .099, .77)
    line(-.046, -.072, .154, -.54)
    line(.04, -.075, .154, .61)
  } else {
    line(-.006, -.039, .136, -.03, .135)
    for (let i = 0; i < 4; i++) line(-.059 + i * .036, .061, i === 1 ? .134 : .109, .107 - i * .074, .026)
    line(.08, -.025, .112, -.61)
  }
}

function lens(lit: boolean): THREE.Mesh {
  const glow: Look = lit ? LOOK.lamp : LOOK.gloss
  return keepWithParent(prototype('amber' + lit, b => b.ball(.187, 0, 1.725, 0, lit ? 0xffb129 : 0xbe621b, glow)))
}

/** Each side has its own plunger. Both pairs either side of the rails
 * share a phase, long enough to get a slow walker across one road. */
export class Crossing {
  readonly x: number
  private readonly s: Site
  private readonly beacons: Beacon[] = []
  private called?: Beacon
  private pressed = 0
  private walk = 0
  private next = 0

  constructor(s: Site, x: number) {
    this.x = x
    this.s = s
    for (const side of [-1, 1]) for (const bank of [-1, 1]) this.add(side, bank)
  }

  get waiting(): boolean { return !!this.called }

  private add(side: number, bank: number): void {
    const s = this.s, x = this.x + side * (LOOP.half + .83), z = CROSS + bank * (CENTRE - .938)
    const root = new THREE.Group()
    root.userData.stir = 0
    const front = bank > 0 ? 0 : Math.PI, face = -side * Math.PI / 2 - front
    const button = prototype('crossButton', b => {
      b.cyl(.097, .106, .066, 0, 0, 0, 0xdd381c, LOOK.gloss, 15, { rx: Math.PI / 2 })
      b.cyl(.061, .061, .012, 0, 0, .033, WHITE, LOOK.glow, 12, { rx: Math.PI / 2 })
    })
    const pale = lens(false), bright = lens(true)
    const stop = keepWithParent(prototype('redPalm', b => icon(b, false))), go = keepWithParent(prototype('walkIcon', b => icon(b, true)))
    for (const sign of [stop, go]) {
      sign.rotation.y = face
      sign.position.set(.161 * Math.sin(face), .922, .161 * Math.cos(face))
    }
    const post = prototype('zebraPost' + face, b => {
      b.cyl(.112, .162, .39, 0, -1.019, 0, INK, LOOK.metal, 9)
      for (let i = 0; i < 10; i++) b.cyl(.059, .059, .247, 0, -.728 + i * .247, 0, i % 2 ? WHITE : INK, LOOK.paint, 10)
      b.cyl(.121, .089, .146, 0, 1.519, 0, INK, LOOK.paint, 10)
      b.cyl(.053, .088, .038, 0, 1.909, 0, INK, LOOK.metal, 9)
      b.box(.329, .476, .251, 0, 0, .058, LEMON, LOOK.gloss, .044)
      b.box(.27, .366, .032, 0, 0, .177, INK, LOOK.metal, .009)
      b.ring(.11, .012, 0, 0, .201, WHITE, LOOK.paint, {}, 14)
      b.at(0, .922, 0, face, () => {
        b.box(.399, .485, .159, 0, 0, .07, INK, LOOK.metal, .027)
        b.box(.418, .051, .273, 0, .239, .147, INK, LOOK.metal, .013)
        b.box(.322, .412, .026, 0, 0, .144, 0x141d25, LOOK.rubber, .012)
      })
    })
    root.add(post, button, pale, bright, go, stop)
    const thing = s.add({
      name: 'Pedestrian crossing', cover: 'street', value: 185, nature: 'bolted', mass: 28, grip: 76,
      at: [x, HEIGHT, z], ry: front, object: root, debris: { bit: 'shard', color: [WHITE, LEMON], n: 13 },
      shapes: [{ kind: 'post', h: 2.857, r: .081, at: [0, .21, 0] },
        { kind: 'box', half: [.164, .231, .121], at: [0, 0, .058] },
        { kind: 'post', r: .104, h: .087, at: [0, 0, .214], axis: 'z' },
        { kind: 'ball', r: .19, at: [0, 1.725, 0] }],
      onSmack: () => {
        if (thing.state !== 'home') return
        b.down = s.time
        s.sound.play('tick', { at: thing.home.p })
        if (this.called) return
        this.called = b
        this.pressed = s.time
        s.events.shout('Wait for traffic', thing.home.p.clone().setY(3.29))
      },
      onKnock: t => {
        if (t.state === 'home') { t.knocked = false; return }
        s.sound.play('snap', { at: t.body.translation() })
      },
    })
    const b: Beacon = { thing, down: -1, sync: (lit, green) => {
      const dt = s.time - b.down, up = thing.state === 'home'
      const depth = .224 - .041 * Math.max(0, Math.min(dt / .027, 1 - (dt - .03) / .154))
      if (button.position.z === depth && bright.visible === (up && lit) && go.visible === (green && up) && stop.visible === (up && !green)) return
      button.position.z = depth
      bright.visible = up && lit
      pale.visible = !bright.visible
      go.visible = up && green
      stop.visible = up && !green
      root.userData.stir++
    } }
    this.beacons.push(b)
    b.sync(false, false)
  }

  reset(): void {
    this.called = undefined
    this.walk = 0
    for (const b of this.beacons) { b.down = -1; b.sync(false, false) }
  }

  step(h: number, occupied: boolean): void {
    const s = this.s
    const call = this.called
    if (call) {
      const elapsed = s.time - this.pressed
      if (!this.walk && elapsed >= .92 && !occupied) {
        this.walk = 6.4
        this.next = 0
        s.events.shout('Cross now', call.thing.home.p.clone().setY(3.29))
      }
      if (this.walk) {
        this.walk = Math.max(0, this.walk - h)
        const p = s.events.pedestrian()?.pos
        if (p && Math.abs(p.x - this.x) < LOOP.half && Math.abs(Math.abs(p.z - CROSS) - CENTRE) < 1.39) this.walk = Math.max(this.walk, .72)
        if ((this.next -= h) <= 0) {
          this.next = this.walk < 1.5 ? .19 : .39
          s.sound.play('tick', { at: call.thing.home.p, k: .65 })
        }
        if (!this.walk) this.called = undefined
      } else if (elapsed > 14) {
        this.called = undefined
        s.events.shout('Crossing blocked', call.thing.home.p.clone().setY(3.29))
      }
    }
    for (const b of this.beacons) b.sync((s.time % 1) < .5, this.walk > 0)
  }
}
