import { PLAYER } from './mix.ts'
import { clamp } from '../core/math.ts'
import type { Desk } from './desk.ts'
import { any, Synth, up } from './synth.ts'

const NOTCH = 0.065, TIGHT = 0.97

/** Red tape being asked to do too much: it rubs while it moves, clicks as it goes, and hums when it is held. */
export class Tension {
  private readonly desk: Desk
  private readonly out: GainNode
  private readonly rub: { level: GainNode; low: BiquadFilterNode; high: BiquadFilterNode; judder: OscillatorNode }
  private readonly hum: { level: GainNode; osc: OscillatorNode; lid: BiquadFilterNode }
  private readonly onTight: () => void
  private pull = 0
  private notch = 0
  private heard = 0
  private tight = 0
  private rattle = 0

  constructor(desk: Desk, onTight: () => void) {
    this.desk = desk
    this.onTight = onTight
    const { ctx } = desk
    this.out = desk.strip(undefined, PLAYER.tape)

    // stick, slip, stick, slip
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(), chop = ctx.createGain(), judder = ctx.createOscillator(), depth = ctx.createGain(), level = ctx.createGain()
    src.buffer = desk.hiss
    src.loop = true
    low.type = high.type = 'bandpass'
    low.Q.value = 11
    high.Q.value = 16
    chop.gain.value = 0.5
    judder.type = 'sawtooth'
    depth.gain.value = 0.5
    level.gain.value = 0
    judder.connect(depth).connect(chop.gain)
    src.connect(low).connect(chop)
    src.connect(high).connect(chop)
    chop.connect(level).connect(this.out)
    src.start()
    judder.start()
    this.rub = { level, low, high, judder }

    const osc = ctx.createOscillator(), lid = ctx.createBiquadFilter(), hum = ctx.createGain()
    osc.type = 'sawtooth'
    hum.gain.value = 0
    osc.connect(lid).connect(hum).connect(this.out)
    osc.start()
    this.hum = { level: hum, osc, lid }
  }

  /** Call every frame. `pull` is 0 unless somebody is pulling. */
  update(pull: number): void {
    const t = this.desk.ctx.currentTime, dt = clamp(t - this.heard, 0.004, 0.1), moving = clamp((pull - this.pull) / dt / 0.7)
    this.heard = t
    const { rub, hum } = this
    rub.level.gain.setTargetAtTime(moving * (1.6 + pull * 2.6), t, 0.035)
    rub.low.frequency.setTargetAtTime(330 + pull * 720 + any(-30, 30), t, 0.03)
    rub.high.frequency.setTargetAtTime(840 + pull * 1900 + any(-90, 90), t, 0.03)
    rub.judder.frequency.setTargetAtTime(12 + pull * pull * 37, t, 0.05)
    const shiver = this.tight > 0 ? 1 + Math.sin(t * 58) * 0.35 : 1
    hum.level.gain.setTargetAtTime(pull > 0.02 ? (0.05 + pull * 0.13) * shiver : 0, t, 0.03)
    hum.osc.frequency.setTargetAtTime(44 + pull * 88 + (this.tight > 0 ? Math.sin(t * 47) * 5 : 0), t, 0.03)
    hum.lid.frequency.setTargetAtTime(220 + pull * 900, t, 0.05)

    const notch = Math.floor(pull / NOTCH)
    if (notch > this.notch) this.click(notch)
    else if (pull <= 0 && this.pull > 0.08) this.slacken(this.pull)
    this.notch = notch
    if (pull >= TIGHT) {
      if (this.tight === 0) this.onTight()
      this.tight += dt
      this.rattle -= dt
      if (this.rattle <= 0) {
        this.play().noise({ hz: any(1700, 2600), q: 5, dur: 0.018, vol: 0.28 })
        this.rattle = any(0.06, 0.15)
      }
    } else this.tight = this.rattle = 0
    this.pull = pull
  }

  /** Let go: the bang itself is an effect, so this only has to stop holding on. */
  release(): void {
    this.update(0.0001)
    this.pull = this.notch = 0
  }

  private play(): Synth {
    return new Synth(this.desk, this.out)
  }
  /** Each notch is a little higher than the last, so you can hear how much trouble he is in. */
  private click(n: number): void {
    const hz = up(150, n * 1.1)
    this.play().noise({ hz: 2300 + n * 90, q: 2.5, dur: 0.016, vol: 0.75 }).pluck({ hz, dur: 0.11, vol: 0.5 }).pluck({ hz: hz * 0.5, dur: 0.14, vol: 0.35, at: 0.017 })
  }
  private slacken(from: number): void {
    this.play().tone({ hz: [260 + from * 320, 130], dur: 0.3, hold: 0.45, vol: 0.12, wave: 'sawtooth', cut: 1300 }).noise({ hz: [900, 300], q: 1, dur: 0.16, vol: 0.5, at: 0.2 }).pluck({ hz: 70, dur: 0.3, vol: 0.5, at: 0.22 })
  }
}
