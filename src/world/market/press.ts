import * as THREE from 'three'
import { clamp, TAU, wrap } from '../../core/math.ts'
import type { Site } from '../context.ts'
import { Button } from '../streets/button.ts'
import { basket } from './basket.ts'

export const PRESS = { x: -66.46, z: -81.2, yaw: -Math.PI / 2 }
const { x, z, yaw } = PRESS
const CYCLE = 5.374, STROKE = .528, PITCH = .088
const ease = THREE.MathUtils.smoothstep

/** The wheel turns the nut. The screw and the wooden follower travel
 * together without spinning the fruit. Leave the juice in the bucket
 * until the next order, even if the claimant leaves the market. */
export class Press {
  readonly control: Button
  private readonly s: Site
  private readonly parts = basket()
  private readonly spout = new THREE.Vector3(x - .888, .51, z)
  private time = CYCLE
  private served = false

  constructor(s: Site) {
    this.s = s
    s.add({ name: 'Apple press', cover: 'contents', value: 530, nature: 'fixed', at: [x, 0, z], ry: yaw,
      object: this.parts.root, shapes: [
        { kind: 'box', half: [.861, .43, .537], at: [0, .43, 0] },
        { kind: 'box', half: [.493, .373, .539], at: [0, 1.611, -1.007] },
        { kind: 'box', half: [.446, .63, .098], at: [0, .633, -1.214] },
        { kind: 'post', r: .57, h: .81, at: [0, 1.204, 0] },
        { kind: 'post', r: .28, h: .423, at: [0, .219, .887] },
        { kind: 'box', half: [.095, .107, .22], at: [0, .697, .707] },
        { kind: 'box', half: [.848, .721, .129], at: [0, 1.491, 0] },
        { kind: 'post', r: .636, h: .176, at: [0, 2.36, 0] },
        { kind: 'post', r: .092, h: .911, at: [0, 2.828, 0] },
      ] })
    this.control = new Button(s, 'PRESS', x - .761, z - .719, yaw, () => this.order())
    this.reset()
  }

  get busy(): boolean { return this.time < CYCLE }

  private order(): void {
    if (this.busy) return
    const s = this.s, at = this.spout
    this.time = 0
    s.sound.play('creak', { at })
    s.later(.54, () => s.sound.play('crunch', { at, k: .58 }))
    s.later(.874, () => s.sound.play('splat', { at, k: .5 }))
    s.later(1.15, () => s.sound.play('trickle', { at, k: .79 }))
    s.later(2.64, () => {
      s.sound.play('ding', { at })
      if (!s.events.marked('pressed')) {
        s.events.mark('pressed')
        s.events.reward('Liquid assets', 725)
      }
    })
    s.later(2.84, () => s.sound.play('roller', { at, k: .48 }))
    s.later(4.66, () => s.sound.play('clatter', { at, k: .29 }))
  }

  private pose(down: number, full: number, stream: number): void {
    const { root, ram, nut, crop, juice, flow, sluice, bubbles } = this.parts
    ram.position.y = -down * STROKE
    nut.rotation.y = -ram.position.y * TAU / PITCH
    crop.update(down, this.time)
    const top = .087 + full * .291
    juice.position.y = top
    juice.visible = full > .001
    const size = .19 + .143 * (top - .067)
    juice.scale.set(size, .24, size)
    bubbles.visible = juice.visible
    bubbles.position.y = top + .002
    bubbles.rotation.y = .43 * this.time
    bubbles.scale.set(size, .82 + stream * Math.sin(this.time * 17.64) * .34, size)
    sluice.visible = this.time > .912 && this.time < 2.655
    flow.visible = stream > .001
    const width = Math.sqrt(stream) * (.91 + .106 * Math.sin(24.53 * this.time))
    flow.scale.set(width, Math.min(.561 - top, stream), width)
    root.userData.stir++
  }

  step(h: number): void {
    this.control.step(h)
    if (!this.busy) return
    this.time = Math.min(CYCLE, this.time + h)
    const t = this.time
    const down = ease(t, .04, 2.08) - ease(t, 2.79, 4.73)
    const full = (this.served ? 1 - ease(t, 0, .49) : 0) + ease(t, 1.18, 2.63)
    this.pose(down, full, clamp(Math.min((t - 1.024) / .278, (2.645 - t) / .413)))
    if (!this.busy) this.served = true
  }

  /** Watch the apples being pressed, then the juice. The head moves only
   * after the palm has left the button. Keep the walk heading intact. */
  watch(p: THREE.Vector3, bearing: number) {
    if (!this.busy) return
    const cap = this.control.incline(p, bearing)
    if (cap === null || cap >= 0) return
    const t = this.time, mix = ease(t, .1, .56) * (1 - ease(t, 3.93, 4.83))
    const low = ease(t, .67, 1.62) * (1 - ease(t, 2.912, 3.833))
    const dx = x - .296 - low * .467 - p.x, dz = z - p.z
    const glance = mix * ease(-cap, 0, .33)
    const aim = .16 - Math.atan2(p.y + .68 - (1.453 - .848 * low), Math.hypot(dx, dz))
    const slope = cap + (aim / (aim > 0 ? .37 : .56) - cap) * glance
    return { slope, turn: glance * clamp(wrap(Math.atan2(dx, -dz) - bearing), -1, 1) }
  }

  hint(p: THREE.Vector3): string | undefined {
    if (p.y > 2.03 || Math.abs(p.x - x) > 4.68 || Math.abs(p.z - z) > 2.93) return
    if (this.busy) return this.time < 2.64 ? 'Pressing apples…' : 'Juice ready'
    if (this.control.distance(p) < 1.64) return 'Smack PRESS to squeeze the apples'
    return 'Windfall · Red button on the street side'
  }

  reset(): void {
    this.time = CYCLE
    this.served = false
    this.pose(0, 0, 0)
  }
}
