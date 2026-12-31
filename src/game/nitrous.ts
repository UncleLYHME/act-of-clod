import type { Sound } from '../audio/sound.ts'
import { type Save, storeSave } from '../core/save.ts'
import { take, type Supply } from '../rules/nitrous.ts'
import { flare } from '../world/cars/nitrous.ts'
import { dent } from '../world/cars/panels.ts'
import type { Drive } from './drive.ts'

/** Supply belongs to a particular order. Only the current driver can
 * open a valve. Save on release, including an interrupted drive, instead
 * of serialising the career on every physics tick. */
export class Nitrous {
  private readonly save: Save
  private readonly sound: Sound
  private jet?: ReturnType<typeof flare>
  private dirty = false
  private time = 0
  private quiet = 0

  constructor(save: Save, sound: Sound) {
    this.save = save
    this.sound = sound
  }

  feed(bottle: Supply, h: number): number {
    const seconds = take(bottle, h)
    if (seconds) this.dirty = true
    return seconds
  }

  stop(): void {
    this.jet?.removeFromParent()
    if (!this.dirty) return
    this.dirty = false
    storeSave(this.save)
  }

  draw(drive: Drive | undefined, dt: number): void {
    this.quiet -= dt
    const a = drive?.car?.spec.axles
    if (!drive?.boosting || !a || drive.passenger || drive.busy || !a.nitrous?.charge) return this.stop()
    const jet = this.jet ??= flare()
    if (jet.parent !== a.chassis) {
      a.chassis.add(jet)
      if (this.quiet <= 0) {
        this.sound.play('swish', { at: a.root.position, k: 1 })
        this.quiet = .31
      }
    }
    this.time += dt
    dent(jet.position, a.wear, false, .524, -.343, -1.823)
    jet.scale.z = 1.26 + .21 * Math.sin(32 * this.time) + .103 * Math.sin(71 * this.time)
  }
}
