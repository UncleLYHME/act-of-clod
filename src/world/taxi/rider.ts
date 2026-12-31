import * as THREE from 'three'
import { makeRng, wrap } from '../../core/math.ts'
import { Actor, FEET } from '../../life/actor.ts'
import { somebody } from '../../life/looks.ts'
import { RAPIER } from '../../physics/physics.ts'
import type { Site } from '../context.ts'
import type { Rank } from './ranks.ts'

const people = [
  { hat: 'glasses', garment: 'scarf', coat: 0xc84d49, build: 5 },
  { hat: 'none', garment: 'tie', coat: 0x388ea6, build: 0 },
  { hat: 'cap', garment: 'dungarees', coat: 0xe1a32a, build: 5 },
  { hat: 'headphones', garment: 'none', coat: 0x935aa8, build: 0 },
  { hat: 'bobble', garment: 'scarf', coat: 0x3a9a8e, build: 5 },
  { hat: 'bowler', garment: 'tie', coat: 0x816244, build: 0 },
  { hat: 'glasses', garment: 'coat', coat: 0x387ad0, build: 5 },
  { hat: 'sun', garment: 'dress', coat: 0xc74886, build: 0 },
  { hat: 'none', garment: 'rucksack', coat: 0xeab548, build: 0 },
  { hat: 'cap', garment: 'none', coat: 0x478668, build: 5 },
  { hat: 'glasses', garment: 'apron', coat: 0x8a529d, build: 5 },
  { hat: 'hard', garment: 'hivis', coat: 0x344972, build: 0 },
] as const
const space = new RAPIER.Capsule(.43, .28), upright = new THREE.Quaternion()

/** A person at each rank who can be knocked off their feet like any
 * other pedestrian. A replacement waits for a clear patch of pavement. */
export class Rider {
  readonly actor: Actor
  readonly origin: Rank
  private readonly s: Site
  private readonly face: number
  private missing = 0
  private pace = 0
  private readonly p = new THREE.Vector3()
  private destination?: Rank
  private returning = false
  private aside?: THREE.Vector3

  constructor(s: Site, rank: Rank, i: number) {
    this.s = s
    this.origin = rank
    this.face = rank.yaw - Math.PI / 2
    const rng = makeRng(95812 + i)
    const a = this.actor = new Actor(s, s.crowd, { indoors: false, rng })
    a.who = somebody(rng, { ...people[i], prop: 'none', shorts: false })
    if (['bun', 'afro', 'quiff'].includes(a.who.look.cut)) a.who.look.cut = 'short'
    s.extras.push(a)
  }

  reset(): void {
    this.destination = undefined
    this.aside = undefined
    this.missing = this.pace = 0
    this.returning = false
    this.actor.cast(this.actor.who, this.origin.queue, this.face, 'Taxi passenger')
  }

  get ready(): boolean {
    return !this.aside && this.actor.up && this.actor.at.distanceToSquared(this.origin.queue) < .25
  }

  /** Return a missed pick-up to the queue. After a wreck, wait until
   * the spot is clear again before calling for the next cab. */
  retry(aside?: THREE.Vector3): void {
    this.aside = aside === this.origin.queue ? undefined : aside
    this.returning = true
    this.missing = 0
  }

  delivered(to: Rank): void { this.destination = to }

  idle(h: number, hail: boolean): void {
    const { actor: a, origin, s, destination } = this
    if (a.up && this.aside) {
      if ((this.missing += h) < 6 || a.at.distanceToSquared(s.eye) < 10 ** 2 && a.at.distanceToSquared(origin.queue) > 20 ** 2) {
        if (this.walk(this.aside, undefined, h, this.face)) a.do('lookout')
        return
      }
      a.leave()
    }
    if (!a.up) {
      if (destination || (this.missing += h) < 6) return
      this.missing = 5.5
      if (!s.physics.world.intersectionWithShape(origin.queue, upright, space,
        RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, a.thing.body)) this.reset()
      return
    }
    if (destination) {
      if (this.walk(destination.exit, destination, h, destination.yaw + 1.28)) a.do('lookout')
      return
    }
    if (this.returning) this.returning = !this.walk(origin.queue, origin, h, this.face)
    if (this.returning) return
    a.turn(this.face - (hail ? .31 : 0), 6, h)
    a.do(hail ? 'wave' : 'stand')
    a.place(h)
  }

  /** Short strides at the door while turning square to the handle. */
  walk(to: THREE.Vector3, rank: Rank | undefined, h: number, facing: number): boolean {
    const { actor: a, s } = this
    const dx = to.x - a.at.x, dz = to.z - a.at.z, gap = Math.hypot(dx, dz)
    const angle = gap < .22 ? facing : Math.atan2(dx, dz)
    a.turn(angle, 13, h)
    const step = Math.min(gap, 1.97 * h * Math.max(0, Math.cos(a.yaw - angle)))
    if (gap > .012 && step > .0001) {
      this.p.lerpVectors(a.at, to, step / gap)
      if (rank) this.p.y = FEET + rank.ground(this.p.z)
      a.at.copy(this.p)
      a.do('walk')
      a.paces(step)
      if ((this.pace -= step) <= 0) {
        this.pace += .764
        s.sound.play('step', { at: a.at, k: .34 })
      }
    } else a.do('stand')
    a.place(h)
    return gap < .024 && Math.abs(wrap(facing - a.yaw)) < .1
  }
}
