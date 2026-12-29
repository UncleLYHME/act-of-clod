import * as THREE from 'three'
import { RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { DECK, TIDE, NORTH, SOUTH } from './chart.ts'
import { Crossing, HULL } from './crossing.ts'
import { callBox, launch, type CallBox } from './launch.ts'
import { Helm } from './helm.ts'
import { Commuters } from './commuters.ts'
import { Aisle } from './aisle.ts'
import type { Water } from './water.ts'

const closed = 'Ferry out of service'
const upright = new THREE.Quaternion()
const channel = new RAPIER.Cuboid(1.85, 1.61, 1.04)

/** Wait for both feet on the boards before casting off. The kinematic
 * deck supplies the floor velocity to the same walker as the street. */
export class Ferry {
  readonly boat: Thing
  readonly route = new Crossing()
  readonly helm = new Helm()
  readonly aisle: Aisle
  private readonly commuters: Commuters
  private readonly boxes: CallBox[]
  private readonly s: Site
  private readonly startle: (x: number, z: number) => void
  private readonly water: Water
  private readonly at = new THREE.Vector3()
  private horn = -10
  private spray = 0
  private wash = 0
  private boarded = false
  private carried = false

  constructor(s: Site, water: Water, startle: (x: number, z: number) => void) {
    this.startle = startle
    this.s = s
    this.water = water
    const box = (side: 1 | -1) => callBox(s, side, water.reflection, bank => this.boat.state === 'home' ? this.route.call(bank) : 'closed')
    this.boxes = [box(1), box(-1)]
    this.commuters = new Commuters(s)
    this.boat = launch(s, water.reflection, this.helm, this.commuters, () => this.whistle(true))
    this.aisle = new Aisle(this.boat)
  }

  draw(dt: number): void {
    this.commuters.draw(this.boat, this.route, this.helm.pressed, dt)
  }

  reset(): void {
    this.commuters.reset()
    this.route.reset()
    this.boat.before.setScalar(0)
    this.helm.pressed = this.horn = -10
    this.helm.panel(this.boat, this.s.time, this.horn, 0)
    this.wash = this.spray = 0
    this.carried = this.boarded = false
    this.water.ferry.set(this.route.z, 0)
    for (const box of this.boxes) box.show(box.side === this.route.bank)
  }

  private whistle(manual = false): void {
    if (this.boat.state !== 'home') return
    const at = this.boat.body.translation()
    if (manual) {
      this.helm.pressed = this.s.time
      this.s.sound.play('tick', { at })
      this.s.sound.play('hoot', { at })
    } else {
      if (this.s.time - this.horn < 1.97) return
      this.horn = this.s.time
      this.s.sound.play('foghorn', { at })
    }
    this.startle(at.x, at.z)
  }

  private aboard(p: THREE.Vector3, margin: number): boolean {
    return Math.abs(p.x) < 1.62 && Math.abs(p.z - this.route.z) < HULL - margin && p.y > DECK + .72 && p.y < DECK + 2.6
  }

  onDeck(p: THREE.Vector3): boolean {
    return this.boat.state === 'home' && p.z < SOUTH && p.z > NORTH && this.aboard(p, -.15)
  }
  get unloading(): boolean { return this.carried && !this.route.moving }

  /** Walk under the awning at eye height. Look down at the instrument
   * panel only when facing it, even if running across the boat. */
  incline(p: THREE.Vector3, yaw: number): number | null {
    if (Math.abs(p.z - this.route.z) > 1.85 || !this.onDeck(p)) return null
    const valve = this.helm.cap.position
    const x = p.x - valve.x, z = p.z - this.route.z
    const distance = Math.hypot(x, z), ahead = z * Math.cos(yaw) - x * Math.sin(yaw)
    const facing = THREE.MathUtils.smoothstep(ahead / Math.max(.01, distance), .66, .98)
    return -facing * (1 - THREE.MathUtils.smoothstep(distance, .72, 1.25)) * Math.min(1.19, .45 / Math.max(.18, distance))
  }

  hint(p: THREE.Vector3): string | undefined {
    const r = this.route
    if (this.boat.state !== 'home') {
      if (p.distanceToSquared(this.boat.body.translation()) < 13 ||
        (Math.abs(p.x) <= 3.6 && Math.min(Math.abs(p.z - SOUTH), Math.abs(p.z - NORTH)) < 4.5)) return closed
      return
    }
    for (const box of this.boxes) if (p.distanceToSquared(box.thing.home.p) < 2.85) return 'Smack to call the ferry'
    if (this.onDeck(p)) {
      if (r.stopped) return 'Waiting for the channel to clear'
      if (r.moving) return r.to < 0 ? 'Northbound · Fish market' : 'Southbound · Promenade'
      if (this.unloading) return r.bank < 0 ? 'Fish market · Walk ashore' : 'Promenade · Walk ashore'
      if (r.departing) return r.to < 0 ? 'Leaving for the fish market' : 'Leaving for the promenade'
      if (Math.abs(p.z - r.z) > 1.97) return 'Step into the middle'
      return 'Ferry · All aboard!'
    }
    if (Math.abs(p.x) > 3.6 || Math.min(Math.abs(p.z - SOUTH), Math.abs(p.z - NORTH)) > 4.5) return
    const side = p.z > (SOUTH + NORTH) / 2 ? 1 : -1
    if (!r.moving && side === r.bank) return 'Walk aboard to cross'
    return r.moving && side === r.to ? 'Ferry arriving' : 'Smack the red call button'
  }

  private vehicleAhead(): boolean {
    const { route, boat, s: { physics } } = this
    if (!route.moving && !route.departing) return false
    // The bow travels up to .76 m under braking. Check the actual bumpers,
    // including parked cars and vehicles that are crossing broadside.
    // Shorten the probe on approach. A car on the quay cannot block
    // docking unless its bumper actually sticks out over the water.
    const edge = route.to > 0 ? SOUTH : NORTH
    const bow = route.z + route.to * HULL
    const reach = Math.min(1.86, route.to * (edge - bow))
    channel.halfExtents.z = (reach + .22) / 2
    this.at.set(0, 1.85, bow + route.to * (reach - channel.halfExtents.z))
    return !!physics.world.intersectionWithShape(this.at, upright, channel, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined, undefined, boat.body, c => {
        const o = physics.ownerOf(c)
        return o?.kind === 'thing' && !!o.thing.spec.axles
      })
  }

  step(h: number): void {
    const { s, route, boat, water } = this
    this.helm.panel(boat, s.time, this.horn, h)
    if (boat.state !== 'home') {
      this.carried = this.boarded = false
      route.halt()
      water.ferry.set(route.z, 0)
      for (const box of this.boxes) box.show(false)
      return
    }
    const walker = s.events.pedestrian(), person = walker?.pos
    const riding = !!walker?.grounded && this.aboard(walker.pos, .73)
    const inFront = person ? route.to * (person.z - route.z) : 0
    const blocked = !!person && person.y < DECK + .59 && Math.abs(person.x) < 2.06 &&
      inFront > 0 && inFront < HULL + 1.67
    const signal = route.step(h, riding, blocked || this.vehicleAhead())
    if (signal === 'leave') {
      this.carried = false
      this.boarded = riding
      this.whistle()
    }
    if (signal === 'stop') this.whistle()
    if (!person || !this.aboard(person, -.15)) this.boarded = false
    // Count time on the water separately from a non-stop crossing.
    // A diver can get back up. A caller boarding as we dock and someone
    // interrupting the departure bell have yet to make the crossing.
    // A fallen rider has no walking body until they stand back up.
    if (person) {
      if (!this.onDeck(person)) this.carried = false
      else if (route.moving && Math.abs((route.to > 0 ? SOUTH : NORTH) - route.z) > HULL + 1) this.carried = true
    }
    if (signal === 'moored') {
      s.sound.play('toll', { at: boat.body.translation() })
      if (this.boarded && !s.events.marked('ferry')) {
        s.events.mark('ferry')
        s.events.reward('Free passage', 1250)
      }
    }
    for (const box of this.boxes) box.show(!route.moving && route.bank === box.side)
    water.ferry.set(route.z, route.speed)
    const heave = Math.sin(s.time * 2.1) * .021
    this.at.set(0, DECK + heave, route.z)
    boat.before.copy(this.at).sub(boat.body.translation()).multiplyScalar(1 / h)
    boat.body.setNextKinematicTranslation(this.at)
    if ((this.wash -= h) <= 0 && Math.abs(route.speed) > 1.8) {
      this.wash = .433
      s.sound.play('wash', { at: this.at.setY(TIDE), k: Math.abs(route.speed) * .095 })
    }
    if ((this.spray -= h) <= 0 && Math.abs(route.speed) > 2.2) {
      this.spray = .153
      const z = route.z + Math.sign(route.speed) * 2.45
      for (const e of [-1, 1]) water.splash(e * 1.61, z, .49)
    }
  }
}
