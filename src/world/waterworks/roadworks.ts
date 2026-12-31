import * as THREE from 'three'
import { prototype, type Batch } from '../../gfx/batch.ts'
import { keepWithParent } from '../../gfx/pool.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { cone } from '../props.ts'
import type { Rounds } from '../streets/rounds.ts'
import type { Yards } from '../streets/yards.ts'
import type { Wash } from '../wash/wash.ts'
import { Hydrant } from './hydrant.ts'
import { Valve } from './valve.ts'

const RED = 0xd43828, CREAM = 0xfff4d6, IRON = 0x393c4a, AMBER = 0xffac21
const EAST = Math.PI / 2, WEST = -EAST, cross = { rx: EAST }

function sidestep(p: THREE.Vector3, yaw: number, at: THREE.Vector3): number | undefined {
  const d = Math.hypot(at.x - p.x, at.z - p.z)
  if (d < .033 || d > 2.73 || p.y > 2) return
  const ahead = (at.x - p.x) * Math.sin(yaw) - (at.z - p.z) * Math.cos(yaw)
  if (ahead < .29 * d) return
  const ease = THREE.MathUtils.smoothstep
  return 1.165 * ease(ahead / d, .29, .88) * (1 - ease(d, 1.18, 2.73))
}

function warning(b: Batch): void {
  for (const side of [-1, 1]) {
    const x = side * .902
    b.box(.102, 1.111, .111, x, 0, 0, RED, LOOK.gloss, .007)
      .box(.384, .122, .712, x, -.529, 0, IRON, LOOK.rubber, .039)
      .box(.177, .126, .116, x, .58, 0, IRON, LOOK.metal, .017)
      .cyl(.118, .118, .139, x, .737, 0, IRON, LOOK.metal, 12, cross)
      .cyl(.094, .094, .157, x, .737, 0, 0xbc601f, LOOK.gloss, 16, cross)
    const y = .028 + .37 * side
    b.box(2.174, .227, .082, 0, y, 0, CREAM, LOOK.paint, .008)
    for (let j = -2; j <= 2; j++)
      b.box(.266, .223, .098, .417 * j, y, 0, RED, LOOK.gloss, .004)
  }
  b.box(1.42, .462, .072, 0, .027, 0, IRON, LOOK.paint, .019)
}

/** Alternating amber lamps lose their supply when the board falls. */
function barrier(s: Site, x: number, z: number, yaw: number) {
  const root = new THREE.Group()
  root.userData.stir = 0
  root.add(prototype('works-board', warning))
  const lamps = [-1, 1].map(side => {
    const label = sign(['WATER WORKS'], 1.366, .402, { bg: '#175772', ink: '#fff1ca', border: '#f6bd40', res: 174 })
    label.position.set(0, .027, .039 * side)
    label.rotation.y = side > 0 ? 0 : Math.PI
    const lamp = keepWithParent(prototype('works-lamp', b => b.cyl(.092, .092, .179, 0, 0, 0, AMBER, LOOK.lamp, 16, cross)))
    lamp.position.set(.902 * side, .737, 0)
    root.add(lamp, label)
    return lamp
  })
  const t = s.add({ name: 'Council barricade', nature: 'bolted', cover: 'street', value: 160,
    object: root, at: [x, .61, z], ry: yaw, grip: 16, mass: 13, friction: .85,
    shapes: [{ kind: 'box', half: [1.064, .487, .055] },
      ...[-1, 1].map(e => ({ kind: 'box' as const, half: [.179, .064, .351] as const,
        at: [e * .902, -.532, 0] as const }))],
    onKnock: t => s.sound.play('clatter', { at: t.body.translation() }) })
  return () => {
    for (const [i, lamp] of lamps.entries()) {
      const lit = t.state === 'home' && (s.time + x + i * .41) % .82 < .34
      if (lamp.visible === lit) continue
      lamp.visible = lit
      root.userData.stir++
    }
  }
}

function pipes(s: Site, x: number, z: number, yaw: number): void {
  const object = prototype('pipe-bundle', b => {
    for (const y of [-.25, .195]) for (const a of y > 0 ? [0] : [-.262, .262]) {
      b.spin([[.256, -1.159], [.256, 1.159]], a, y, 0, 0x187794, LOOK.gloss, 20, cross)
        .spin([[.228, 1.159], [.228, -1.159]], a, y, 0, 0x123e50, LOOK.rubber, 20, cross)
      for (const e of [-1, 1]) {
        const deep = 1.159 * e
        b.ring(.242, .021, a, y, deep, 0x55b5b9, LOOK.paint, {}, 20)
          .spin([[.263, -.043], [.263, .043]], a, y, .73 * e, AMBER, LOOK.paint, 20, cross)
      }
    }
    for (const e of [-1, 1]) {
      b.box(1.211, .129, .156, 0, -.56, e * .697, 0xa76336, LOOK.wood, .012)
      b.box(.094, .313, 1.523, .549 * e, -.421, 0, 0xcd8445, LOOK.wood, .011)
    }
  })
  s.add({ name: 'Water mains', nature: 'bolted', cover: 'street', value: 270, mass: 48, grip: 99,
    at: [x, .644, z], ry: yaw, object, shapes: [{ kind: 'box', half: [.529, .318, 1.16], at: [0, -.297, 0] },
      { kind: 'post', r: .266, h: 2.323, at: [0, .195, 0], axis: 'z' }],
    onKnock: t => s.sound.play('clatter', { at: t.body.translation(), k: .79 }) })
}

/** The works are beside the path, clear of the runners, pedestrian
 * crossing and deliveries to the grocer. The other two standpipes
 * serve the parks and have a round inspection pad instead. */
export class Roadworks {
  readonly main: Hydrant
  readonly valve: Valve
  readonly pumps: Hydrant[]
  private readonly s: Site
  private readonly flash: () => void

  constructor(s: Site, y: Yards) {
    this.s = s
    y.flags(100.253, -110.36, 8.228, 5.55, 0x99877b, LOOK.setts)
    this.main = new Hydrant(s, 98.569, -110.886, WEST)
    this.valve = new Valve(s, this.main)
    this.flash = barrier(s, 102.858, -110.798, WEST + .112)
    pipes(s, 101.167, -108.775, EAST + .072)
    for (const pos of [[97.103, -112.542], [99.386, -112.769], [103.46, -112.712], [103.021, -108.76]] as const)
      cone(s, pos, .018)
    this.pumps = [this.main]
    for (const e of [-1, 1]) {
      const x = e * 97.58, z = e < 0 ? 43.47 : 20.78
      y.flags(x, z, 2.906, 2.915, 0xbfa997, LOOK.setts)
      this.pumps.push(new Hydrant(s, x, z, -e * EAST))
    }
  }

  staff(crew: Rounds): void {
    this.valve.staff(crew)
  }

  hint(p: THREE.Vector3): string | undefined {
    const valve = this.valve.hint(p)
    if (valve) return valve
    for (const h of this.pumps) {
      const d = h.post.home.p.distanceToSquared(p)
      if (d > 2.25 ** 2) continue
      if (h.jet.live) return h.jet.cut ? 'Burst main' : 'Pressure test'
      if (!h.jet.cut) return d > 1.025 ** 2 ? 'Step up to test the hydrant' : 'Smack the hydrant'
    }
  }

  side(p: THREE.Vector3, yaw: number): number | undefined {
    let side = sidestep(p, yaw, this.valve.at) ?? 0
    for (const { post } of this.pumps) {
      if (post.state === 'home') side = Math.max(side, sidestep(p, yaw, post.home.p) ?? 0)
    }
    return side || undefined
  }

  wet(p: THREE.Vector3): number {
    for (const h of this.pumps) {
      const spray = h.jet.wet(p)
      if (spray) return spray
    }
    return 0
  }

  splash(at: THREE.Vector3, k: number): boolean {
    if (at.y > .34 || !this.pumps.some(h => h.jet.pooled(at))) return false
    this.s.particles.burst('drop', at, { n: 6, speed: .43 + k, life: .33, color: [0x9cc8df, 0xceeeff],
      push: { x: 0, y: k, z: 0 }, size: .021 + .012 * k })
    return true
  }

  step(h: number, cars: readonly Thing[], wash: Wash): void {
    this.flash()
    this.valve.step()
    for (const pump of this.pumps) {
      pump.step(h)
      if (!pump.jet.live) continue
      for (const car of cars) {
        if (car.state !== 'home' || !car.spec.axles) continue
        const amount = pump.jet.vehicle(car, h)
        if (amount) wash.douse(car, h, amount)
      }
    }
  }

  reset(): void {
    this.flash()
    this.valve.reset()
    for (const pump of this.pumps) pump.reset()
  }
}
