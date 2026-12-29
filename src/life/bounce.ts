import { COMPRESSION, deflection, MAT_DEPTH } from '../physics/rebound.ts'
import type { Figure } from './crowd.ts'

// Let the next jump be higher or lower without changing gravity or
// the speed of the landing we are about to see.
const GRAVITY = 15.7
export const flight = (height: number): number => Math.sqrt(8 * height / GRAVITY)
export const impact = (height: number): number => GRAVITY * flight(height) / 2

/** The body follows a parabola. While the fabric has the weight, the
 * collider stays above the deck and the visible feet travel with it. */
export function heightAt(t: number, high: number): number {
  const k = Math.max(0, t - COMPRESSION) / flight(high)
  return 4 * high * k * (1 - k)
}

/** Keep the character's arm gesture but give the legs a single clock.
 * Press into the mat, straighten to push off, tuck and reach for it. */
export function land(fig: Figure, t: number, high: number, speed: number): void {
  const l = fig.limbs
  const bend = t < COMPRESSION ? deflection(t, speed) : 0
  const tuck = Math.sin(Math.PI * Math.max(0, t - COMPRESSION) / flight(high)) ** 2
  const a = .73 * bend
  l.legL = a + .86 * tuck
  l.legR = a + .52 * tuck
  l.kneeL = a * 2 + 1.19 * tuck
  l.kneeR = a * 2 + 1.04 * tuck
  // Upper and lower leg are .21 and .19 m to the ankle.
  l.up = -MAT_DEPTH * bend - .4 * fig.look.tall * (1 - Math.cos(a))
  l.lean = .13 * tuck
  l.roll = .055 * tuck
  fig.plant = 1 - tuck
}
