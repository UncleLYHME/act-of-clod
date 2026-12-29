import * as THREE from 'three'
import { clamp, damp, wrap } from '../core/math.ts'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { FEET, RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import type { Doors } from './doors.ts'
import { Actor } from '../life/actor.ts'
import { somebody, type Character } from '../life/looks.ts'
import { groundAt } from '../life/pavement.ts'

interface Grudge {
  thing: Thing
  /** Null for the goose. */
  actor: Actor | null
  goose: boolean
  /** Slaps left to give. */
  left: number
  time: number
  rest: number
  windup: number
  phase: number
  /** Seconds spent lying down. */
  down: number
  active: boolean
  /** Chosen once at the end of a chase. Null once settled. */
  aside?: THREE.Vector3 | null
}

const OPENERS = ['Oi!', 'My no claims bonus!', 'It was parked!', 'Do you have insurance?!', 'I just washed that!', 'Right. Come here.', 'That was a rental!'] as const
const SLAPS = ['And stay down!', 'That is for the bonnet!', 'And the paintwork!', 'Swap details!', 'Unbelievable!', 'My mother is in there!'] as const

const AGAIN = ['And another thing!', 'I am not finished!', 'You missed!', 'I do pilates!'] as const

/** From the soles up to the middle, with room for a shoe. */
const WAIST = 0.86
const SWING = .16
const P = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
const SHOULDER = new RAPIER.Ball(.3), UPRIGHT = { x: 0, y: 0, z: 0, w: 1 }

function goose(b: Batch): void {
  b.ball(0.34, 0, 0, -0.05, 0xf5f2ea, LOOK.matte, { s: [0.85, 0.8, 1.3] })
  b.pipe([[0, 0.12, 0.26], [0, 0.42, 0.42], [0, 0.74, 0.36], [0, 0.86, 0.44]], 0.085, 0xf5f2ea, LOOK.matte, 12)
  b.ball(0.13, 0, 0.88, 0.46, 0xf5f2ea, LOOK.matte)
  b.put(new THREE.ConeGeometry(0.07, 0.24, 8), 0xe8792a, LOOK.gloss, 0, 0.85, 0.66, { rx: Math.PI / 2 })
  for (const e of [-1, 1]) {
    b.ball(0.025, e * 0.09, 0.93, 0.54, 0x1d1b2b, LOOK.gloss)
    b.box(0.1, 0.025, 0.03, e * 0.07, 0.985, 0.55, 0x5a3420, LOOK.matte, 0, { rz: -e * 0.6 })
    b.ball(0.26, e * 0.38, 0.16, -0.08, 0xe5e0d2, LOOK.matte, { s: [0.3, 0.85, 1.2], rz: -e * 0.7 })
    b.cyl(0.025, 0.025, 0.3, e * 0.12, -0.38, 0, 0xe8792a, LOOK.matte, 6).box(0.14, 0.03, 0.2, e * 0.12, -0.53, 0.05, 0xe8792a, LOOK.matte, 0.01)
  }
}

/** People who saw what you did to their car, and one goose. They get out, they run over, they slap. */
export class Grudges {
  private readonly site: Site
  private readonly doors: Doors
  private readonly pool: Grudge[] = []

  constructor(site: Site, doors: Doors) {
    this.doors = doors
    this.site = site
    for (let i = 0; i < 5; i++) {
      const isGoose = i === 4, actor = isGoose ? null : new Actor(site, site.crowd, { indoors: false, value: 800, grip: 40, mass: 28 })
      if (actor) site.extras.push(actor)
      const thing = actor?.thing ?? site.add({
        name: 'Host, hostile', cover: 'people', value: 1400, nature: 'moved', offstage: true, grip: 40, at: [0, -20, -30 + i], mass: 28, bounce: 0.4,
        shapes: [{ kind: 'post', r: 0.3, h: 1.1 }], debris: { bit: 'paper', color: [0xf5f2ea], n: 12 }, onKnock: (t) => site.sound.play('honk', { at: t.body.translation() }), object: prototype('goose', goose),
      })
      this.pool.push({ thing, actor, goose: isGoose, left: 0, time: 0, rest: 0, windup: 0, phase: i, down: 0, active: false })
    }
  }

  /** Somebody at `at` has had enough. */
  provoke(at: THREE.Vector3, kind: 'motorist' | 'goose', driver: Character | null = null): void {
    const g = this.pool.find((x) => !x.active && x.thing.state === 'gone' && x.goose === (kind === 'goose'))
    if (!g) return
    const t = g.thing
    P.set(at.x, groundAt(at.x, at.z) + WAIST, at.z)
    if (g.actor) {
      const who = driver ?? somebody(this.site.rng, { hat: 'none', fit: 1 })
      // the colour people go when they have seen their bonnet
      g.actor.cast({ ...who, look: { ...who.look, skin: 0xe0604a }, prop: 'none' }, P, 0, 'Motorist with a point')
      // Pull back, reach full extension on contact, then recoil.
      g.actor.gesture = l => {
        const follow = g.rest > .72
        if (!g.windup && !follow) return
        const k = follow ? THREE.MathUtils.smoothstep(g.rest, .72, .91) :
          THREE.MathUtils.smoothstep(g.windup, .055, SWING)
        l.armR = .7 + .88 * k
        l.elbowR = 1.74 - 1.68 * k
        l.outR = -.24 * k
        l.lean = -.06 + .29 * k
        l.spin = -.32 + .67 * k
      }
    } else t.appear(P)
    g.active = true
    g.left = g.goose ? 6 : 3
    g.time = 0
    g.rest = 0.6
    g.windup = 0
    g.down = 0
    g.aside = undefined
    this.site.sound.play(g.goose ? 'honk' : 'oi', { at })
    this.site.events.shout(g.goose ? 'HONK.' : this.site.rng.pick(OPENERS), at.clone().setY(at.y + 1.6))
  }

  /** Somebody is still on their way over. */
  get coming(): boolean {
    return this.pool.some((g) => g.active && g.thing.state !== 'gone' && g.left > 0 && g.time < 14)
  }

  step(h: number): void {
    const you = this.site.events.claimant()
    for (const g of this.pool) {
      const t = g.thing
      if (!g.active || t.state === 'gone') continue
      g.time += h
      if (t.state === 'loose') {
        g.windup = 0
        g.down += h
        if (g.down < 1.5 || g.left <= 0 || g.time > 14) continue
        g.down = 0
        P.copy(t.body.translation() as THREE.Vector3)
        t.stand(P.setY(groundAt(P.x, P.z) + WAIST))
        if (g.actor) g.actor.down = 0
        this.site.sound.play(g.goose ? 'honk' : 'oi', { at: P })
        this.site.events.shout(g.goose ? 'HONK!!' : this.site.rng.pick(AGAIN), P.clone().setY(P.y + 1.5))
      }
      g.rest -= h
      P.copy(t.body.translation() as THREE.Vector3)
      D.set(0, 0, 0)
      const tired = g.left <= 0 || g.time > 14
      if (you && !tired) D.copy(you).sub(P)
      const flat = Math.hypot(D.x, D.z), high = D.y
      // Check for each attacker. The first swing can put the player
      // on the floor before the second motorist has taken their turn.
      const chasing = you && !tired && this.site.events.canSlap()
      const close = chasing && flat < 1.35 && Math.abs(high) < 2
      const walking = close && this.site.events.pedestrian()
      // A pedestrian can step away during the wind-up or get behind
      // a closed door. A passing sling shot still gets the old volley.
      const reach = walking && flat < 1.02 && Math.abs(high) < 1.35 && g.rest <= SWING &&
        !this.site.physics.world.castRay(new RAPIER.Ray(P, D), 1, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET, undefined, t.body)
      g.windup = reach ? g.windup + h : 0
      if (close && g.rest <= 0 && (!walking || g.windup >= SWING)) {
        g.left--
        g.rest = 0.95
        this.site.sound.play('slap', { at: P })
        this.site.sound.play(g.goose ? 'honk' : 'oi', { at: P })
        this.site.events.shout(g.goose ? 'HONK!' : this.site.rng.pick(SLAPS), P.clone().setY(P.y + 1.5))
        this.site.events.slap(g.goose ? 'Pecked by the host' : 'Slapped by a motorist', D.clone().setY(0).normalize(), g.goose)
      }
      const run = chasing && flat > 0.9 ? clamp(flat * 0.7, g.goose ? 7.5 : 5.6, 15) : 0
      if (run) D.setY(0).normalize()
      // walls stop them; furniture and cars do not
      if (run && this.blocked(P, D)) {
        if (Math.abs(D.x) > Math.abs(D.z)) D.set(0, 0, Math.sign(D.z) || 1)
        else D.set(Math.sign(D.x) || 1, 0, 0)
        if (this.blocked(P, D)) D.set(0, 0, 0)
      }
      const pace = tired ? this.giveWay(g, h) : run
      const leaving = tired && pace > 0
      g.phase += h * (pace ? 13 : 5)
      t.before.copy(D).multiplyScalar(pace)
      P.addScaledVector(D, pace * h)
      if (g.actor) {
        const { actor } = g
        actor.at.copy(P).setY(damp(P.y, groundAt(P.x, P.z) + WAIST, 14, h))
        if (you && !tired) actor.yaw = Math.atan2(you.x - P.x, you.z - P.z)
        if (leaving) actor.turn(Math.atan2(D.x, D.z), 16, h)
        if (tired) actor.do(leaving ? 'walk' : 'sulk')
        else actor.do(g.windup || g.rest > 0.7 ? 'box' : run ? 'chase' : 'argue')
        actor.paces(pace * h)
        actor.place(h)
        continue
      }
      const hop = leaving ? .075 : tired ? 0 : run ? .24 : .12
      P.y = groundAt(P.x, P.z) + WAIST + Math.abs(Math.sin(g.phase)) * hop - .3
      t.body.setNextKinematicTranslation(P)
      if (you && !tired) t.yaw = Math.atan2(you.x - P.x, you.z - P.z)
      if (leaving) t.yaw += damp(0, wrap(Math.atan2(D.x, D.z) - t.yaw), 16, h)
      t.body.setNextKinematicRotation(Q.setFromAxisAngle(UP, t.yaw + Math.sin(g.phase) * (tired ? 0 : 0.35)))
    }
  }

  /** A chase can end right in a doorway while the visitor is upstairs.
   * Step out of the lane before they come back, clear of the swing. */
  private clearOfDoor(g: Grudge): THREE.Vector3 | null {
    const door = this.doors.entranceAt(P)
    const shape = door?.spec.shapes[0]
    if (!door || shape?.kind !== 'box') return null
    const { p, q } = door.home, half = shape.half[0]
    const { x, z } = D.copy(P).sub(p).applyQuaternion(Q.copy(q).invert())
    if (Math.abs(x) > half + .35 || Math.abs(z) > half * 2 + .45) return null
    // Prefer the handle side. A mirror or a clothes rail might leave
    // only a short step, or enough room only on the far side of the hinge.
    let best = Math.abs(x), target: THREE.Vector3 | null = null
    for (const side of [1, -1]) for (const depth of [.8, 1.5, .4]) {
      const across = side * (half + .45) - x, along = (z < 0 ? -1 : 1) * Math.max(depth, Math.abs(z)) - z
      D.set(across, 0, along).applyQuaternion(q)
      const hit = this.site.physics.world.castShape(P, UPRIGHT, D, SHOULDER, 0, 1, false, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET, undefined, g.thing.body)
      const k = hit ? Math.max(0, hit.time_of_impact - .02) : 1
      const clear = Math.abs(x + k * across)
      if (clear <= best) continue
      target = P.clone().addScaledVector(D, k)
      if (!hit) return target
      best = clear
    }
    return target
  }

  private giveWay(g: Grudge, h: number): number {
    if (g.aside === undefined) g.aside = this.clearOfDoor(g)
    if (!g.aside) return 0
    D.copy(g.aside).sub(P).setY(0)
    const far = D.length()
    if (far < .01) { g.aside = null; return 0 }
    D.divideScalar(far)
    return Math.min(3, far / h)
  }

  private blocked(p: THREE.Vector3, d: THREE.Vector3): boolean {
    if (d.lengthSq() < 0.1) return false
    return this.site.physics.world.castRay(new RAPIER.Ray(p, d), 0.8, true, RAPIER.QueryFilterFlags.ONLY_FIXED | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS) !== null
  }

  reset(): void {
    for (const g of this.pool) g.active = false
  }
}
