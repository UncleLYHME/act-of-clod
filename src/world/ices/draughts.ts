import * as THREE from 'three'
import { prototype, type Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Actor } from '../../life/actor.ts'
import type { Limbs } from '../../life/crowd.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { NAVY } from './cornet.ts'
import { TOP } from './table.ts'

const RED = 0xc51c35, GOLD = 0xffc65d, TURN = 2.73
const smooth = THREE.MathUtils.smoothstep
const men = [[3, 0], [5, 0], [2, 1], [4, 1], [6, 1], [3, 2]] as const

function counter(b: Batch, color: number, king: boolean) {
  const r = .027
  b.cyl(r, r, .022, 0, king ? -.011 : 0, 0, color, LOOK.gloss, 12)
  if (king) b.cyl(r, r, .021, 0, .011, 0, color, LOOK.gloss, 12)
    .cyl(.0274, .0274, .007, 0, 0, 0, GOLD, LOOK.metal, 12)
    .cyl(.015, .015, .003, 0, .022, 0, GOLD, LOOK.metal, 8)
}

/** Both players have crowned a piece. They could keep this up all day. */
export class Draughts {
  readonly board: Thing
  private readonly set = new THREE.Group()
  private readonly kings: THREE.Mesh[] = []
  private readonly loose: { part: Thing; place: THREE.Vector3 }[] = []
  private playing = false
  private clock = 0
  upset = -10

  constructor(s: Site, host: Thing, offset: number) {
    const object = new THREE.Group()
    object.userData.stir = 0
    object.add(prototype('draughts board', b => {
      b.box(.55, .039, .55, 0, -.001, 0, 0x653e2f, LOOK.wood, .009)
      for (let i = 0; i < 8; ++i) for (let j = 0; j < 8; ++j)
        b.box(.064, .006, .064, (i - 3.5) * .064, .019, (j - 3.5) * .064,
          (i + j) % 2 ? 0x87472f : 0xf3c57a, LOOK.wood, 0)
    }), this.set)
    const spare = (color: number, king: boolean, place: THREE.Vector3) => {
      const part = s.add({ name: king ? 'Crowned king' : 'Draught', value: 0, cover: 'contents',
        at: [0, -45 - this.loose.length, 0], nature: 'loose', offstage: true, mass: .023, damping: .83,
        object: prototype('draught ' + color + king, b => counter(b, color, king)),
        shapes: [{ kind: 'post', r: .027, h: king ? .044 : .022 }], bounce: .326 })
      part.body.enableCcd(true)
      part.remove()
      this.loose.push({ part, place })
    }
    for (const [i, color] of [NAVY, RED].entries()) {
      const sign = i ? -1 : 1
      const king = prototype('draught ' + color + true, b => counter(b, color, true))
      this.set.add(king)
      this.kings.push(king)
      spare(color, true, king.position)
      const spots = men.map(([x, z]) => new THREE.Vector3((x - 3.5) * .064 * sign, .033, (z - 3.5) * .064 * sign))
      this.set.add(prototype('men ' + color, b => {
        for (const p of spots) b.at(p.x, p.y, p.z, 0, () => counter(b, color, false))
      }))
      for (const p of spots) spare(color, false, p)
    }
    const p = new THREE.Vector3(offset, 0, 0).applyQuaternion(host.home.q).add(host.home.p)
    this.board = s.add({ name: 'Draughts board', value: 135, cover: 'contents', nature: 'bolted',
      at: [p.x, TOP + .025, p.z], ry: host.spec.ry, object,
      mass: 1.8, grip: 3.6, bounce: .19, shapes: [{ kind: 'box', half: [.275, .023, .275] }],
      onKnock: () => this.scatter(s), onReset: () => this.reset() })
    this.reset()
  }

  private reset(): void {
    this.clock = 0
    this.upset = -10
    this.playing = false
    this.set.visible = true
    this.kings[0]!.position.set(-.16, .044, -.224)
    this.kings[1]!.position.set(.16, .044, .224)
    this.board.spec.object!.userData.stir++
  }

  private scatter(s: Site): void {
    if (!this.set.visible) return
    this.playing = this.set.visible = false
    this.upset = s.time
    const { home, spec } = this.board
    spec.object!.userData.stir++
    s.sound.play('clatter', { at: home.p, k: .73 })
    for (const [i, { part, place }] of this.loose.entries()) {
      const p = place.clone().applyQuaternion(home.q)
      const v = p.clone().multiplyScalar(7)
      v.y = 1.72 + .083 * (i * 7 % 13)
      part.appear(p.add(home.p))
      part.body.setRotation(home.q, true)
      part.body.setLinvel(v, true)
      part.body.setAngvel({ x: v.z * 6, y: i - 7, z: -v.x * 6 }, true)
    }
  }

  /** A slap on the wood upsets the game without overturning the bench. */
  thump(s: Site): void {
    if (this.board.state !== 'home') return
    this.board.loosen()
    this.board.body.setLinvel({ x: 0, y: .94, z: 0 }, true)
    this.scatter(s)
    s.events.wrecked([this.board], this.board.home.p)
    s.events.shout('I was winning!', this.board.home.p.clone().setY(2.02))
  }

  step(s: Site, h: number, players: readonly { actor: Actor }[], interrupted: boolean): void {
    this.playing = this.board.state === 'home' && !interrupted && players.every(g => g.actor.up)
    if (!this.playing) return
    const from = this.clock
    this.clock = (from + h) % (4 * TURN)
    const pass = Math.floor(this.clock / TURN), t = this.clock % TURN
    const sign = pass % 2 ? -1 : 1
    if (t < .72 || t > 1.23 + h) return
    const out = smooth(t, .72, 1.23), f = pass < 2 ? out : 1 - out
    this.kings[pass % 2]!.position.set(sign * (-.16 - .064 * f), .044, sign * (-.224 + .064 * f))
    this.board.spec.object!.userData.stir++
    if (t >= 1.23 && from % TURN < 1.23) s.sound.play('tick', { at: this.board.home.p, k: .35 })
  }

  /** The two ends of the diagonal, in the seated player's shoulder frame. */
  reach(i: number, l: Limbs): void {
    if (!this.playing) return
    const pass = Math.floor(this.clock / TURN), t = this.clock % TURN
    const lift = pass % 2 === i ? smooth(t, .11, .68) * (1 - smooth(t, 1.26, 1.89)) : 0
    const out = smooth(t, .72, 1.23), f = pass < 2 ? out : 1 - out
    l.lean = .035 + lift * (.044 + .031 * f)
    l.waist = lift * (.346 - .105 * f)
    l.armR = .402 + lift * (.101 + .228 * f) + Math.sin(lift * Math.PI) * .321
    l.elbowR = 1.15 + lift * (.363 - .319 * f)
    l.outR = .052 - lift * (.492 - .172 * f)
    l.nod = .468 - l.lean + .031 * Math.sin(this.clock * 2.31)
  }
}
