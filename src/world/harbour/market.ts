import * as THREE from 'three'
import { clamp, makeRng } from '../../core/math.ts'
import { Actor, FEET } from '../../life/actor.ts'
import { somebody } from '../../life/looks.ts'
import { RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { arcade, BAYS, COUNTER } from './arcade.ts'
import { catchOfDay, STOCK } from './fish.ts'
import type { Reflection } from './reflection.ts'
import { stockroom } from './stockroom.ts'
import { service } from './service.ts'
import { BOX, counter, hamper, ICE } from './trays.ts'

interface Stall {
  x: number
  index: number
  light: (on: boolean) => void
  stock: Lot[]
  packed: boolean
  surprise: number
  bell: ReturnType<typeof service>
  seller?: Actor
}

interface Lot {
  t: Thing
  tail: THREE.Mesh
  flight: number
  struck: boolean
  caught: boolean
  lastY: number
}

/** Each fish flies on its own velocity from the hand. It can catch a
 * rim, bounce out, or land in somebody else's crate. Score only below
 * the rim, never for brushing the outside. */
export class Market {
  private readonly s: Site
  private readonly clock: (time: number) => void
  private readonly stalls: Stall[] = []
  private packed = 0
  private pending = false
  private readonly p = new THREE.Vector3()

  constructor(s: Site, mirror: Reflection) {
    this.s = s
    this.clock = arcade(s, mirror)
    for (const side of [-1, 1]) for (const [i, bay] of BAYS.entries()) {
      const x = side * bay
      stockroom(s, x, i)
      counter(s, x, i)
      const bell = service(s, x - 1.602 * side, at => this.order(stall, at))
      const stall: Stall = { x, bell, index: i, packed: false, surprise: 0, stock: [], light: hamper(s, x, this.stalls.length + 1) }
      this.stalls.push(stall)
      for (let j = -1; j <= 1; j++) this.fill(stall, j)
    }
  }

  private fill(stall: Stall, j: number): void {
    const { s } = this, kind = STOCK[stall.index]!, { object, tail } = catchOfDay(kind)
    const t = s.add({
      name: ['Wild salmon', 'Red mullet', 'Mackerel'][stall.index]!, nature: 'bolted', value: 85, cover: 'contents',
      object, at: [stall.x + j * .966, 1.165, COUNTER + .471], ry: j < 0 ? Math.PI : 0, grip: 3, mass: 2.5,
      shapes: [{ kind: 'box', half: [.328, .1, .084] }], damping: .56, bounce: .14, friction: .57, handImpulse: 0,
      onSmack: (t, hit) => {
        if (t.state === 'gone') return
        t.loosen()
        // A flat palm scoops up from the bed of ice. The player chooses
        // the bearing. Running into the swing will overshoot the tray.
        const v = hit.v.clone().multiplyScalar(1.139).setY(5.17)
        t.body.setLinvel(v, true)
        t.body.setAngvel({ x: 7.43, y: .42 * j, z: 1.41 * j }, true)
        s.sound.play('splat', { at: hit.at })
        s.particles.burst('cube', hit.at, { n: 11, speed: 3.04, size: .049, life: .49, color: ICE, push: { x: v.x * .18, y: 1.78, z: v.z * .18 } })
        lot.lastY = t.body.translation().y
        lot.caught = false
        lot.flight = 0
        lot.struck = true
        stall.surprise = 1.35
        this.pending = true
      },
      onKnock: t => {
        if (!lot.struck) s.sound.play('splat', { at: t.body.translation() })
      },
    })
    const lot = { t, tail, flight: 0, struck: false, caught: false, lastY: t.home.p.y }
    stall.stock.push(lot)
  }

  /** Call for another try. Leave completed lots and anything still in
   * flight alone. Nobody can earn the insurance on a fish twice. */
  private order(stall: Stall, at: THREE.Vector3): void {
    const { s } = this
    const loading = stall.stock.filter(o => !o.struck && o.t.state === 'loose')
    if (stall.packed || !loading.length) return
    s.later(.46, () => {
      const { physics } = s
      if (stall.packed) return
      let put = 0
      for (const item of loading) {
        const { t } = item
        if (t.state !== 'loose' || item.struck || physics.held() === t) continue
        if (physics.world.intersectionWithShape(t.home.p, t.home.q, t.colliders[0]!.shape,
          RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, t.body)) continue
        t.reset()
        t.knocked = true
        item.lastY = t.home.p.y
        item.caught = false
        s.particles.burst('cube', t.home.p, { n: 7, speed: 1.37, life: .38, size: .047, color: ICE })
        put++
      }
      s.events.shout(put ? 'Fresh fish!' : 'Clear the counter', at.setY(2.08))
      if (put) s.sound.play('cubes', { at, k: .71 })
    })
  }

  staff(): void {
    for (const stall of this.stalls) {
      stall.seller = new Actor(this.s, this.s.crowd, { indoors: false })
      this.s.extras.push(stall.seller)
    }
  }

  reset(): void {
    this.packed = 0
    this.pending = false
    const r = makeRng(654)
    for (const stall of this.stalls) {
      stall.surprise = 0
      stall.packed = false
      stall.light(false)
      for (const item of stall.stock) {
        item.flight = item.tail.rotation.y = 0
        item.lastY = item.t.home.p.y
        item.struck = item.caught = false
        item.t.spec.object!.userData.stir++
      }
      const { x, index: i, seller } = stall
      const who = somebody(r, { garment: 'apron', hat: i % 2 ? 'bobble' : 'cap', coat: STOCK[i]!.bar, prop: 'none', shorts: false, pattern: 0, build: x < 0 ? 3 : 1 })
      seller?.cast(who, new THREE.Vector3(x + Math.sign(x) * 1.379, FEET, COUNTER - 1.024), -.236 * Math.sign(x), 'Fishmonger')
      seller?.do('chat')
    }
  }

  underRoof(p: THREE.Vector3): boolean {
    return p.y < 4.17 && p.z > -219.86 && p.z < -209.53 && Math.abs(p.x) < 16.58
  }

  /** Look just far enough down to see what the palm can reach. Lift
   * back towards the crates when the fish leaves the ice. */
  incline(p: THREE.Vector3, heading: number): number | null {
    if (!this.underRoof(p) || Math.abs(p.x) <= 3 || p.z <= COUNTER - .64) return null
    const st = this.stalls.find(st => Math.abs(st.x - p.x) <= 2.16)
    if (!st || st.packed) return 0
    const ease = THREE.MathUtils.smoothstep, z = p.z - COUNTER
    const close = ease(z, .38, .86) * (1 - ease(z, .97, 1.78))
    const across = 1 - ease(Math.abs(p.x - st.x), 1.18, 2.16)
    return -.492 * close * across * ease(Math.cos(heading), .65, .94) * (1 - ease(st.surprise, 0, .39))
  }

  hint(p: THREE.Vector3): string | undefined {
    if (p.y > 4 || p.z > -205.5 || Math.abs(p.x) > 19) return
    if (this.packed === this.stalls.length) return 'Fish market · All packed!'
    const score = this.packed + '/' + this.stalls.length
    if (p.z < COUNTER + 2.8 && p.z > COUNTER - .43) {
      const stall = this.stalls.find(st => Math.abs(st.x - p.x) <= 2.16)
      if (stall?.packed) return 'Packed · ' + score
      if (stall && Math.abs(p.x - stall.bell.thing.home.p.x) < .367) return 'Ring for fresh fish'
      if (stall?.stock.some(l => l.t.state === 'home')) return 'Smack fish into a crate · ' + score
      if (stall && stall.stock.some(l => !l.struck)) return 'Ring the brass bell to restock'
    }
    return 'Fish market · ' + score + ' crates filled'
  }

  private delivered(stall: Stall, lot: Lot): void {
    lot.caught = true
    const { s } = this
    s.sound.play('splat', { at: this.p, k: .68 })
    if (stall.packed) return
    stall.packed = true
    stall.light(true)
    stall.surprise = 2.31
    this.packed++
    const sold = this.packed === this.stalls.length
    s.sound.play(sold ? 'roar' : 'coin', { at: this.p })
    const p = this.p.clone().setY(1.031)
    s.particles.burst('paper', p, { n: 21, size: .077, speed: 3.45, life: 1.46, color: [0xfeebae, 0xf8ab2e, 0x37d7b1], push: { x: 0, y: 2, z: 0 } })
    s.events.shout(sold ? 'ALL PACKED!' : 'Caught! ' + this.packed + '/' + this.stalls.length, p.clone().setY(2.42))
    if (!s.events.attribute(lot.t)) {
      s.events.mark('packed')
      s.events.reward(sold ? 'All packed' : 'Special delivery', sold ? 3750 : 750)
    }
  }

  step(h: number): void {
    for (const st of this.stalls) st.bell.step(h)
    if (!this.pending) return
    this.pending = false
    for (const stall of this.stalls) for (const lot of stall.stock) {
      if (!lot.struck) continue
      if (lot.t.state !== 'loose') { lot.struck = false; continue }
      // The tail settles before a deflection off the rim has come down.
      lot.flight += h
      if (lot.flight < 1 || lot.tail.rotation.y) {
        lot.tail.rotation.y = .58 * Math.sin(31 * lot.flight) * clamp((1 - lot.flight) * 2.5)
        lot.t.spec.object!.userData.stir++
      }
      const p = this.p.copy(lot.t.body.translation() as THREE.Vector3)
      if (lot.lastY >= BOX.rim - .123 && p.y < BOX.rim - .123 && Math.abs(p.z - BOX.z) < BOX.depth) {
        const goal = this.stalls.find(st => Math.abs(p.x - st.x) < BOX.x)
        if (goal) this.delivered(goal, lot)
      }
      lot.lastY = p.y
      if (lot.caught || lot.flight >= 3 || lot.flight > 1 && (p.y < .26 || !lot.t.moving)) {
        lot.tail.rotation.y = 0
        lot.struck = false
      } else this.pending = true
    }
  }

  draw(dt: number, eye: THREE.Vector3): void {
    this.clock(this.s.time)
    const p = eye.z < -151 ? this.s.events.claimant() : null
    for (const stall of this.stalls) {
      stall.surprise = Math.max(0, stall.surprise - dt)
      const f = stall.seller
      if (!f?.up || eye.distanceToSquared(f.at) > 62 ** 2) continue
      const close = p && p.z > f.at.z && p.distanceToSquared(f.at) < 20
      f.eyes.turn = close ? clamp(Math.atan2(p.x - f.at.x, p.z - f.at.z) - f.yaw, -.88, .88) : 0
      f.eyes.nod = close ? .116 : .016
      const waving = Math.sin(this.s.time * .95 + stall.x) > .888
      f.do(stall.surprise ? stall.packed ? 'hail' : 'duck' : close || waving ? 'wave' : 'chat')
    }
  }
}
