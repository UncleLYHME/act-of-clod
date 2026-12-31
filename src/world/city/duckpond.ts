import { Quaternion, Vector3 } from 'three'
import { clamp, makeRng, TAU, wrap } from '../../core/math.ts'
import { LOOK } from '../../gfx/surface.ts'
import { Duck } from '../../life/duck.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { fit } from './fittings.ts'
import { Machine } from './machine.ts'
import { disc, outside, tree } from './outside.ts'
import { splash } from './waterworks.ts'

export const POND = { x: 847, z: -17, w: 18, d: 10 }
const { x, z, w, d } = POND
const level = .277, up = new Vector3(0, 1, 0), p = new Vector3(), q = new Quaternion()

function landscape(s: Site) {
  const b = s.scenery, r = makeRng(53128)
  disc(s, x, z, w + 1.49, d + 1.33, 0xd3bd89, .004)
  // Shallow water covers the level, walkable bottom. Leave gaps between
  // the reed beds so the school path, bank and island are all reachable.
  b.cyl(1, 1.058, level, x, level / 2, z, 0x48a4a2, LOOK.gloss, 58, { s: [w, 1, d] })
  b.cyl(1, 1.25, .34, x, .17, z, 0x88a959, LOOK.grass, 28, { s: [4.85, 1, 2.6] })
  s.add({ name: 'Heron Island', nature: 'fixed', cover: 'street', value: 0, at: [x, .17, z],
    shapes: [-1, 0, 1].map(e => ({ kind: 'post', h: .34, at: [2.53 * e, 0, 0], r: e ? 2.06 : 2.58 })) })
  for (const e of [-1, 1]) tree(s, { x: x + e * 2.37, z }, e < 0 ? 'fir' : 'maple', e * 1.39)
  for (let i = 0; i < 97; i++) {
    const a = i * TAU / 97
    if (Math.cos(a) > .94 || Math.sin(9 * a) > .28) continue
    const dx = Math.sin(a), dz = Math.cos(a)
    const rx = x + dx * (w + .48), rz = z + dz * (d + .32)
    b.gem(.62, 0, rx, .11, rz, r.pick([0xa29a7d, 0xc2ae94, 0xaaa599]), LOOK.matte, { s: [1.5, r.range(.48, .87), 1], ry: a })
    for (let j = 0; j < 4; j++) {
      const h = r.range(.32, 1.1), u = rx + r.range(-.3, .3) - .84 * dx, v = rz + r.range(-.3, .3) - .89 * dz
      b.cyl(.011, .047, h, u, level + .45 * h, v, j % 2 ? 0x69873c : 0x92ab4b, LOOK.matte, 4, { rx: r.range(-.23, .23) })
      if (h > .87) b.cyl(.046, .042, .24, u, level + h, v, 0x78462b, LOOK.matte, 5)
    }
  }
  for (let i = 0; i < 32; i++) {
    const a = i * TAU / 32, u = x + Math.sin(a) * 6, v = z + Math.cos(a) * 3.43
    b.cyl(.32, .32, .018, u, level, v, i % 3 ? 0x7fa347 : 0x498248, LOOK.matte, 8)
    if (!(i % 5)) b.gem(.142, 0, u, level + .085, v, 0xffccdd, LOOK.matte)
  }
}

interface Swimmer { bird: Duck; body: Thing; yaw: number; ripple: number }

function place(i: number, phase: number, peck: number) {
  const a = phase - .083 * i, k = Math.sin(a * 3 + .3 * i)
  const side = i % 2 ? -.35 : .35
  return p.set(x + Math.sin(a) * (13.3 + k + side),
    level + .49 - (i ? .157 : .287) - peck,
    z + Math.cos(a) * (7.1 + .51 * k + side))
}

/** A real family in the pond. The dispenser calls them to the near bank.
 * Each bird that comes loose stays where the physics left it. */
export class DuckPond {
  readonly birds: Swimmer[] = []
  private readonly s: Site
  private phase = -.38
  private feed = false
  private gathered = 0
  private wake = 0

  constructor(s: Site) {
    this.s = s
    landscape(s)
    for (let i = 0; i < 6; i++) {
      const bird = new Duck(i > 0), start = place(i, this.phase, 0), yaw = 1.31
      const body = s.add({ name: i ? 'Pond duckling' : 'Pond duck', cover: 'street', nature: 'moved',
        value: i ? 195 : 580, at: start.toArray(), ry: yaw, object: bird.root, mass: i ? 2 : 8, grip: 6,
        shapes: [{ kind: 'ball', r: i ? .178 : .354, at: [0, i ? -.256 : -.043, 0] }],
        onKnock: t => s.sound.play('quack', { at: t.body.translation() }) })
      const ripple = s.goods.of('duck-wake-' + !!i, b => {
        for (let j = 0; j < 2; j++) b.ring((i ? .21 : .41) + .16 * j, .015, 0, 0, -.17 * j,
          0xa4d4cc, LOOK.gloss, { s: [1, 1.29, 1], rx: Math.PI / 2 }, 14)
      }, [start.x, level + .007, start.z], yaw)
      this.birds.push({ bird, body, yaw, ripple })
    }
    this.dispenser()
  }

  private dispenser() {
    const feeder = x - 3.25
    const t = fit(this.s, outside, feeder, z + d + 1.26, 0, { name: 'Duck feeder', size: [.86, 1.132, .69], mass: 44,
      model: (b, draft) => {
        b.cyl(.124, .18, .556, 0, .278, 0, 0x306255, LOOK.metal, 8)
          .box(.834, .53, .61, 0, .759, 0, 0xeab435, LOOK.enamel, .065)
          .box(.918, .136, .708, 0, 1.032, 0, 0x196650, LOOK.enamel, .047)
          .box(.488, .21, .18, 0, .503, -.332, 0x294650, LOOK.metal, .03)
          .cyl(.117, .117, .144, .224, .727, .332, 0xd14532, LOOK.gloss, 15, { rx: Math.PI / 2 })
        if (draft) return
        b.ball(.142, -.18, .69, .312, 0xfff6bf, LOOK.enamel, { s: [1.33, .78, .26] })
          .ball(.102, -.104, .825, .313, 0xfff6bf, LOOK.enamel, { s: [1, 1, .42] })
          .box(.096, .045, .052, .009, .8, .326, 0xe95b1f, LOOK.matte, .01)
          .ball(.021, -.079, .843, .356, 0x182233)
      } })
    const m = new Machine(this.s, t, 'Duck pond', 'Feed ducks', [.224, .727, .405])
    m.watch = new Vector3(x - .3, .362, z + 6.88)
    const oats = this.birds.map(() => m.part('oats', b => {
      for (let i = 0; i < 5; i++) b.gem(.048, 0, Math.sin(i * 2.4) * .17, .026, Math.cos(i * 2.4) * .17, 0xffdc72, LOOK.matte)
    }))
    m.power(...oats)
    m.onPowerLoss = () => { this.feed = false }
    m.resetWith(() => {
      this.phase = -.38
      this.gathered = this.wake = 0
      this.feed = false
      for (const b of this.birds) {
        b.yaw = 1.31
        b.bird.start(0)
        this.s.goods.home(b.ripple)
      }
    })
    m.use = () => {
      this.feed = true
      this.gathered = 0
      m.play('clink')
      const caller = this.birds.find(b => !b.body.displaced)
      if (caller) this.s.sound.play('quack', { at: caller.body.body.translation() })
      m.run(seconds => {
        for (const [i, bits] of oats.entries()) {
          const u = clamp((seconds - i * .09) / .76)
          const target = place(i, .208, 0)
          bits.pose((target.x - feeder) * u, .503 + (level - .5) * u + 1.04 * Math.sin(u * Math.PI),
            -.41 + u * (target.z - z - d - .85)).show(u > 0 && this.gathered < 1.8 + i * .17)
        }
        if (this.gathered > 3.1 || seconds > 19) {
          this.feed = false
          for (const item of oats) item.show(false)
          m.stop('Feed ducks')
        }
      })
    }
  }

  step(h: number) {
    if (!this.feed && (Math.abs(this.s.eye.x - x) > 155 || Math.abs(this.s.eye.z - z) > 155)) return
    const d = wrap(.208 - this.phase)
    const advance = this.feed ? clamp(d, -.249 * h, .249 * h) : .081 * h
    this.phase = wrap(this.phase + advance)
    if (this.feed && Math.abs(d) < .024) this.gathered += h
    this.wake += h
    for (const [i, b] of this.birds.entries()) {
      const { bird, body, ripple } = b
      this.s.goods.show(ripple, !body.displaced)
      if (body.displaced) continue
      const peck = this.feed && this.gathered > .1 ? .09 * Math.max(0, Math.sin(this.wake * 9 + i)) : 0
      place(i, this.phase, peck).y += .019 * Math.sin(this.wake * 3 + i)
      const old = body.body.translation()
      const yaw = advance ? Math.atan2(p.x - old.x, p.z - old.z) : Math.PI * .16 * Math.sin(this.wake + i)
      b.yaw += clamp(wrap(yaw - b.yaw), -6 * h, 6 * h)
      q.setFromAxisAngle(up, b.yaw)
      body.body.setNextKinematicTranslation(p)
      body.body.setNextKinematicRotation(q)
      bird.advance(Math.abs(advance) * 3.64)
      this.s.goods.place(ripple, p.setY(level + .01), q)
    }
  }

  wade(at: Vector3, k: number) {
    return at.y < level + .028 && ((at.x - x) / w) ** 2 + ((at.z - z) / d) ** 2 < 1 &&
      splash(this.s, at, k, level + .012)
  }
}
