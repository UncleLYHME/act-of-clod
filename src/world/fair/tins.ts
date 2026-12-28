import * as THREE from 'three'
import { GRAVITY, RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { prize } from './prize.ts'
import { ALLEY, alley, ball, can } from './tinwork.ts'

const { x, z, step, shelf, depth, tee, height, radius } = ALLEY
const { abs } = Math
const SEAT = 1.242, RELOAD = 2.07, RISE = .37
interface Lane {
  ball: Thing
  gold: Thing
  pieces: Thing[]
  elapsed: number
  fired: boolean
  lift: number
  hit: boolean
  won: boolean
}

/** Three throws can clear the stall. A missed lane sets itself back
 * up. A tin counts only after a real shot has toppled its pyramid. */
export class Tins {
  private readonly s: Site
  private readonly lanes: Lane[] = []
  private readonly score: ReturnType<typeof alley>
  private readonly bears: ReturnType<typeof prize>[]
  private wait = 0
  private cleared = 0
  private readonly p = new THREE.Vector3()

  constructor(s: Site) {
    this.s = s
    this.score = alley(s)
    this.bears = [-1, 1].map(e => prize(s, x, z, e))
    for (const side of [-1, 0, 1]) this.lanes.push(this.lane(x + side * step))
  }

  private lane(cx: number): Lane {
    const { s } = this
    const ammo = s.add({
      name: 'Fair ball', object: ball(), nature: 'bolted', cover: 'contents', value: 35, mass: .72, grip: 5.7,
      at: [cx, SEAT, z + tee], shapes: [{ kind: 'ball', r: .155 }], bounce: .42, handImpulse: 0,
      onSmack: (t, hit) => {
        if (t.state !== 'home' || lane.won || lane.elapsed >= 0 || hit.v.z < 3) return
        t.loosen()
        lane.fired = true
        lane.elapsed = 0
        const v = hit.v.clone().multiplyScalar(1.182)
        // A short underhand lob. Preserve the player's bearing. A run
        // shortens the flight but still clears the lip of the stand.
        const time = (depth - tee - .264) / v.z
        v.y = (shelf + height * .654 - SEAT) / time + GRAVITY * time / 2
        t.body.setLinvel(v, true)
        t.body.setAngvel({ x: -9.3, y: v.x * -.58, z: 1.144 }, true)
        s.sound.play('kick', { at: hit.at, k: .58 })
      },
    })
    const target = (offset: number, high: boolean) => s.add({
      name: high ? 'Gold tin' : 'Pyramid tin', nature: 'loose', object: can(high), cover: 'contents',
      mass: .198, value: high ? 60 : 20, bounce: .183, damping: .93,
      at: [cx + offset, shelf + (high ? 1.5 : .5) * height, z + depth],
      shapes: [{ kind: 'post', r: radius, h: height }],
      onStrike: (t, { by }) => {
        if (!lane.won && !lane.hit && lane.lift < 0 && lane.gold.body.translation().y > shelf + height &&
          this.lanes.some(l => by === l.ball && l.fired && !l.won && l.elapsed < 1)) {
          s.sound.play('clatter', { at: t.home.p })
          lane.hit = true
          lane.elapsed = Math.max(0, lane.elapsed)
        }
        return 0
      },
    })
    const red = [target(-.169, false), target(.169, false)]
    const gold = target(0, true)
    const lane: Lane = { ball: ammo, gold, pieces: [ammo, ...red, gold], elapsed: -1, lift: -1, fired: false, hit: false, won: false }
    return lane
  }

  atCounter(p: THREE.Vector3): boolean {
    return abs(p.x - x) < 3.36 && p.z > z - 2.1 && p.z < z + 4.682 && p.y < 3.34
  }

  underRoof(p: THREE.Vector3): boolean {
    return p.z > z - .64 && this.atCounter(p)
  }

  hint(p: THREE.Vector3): string | undefined {
    if (p.z > z + .55 || p.z < z - 5.58 || p.y > 2.79 || abs(p.x - x) > 3.8) return
    if (this.wait) return 'Tin Can Alley · All three!'
    if (p.z > z - .95 && this.bears.some(b => b.t.state === 'home' && abs(b.t.home.p.x - p.x) < .35)) return 'Tip all three gold tins to win a bear'
    const lane = this.lanes.find(l => abs(l.ball.home.p.x - p.x) < .283)
    if (lane && p.z > z - .99) {
      if (lane.won) return 'Gold down · ' + this.cleared + '/3'
      if (lane.lift >= 0 || lane.elapsed >= RELOAD) return 'Setting up…'
      if (lane.elapsed >= 0) return 'Gold tins · ' + this.cleared + '/3'
      return 'Smack the ball · Topple the gold tin'
    }
    return 'Tin Can Alley · Face a ball'
  }

  reset(): void {
    this.wait = this.cleared = 0
    for (const lane of this.lanes) {
      lane.won = lane.hit = lane.fired = false
      lane.elapsed = lane.lift = -1
    }
    this.score.write(['GOLD   0 / 3'])
  }

  private award(lane: Lane): void {
    const { s } = this
    lane.won = true
    const p = lane.gold.home.p
    const all = ++this.cleared === 3
    s.particles.burst('paper', p, { n: all ? 48 : 17, size: .064, speed: 3.11, life: 1.26,
      color: [0xffbf43, 0xff5544, 0xffe89b], push: { x: 0, y: 2.486, z: -1.587 } })
    this.score.write([all ? 'CLEAN SWEEP!' : 'GOLD   ' + this.cleared + ' / 3'])
    s.sound.play(all ? 'roar' : 'coin', { at: p })
    if (!all) return
    this.wait = 4.4
    const nearest = this.bears[p.x < x ? 0 : 1]!
    const released = nearest.deliver(p.x) || this.bears.some(b => b.deliver(p.x))
    s.events.shout(released ? 'YOU WON A BEAR!' : 'CLEAN SWEEP!', p.clone().setY(2.24))
    if (!s.events.marked('tins')) {
      s.events.mark('tins')
      s.events.reward('Tin Can Alley', 2250)
    }
  }

  /** Wait for an unobstructed return and keep existing insurance
   * claims attached to the pieces between games. */
  private free(lane: Lane): boolean {
    const { physics } = this.s
    const { pieces } = lane
    if (pieces.some(t => physics.held() === t)) return false
    for (const t of pieces) {
      if (physics.world.intersectionWithShape(t.home.p, t.home.q, t.colliders[0]!.shape,
        RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_FIXED, undefined, undefined, undefined,
        c => {
          const o = physics.ownerOf(c)
          return o?.kind !== 'thing' || !pieces.includes(o.thing)
        })) return false
    }
    return true
  }

  private reload(lane: Lane, h: number): void {
    if (lane.lift < 0) {
      if (!this.free(lane)) return
      lane.lift = 0
      lane.fired = lane.hit = false
      for (const t of lane.pieces) t.ride()
    }
    lane.lift += h
    if (lane.lift < RISE) {
      const k = 1 - THREE.MathUtils.smoothstep(lane.lift, 0, RISE)
      for (const t of lane.pieces) {
        const drop = t === lane.ball ? .409 : .885
        t.carried(this.p.copy(t.home.p).setY(t.home.p.y - k * drop), t.home.q)
      }
      return
    }
    // A player can climb onto the counter during the lift, too.
    if (!this.free(lane)) return
    for (const t of lane.pieces) {
      const paid = t.knocked
      // Re-enable before moving. Otherwise the solver briefly drops
      // the top tin through its two neighbours on the first step.
      t.body.setEnabled(true)
      t.reset()
      if (t.body.isDynamic()) t.body.wakeUp()
      t.knocked = paid
    }
    lane.elapsed = lane.lift = -1
    this.s.sound.play('latch', { at: lane.ball.home.p, k: .63 })
  }

  step(h: number): void {
    for (const bear of this.bears) bear.step(h)
    if (this.wait > 0) {
      this.wait = Math.max(0, this.wait - h)
      if (!this.wait) {
        this.cleared = 0
        this.score.write(['GOLD   0 / 3'])
        for (const lane of this.lanes) {
          lane.won = lane.hit = lane.fired = false
          lane.elapsed = RELOAD
        }
      }
    }
    for (const lane of this.lanes) {
      if (lane.won) continue
      if (lane.elapsed < 0) {
        // A tin can wobble while settling without ending a turn.
        if (lane.ball.state === 'home' && (!lane.gold.displaced || lane.gold.body.translation().y >= shelf + height)) continue
        lane.elapsed = 0
      }
      lane.elapsed += h
      if (lane.elapsed >= RELOAD) this.reload(lane, h)
      else if (lane.hit && lane.gold.body.translation().y < shelf + height * .86) this.award(lane)
    }
  }
}
