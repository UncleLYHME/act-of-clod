import { pitchAt } from '../world/football.ts'
import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { FEET, RAPIER } from '../physics/physics.ts'
import type { Boot, Instep } from '../actor/gait.ts'
import { extension, FULL_STRETCH, KNEE_UP, TOE, type FrontKick } from '../actor/front-kick.ts'
import type { FlingWorld } from './fling.ts'
import type { Contact } from './smack.ts'

const ankle = new THREE.Vector3(), to = new THREE.Vector3()
const toe = new RAPIER.Ball(TOE.radius), flat = new THREE.Quaternion()

/** No target lock. Choose a leg at the start, then sweep the shoe again
 * as it extends. The first solid surface, including glass, ends the kick. */
function sweep({ physics, walker }: FlingWorld, yaw: number, left: boolean, distance: number) {
  const dir = to.set(Math.sin(yaw), 0, Math.cos(yaw))
  const side = left ? TOE.side : -TOE.side
  ankle.set(dir.z * side, TOE.height - .88, -dir.x * side).add(walker.pos)
  const hit = physics.world.castShape(ankle, flat, dir, toe, 0, distance, true, undefined, FEET,
    undefined, undefined, c => physics.ownerOf(c)?.kind === 'thing')
  if (!hit) return
  const owner = physics.ownerOf(hit.collider)
  if (owner?.kind !== 'thing' || owner.thing.state === 'gone') return
  return { thing: owner.thing, distance: hit.time_of_impact, collider: hit.collider }
}

export function raiseKnee(w: FlingWorld, yaw: number): FrontKick {
  const reach = (left: boolean) => {
    const spot = sweep(w, yaw, left, TOE.reach)
    return spot?.thing.cover === 'people' ? spot.distance : Infinity
  }
  return { kind: 'kick', time: 0, left: reach(true) < reach(false) }
}

export function extend(w: FlingWorld, boot: FrontKick, time: number, running: number, hit: (target: Contact) => void): void {
  const before = boot.time
  boot.time = time
  if (boot.contact || time < KNEE_UP || before >= FULL_STRETCH) return
  const spot = sweep(w, w.walker.yaw, boot.left, extension(time))
  if (!spot) return
  const { thing, distance, collider } = spot
  boot.contact = { time, distance }
  const centre = ankle.addScaledVector(to, distance)
  const at = new THREE.Vector3().copy(collider.projectPoint(centre, false)?.point ?? centre)
  if (thing.cover !== 'people') {
    w.sound.play('thud', { at, k: .48 })
    return
  }
  hit({ thing, at, dir: to.clone(), kick: 9.6 + clamp(running, 0, 8.8) * .26 })
}

/** Use the foot on the ball's side. Test again when the toe arrives so
 * a ball already moving away can beat the player to it. */
export function atFoot(w: FlingWorld, yaw: number): Instep | undefined {
  const { physics, walker: me } = w, pitch = pitchAt(w.town, me.pos)
  if (!me.grounded || !pitch.inPlay) return
  const ball = pitch.ball, p = ball.body.translation()
  const x = p.x - me.pos.x, z = p.z - me.pos.z, height = p.y - me.pos.y + .88
  if (height < .06 || height > .49 || x * x + z * z > .87 ** 2) return
  const u = Math.sin(yaw), v = Math.cos(yaw), ahead = x * u + z * v, side = x * v - z * u
  if (ahead < .28 || Math.abs(side) > .36) return
  ankle.copy(me.pos).y -= .64
  const ray = new RAPIER.Ray(ankle, to.copy(p).sub(ankle))
  const hit = physics.world.castRay(ray, 1, true, undefined, FEET, undefined, undefined, c => physics.ownerOf(c)?.kind === 'thing')
  if (hit?.collider.parent()?.handle !== ball.body.handle) return
  return { time: 0, left: side > 0, ahead, side: Math.abs(side), height }
}

/** Plant the supporting leg behind the ball. From a sprint, ordinary
 * braking would dribble it away during the backswing. */
export function plant(vel: THREE.Vector3, boot: Boot): void {
  const speed = Math.hypot(vel.x, vel.z)
  const brake = boot.kind === 'kick' ? 0 : clamp((boot.ahead - .55) * 24 / Math.max(.01, speed))
  vel.x *= brake
  vel.z *= brake
}

/** An instep drive. Aim in the direction of travel given by the camera.
 * Looking up chips it. Keep spin independent of the weight of the prop. */
export function strike(w: FlingWorld, yaw: number, running: number): void {
  const { ball } = pitchAt(w.town, w.walker.pos), p = ball.body.translation()
  const u = Math.sin(yaw), v = Math.cos(yaw)
  const power = 18.8 + clamp(running, 0, 8.8) * .48
  const loft = clamp(5.75 + (w.rig.pitch + .125) * 7.2, 1.15, 10.25)
  w.blame.on(ball, true)
  ball.body.setLinvel({ x: u * power, y: loft, z: v * power }, true)
  ball.body.setAngvel({ x: v * 14, y: 0, z: -u * 14 }, true)
  w.rig.kick(.22)
  w.sound.play('kick', { at: p })
  w.particles.burst('puff', to.copy(p).setY(.035), { n: 4, speed: 1.61, size: .065, life: .23, color: 0xbdda78 })
}
