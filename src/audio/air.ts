import { clamp } from '../core/math.ts'
import type { Motor } from '../world/cars/motors.ts'
import type { Desk } from './desk.ts'

interface Draught { level: GainNode; filter: BiquadFilterNode }
export type Engine = Pick<Motor, 'pitch' | 'electric'>

/** What it sounds like to be moving much too fast in office clothes. */
export class Air {
  private readonly desk: Desk
  private readonly rush: Draught
  private readonly whistle: Draught
  private readonly motor: Draught & { rpm: OscillatorNode }
  private readonly whine: { winding: OscillatorNode; level: GainNode }
  private readonly rain: Draught
  private readonly flap: Draught & { rate: OscillatorNode }

  constructor(desk: Desk) {
    this.desk = desk
    const { ctx } = desk, src = ctx.createBufferSource(), cloth = ctx.createGain(), rate = ctx.createOscillator(), depth = ctx.createGain()
    src.buffer = desk.hiss
    src.loop = true
    const draught = (q: number, into: AudioNode): Draught => {
      const filter = ctx.createBiquadFilter(), level = ctx.createGain()
      filter.type = 'bandpass'
      filter.Q.value = q
      level.gain.value = 0
      src.connect(filter).connect(level).connect(into)
      return { level, filter }
    }
    const rpm = ctx.createOscillator(), filter = ctx.createBiquadFilter(), level = ctx.createGain()
    rpm.type = 'sawtooth'
    level.gain.value = 0
    filter.type = 'lowpass'
    rpm.connect(filter).connect(level).connect(desk.town)
    rpm.start()
    this.motor = { rpm, filter, level }
    const winding = ctx.createOscillator(), induction = ctx.createGain()
    winding.type = 'triangle'
    induction.gain.value = 0
    winding.connect(induction).connect(desk.town)
    winding.start()
    this.whine = { winding, level: induction }
    this.rush = draught(0.6, desk.town)
    this.whistle = draught(24, desk.town)
    this.rain = draught(0.35, desk.town)
    this.rain.filter.frequency.value = 2600
    // shirt tails
    cloth.gain.value = 0.55
    rate.type = 'triangle'
    depth.gain.value = 0.45
    rate.connect(depth).connect(cloth.gain)
    cloth.connect(desk.town)
    this.flap = { ...draught(0.9, cloth), rate }
    src.start()
    rate.start()
  }

  /** `rain` from 0 to 1, as heard from where you are. */
  update(speed: number, slow: number, rain: number, engine?: number, motor?: Engine): void {
    const t = this.desk.ctx.currentTime, thick = 0.4 + slow * 0.6
    const set = (p: AudioParam, v: number): void => { p.setTargetAtTime(v, t, 0.08) }
    const revs = clamp(engine ?? 0)
    const pitch = motor?.pitch ?? 1
    set(this.motor.level.gain, engine === undefined || motor?.electric ? 0 : 0.046 + revs * 0.042)
    set(this.motor.rpm.frequency, (43 + revs * 83 + Math.sin(t * 13) * 1.4) * thick * pitch)
    set(this.motor.filter.frequency, (150 + revs * 420) * pitch)
    // A single-speed electric motor winds up with the wheels and falls quiet at rest.
    set(this.whine.level.gain, motor?.electric ? Math.sqrt(revs) * .029 : 0)
    set(this.whine.winding.frequency, (102 + revs * 417) * thick)
    set(this.rush.level.gain, clamp((speed - 6) / 40) * 0.36)
    set(this.rush.filter.frequency, (260 + speed * 26) * thick)
    set(this.rain.level.gain, rain * 0.12)
    set(this.rain.filter.frequency, (1950 + rain * 1050) * thick)
    set(this.whistle.level.gain, clamp((speed - 22) / 30) * 0.48)
    set(this.whistle.filter.frequency, (700 + speed * 34 + Math.sin(t * 3.1) * 90) * thick)
    set(this.flap.level.gain, clamp((speed - 9) / 30) * 0.34)
    set(this.flap.filter.frequency, (520 + speed * 9) * thick)
    set(this.flap.rate.frequency, (9 + speed * 0.42 + Math.sin(t * 7) * 1.8) * thick)
  }
}
