import * as THREE from 'three'

const ease = THREE.MathUtils.smoothstep
/** Travel of the spring-loaded badge along the steering column. */
export const STROKE = .006
const LIFT = .155
const RETURN = .595, DROP = .17

/** Lift the right hand clear of the rim before turning the palm flat.
 * The existing horn cue has two blasts, from 0–130 and 180–600 ms.
 * Start the sound as the palm makes contact and let the spring back
 * between blasts. A second tap with the hand already there is immediate. */
export class HornPress {
  private time = 1
  private pending = false
  private queued = false
  private braced = false
  reach = 0
  down = 0

  reset(): void {
    this.time = 1
    this.pending = this.queued = this.braced = false
    this.reach = this.down = 0
  }

  /** Finish the same arc on the way out, even if the driver changes
   * their mind before reaching the button. */
  release(): void {
    this.pending = this.queued = false
    if (this.time >= RETURN) return
    this.time = RETURN + DROP * THREE.MathUtils.clamp((-.016 - this.time) / (LIFT - .016), 0, 1)
  }

  /** Keep a hand on the wheel. A press under way at impact takes
   * priority. A later tap waits until the other hand catches the rim. */
  get gripping(): boolean { return this.braced || this.time < RETURN + DROP }

  step(dt: number, tap: boolean, recovering = false, covered = false): boolean {
    this.braced = recovering && this.gripping
    if (covered) {
      // The cushion knocks the palm off the boss. Keep an unplayed tap
      // for the return and leave the other hand on the rim throughout.
      const later = tap || this.queued || this.pending
      this.release()
      this.queued = later
      dt *= 3.4
    } else if (recovering && !this.braced) {
      this.queued ||= tap
      return false
    } else if (tap || !recovering && this.queued) {
      this.queued = false
      const returned = THREE.MathUtils.clamp((this.time - RETURN) / DROP, 0, 1)
      this.time = this.reach === 1 ? 0 : -.016 - (LIFT - .016) * returned
      this.pending = true
    }
    if (this.time >= 1) return false
    const t = this.time += dt
    const contact = this.pending && t >= 0
    if (contact) this.pending = false
    this.reach = ease(t, -LIFT, -.016) * (1 - ease(t, RETURN, RETURN + DROP))
    this.down = ease(t, -.022, .004) * (1 - ease(t, .114, .143)) +
      ease(t, .16, .184) * (1 - ease(t, .565, .601))
    return contact
  }
}
