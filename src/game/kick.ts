import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { FEET, RAPIER } from '../physics/physics.ts'
import type { Boot } from '../actor/gait.ts'
import type { FlingWorld } from './fling.ts'

const ankle = new THREE.Vector3(), to = new THREE.Vector3()
/** Use the foot on the ball's side. Test again when the toe arrives so
 * a ball already moving away can beat the player to it. */
export function atFoot(w: FlingWorld, yaw: number): Boot | undefined {
  const { physics, walker: me, town: { pitch } } = w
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
  const brake = clamp((boot.ahead - .55) * 24 / Math.max(.01, speed))
  vel.x *= brake
  vel.z *= brake
}

/** An instep drive. Aim in the direction of travel given by the camera.
 * Looking up chips it. Keep spin independent of the weight of the prop. */
export function strike(w: FlingWorld, yaw: number, running: number): void {
  const { ball } = w.town.pitch, p = ball.body.translation()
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
