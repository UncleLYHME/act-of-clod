import { Vector3 } from 'three'
import { TOE } from '../actor/front-kick.ts'
import { clamp, wrap } from '../core/math.ts'
import { FEET, RAPIER, type Physics } from '../physics/physics.ts'
import type { Actor } from './actor.ts'
import type { Act } from './acts.ts'
import type { Prop } from './body.ts'
import type { Limbs } from './crowd.ts'

export interface Company { wave?: Actor; kick: boolean }
export interface Reply { from: Vector3; age: number; turn: number }

const listening = new Set<Act>(['walk', 'run', 'stand', 'chat', 'lookout', 'scratch', 'stretch', 'sit', 'drink',
  'text', 'call', 'wave', 'hail', 'gawp', 'point', 'cheer', 'hooray', 'dance', 'peer'])
const freeHand = new Set<Prop>(['none', 'case', 'phone', 'mug', 'cornet', 'bags', 'balloon', 'foam', 'umbrella'])
const from = new Vector3(), delta = new Vector3()

/** Keep the other hand on the case, coffee or phone. Never take over
 * the hands of someone carrying a pane or straining at a rope. */
function available(a: Actor): boolean {
  return a.up && !a.gesture && listening.has(a.act) && freeHand.has(a.fig.prop)
}

/** Sight and reach are different. Ignore the player's own capsule and
 * invisible triggers. A window admits a wave but stops a boot. */
function clear(physics: Physics, pos: Vector3, a: Actor, eye: boolean): boolean {
  from.copy(pos).y += eye ? .68 : -.41
  delta.copy(a.at).y += eye ? .56 : -.38
  const ray = new RAPIER.Ray(from, delta.sub(from))
  return !physics.world.castRay(ray, 1, true, undefined, FEET, undefined, a.thing.body, c => {
    const owner = physics.ownerOf(c)
    return owner?.kind === 'thing' && (!eye || owner.thing.spec.nature !== 'glass')
  })
}

type Group = readonly { actor: Actor }[]

/** Favour the person under the camera heading over somebody walking
 * past the edge of the picture. Ask just one neighbour to respond. */
export function company(physics: Physics, pos: Vector3, yaw: number, street: Group, indoors: Group, extras: readonly Actor[]): Company {
  const u = Math.sin(yaw), v = Math.cos(yaw), result: Company = { kick: false }
  let best = Infinity
  const consider = (a: Actor) => {
    if (!a.up || a.at.distanceToSquared(pos) > 10 ** 2) return
    const x = a.at.x - pos.x, z = a.at.z - pos.z
    const ahead = x * u + z * v, across = Math.abs(x * v - z * u)
    if (ahead < .12 || across > ahead * .72 + .16) return
    const shin = (across - TOE.side) ** 2 + Math.max(0, ahead - TOE.reach) ** 2
    if (!result.kick && shin < (.27 + TOE.radius) ** 2 && Math.abs(a.at.y - pos.y) < .43) result.kick = clear(physics, pos, a, false)
    const cost = ahead + across * 2.6 + Math.abs(a.at.y - pos.y)
    if (cost >= best || !available(a)) return
    const facing = a.yaw + a.eyes.turn
    if (x * Math.sin(facing) + z * Math.cos(facing) > .2 * Math.hypot(x, z)) return
    if (!clear(physics, pos, a, true)) return
    result.wave = a
    best = cost
  }
  for (const c of street) consider(c.actor)
  for (const c of indoors) consider(c.actor)
  for (const a of extras) consider(a)
  return result
}

/** Answer on top of the existing activity. Their route, prop and stride
 * continue to belong to whoever is directing them. */
export function answering(a: Actor, dt: number): Reply | undefined {
  const r = a.reply
  if (!r || !available(a) || (r.age += dt) > 1.19) return
  r.turn = clamp(wrap(Math.atan2(r.from.x - a.at.x, r.from.z - a.at.z) - a.yaw), -1.16, 1.16)
  return r
}

/** Look up first. The normal pose smoothing handles the rise and fall. */
export function waveBack(l: Limbs, { age, turn }: Reply): void {
  l.turn = turn
  l.nod = -.062 + .112 * Math.sin(age * 7)
  if (age < .14) return
  // Someone already hailing with the right arm can lower that hand.
  if (l.outR > 2) l.outR = .45
  l.armL = .16
  l.outL = 2.54 + .51 * Math.sin((age - .14) * 13)
  l.elbowL = .21
  l.roll -= .08
}
