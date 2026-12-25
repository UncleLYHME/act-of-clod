import type { Mix } from './mix.ts'
import { clamp } from '../core/math.ts'

/** Anywhere a sound can come from. */
export interface Spot { readonly x: number; readonly y: number; readonly z: number }

const NEAR = 16

/** The mixing desk: a town bus with an echo on it, a music bus that ducks, and a ceiling nothing gets over. */
export class Desk {
  readonly ctx: BaseAudioContext
  readonly town: GainNode
  readonly music: GainNode
  /** One second of white noise. */
  readonly hiss: AudioBuffer
  /** One plucked string at 110 Hz. Higher notes play it faster, so it lasts for the longest note at the highest key of a falling piano: 830 Hz for a second and a half. */
  readonly string: AudioBuffer
  private readonly echo: ConvolverNode
  private readonly duck: GainNode
  private readonly wall: BiquadFilterNode
  /** Takes the bottom out of the band when it is only a voice on the phone. */
  private readonly phone: BiquadFilterNode
  private open = 9000
  private ear: ArrayLike<number> | null = null

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx
    const glue = ctx.createDynamicsCompressor(), ceiling = ctx.createWaveShaper(), trim = ctx.createGain()
    glue.threshold.value = -20
    glue.ratio.value = 4
    glue.attack.value = 0.004
    glue.release.value = 0.18
    trim.gain.value = 0.8
    ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.5) / 1.05)
    glue.connect(trim).connect(ceiling).connect(ctx.destination)

    this.town = ctx.createGain()
    this.town.connect(glue)
    this.echo = ctx.createConvolver()
    this.echo.buffer = street(ctx)
    this.echo.connect(this.town)

    this.music = ctx.createGain()
    this.duck = ctx.createGain()
    this.wall = ctx.createBiquadFilter()
    this.wall.frequency.value = 9000
    this.phone = ctx.createBiquadFilter()
    this.phone.type = 'highpass'
    this.phone.frequency.value = 10
    this.music.connect(this.wall).connect(this.phone).connect(this.duck).connect(glue)

    this.hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = this.hiss.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    this.string = string(ctx, 110, 11.5)
  }

  /** Where the camera is: its world matrix, column by column. */
  listen(matrix: ArrayLike<number>): void {
    this.ear = matrix
  }

  /** A strip for one sound. Things far away are quieter, duller, off to one side and mostly echo. */
  strip(at: Spot | undefined, [gain, room, hz, db]: Mix): GainNode {
    const { ctx, ear } = this, strip = ctx.createGain(), send = ctx.createGain()
    const eq = ctx.createBiquadFilter()
    eq.type = 'peaking'
    eq.frequency.value = hz
    eq.Q.value = 0.8
    eq.gain.value = db
    strip.gain.value = gain
    strip.connect(eq)
    send.gain.value = room
    send.connect(this.echo)
    if (!at || !ear) {
      eq.connect(this.town)
      eq.connect(send)
      return strip
    }
    const e = (i: number): number => ear[i] ?? 0
    const x = at.x - e(12), y = at.y - e(13), z = at.z - e(14), far = Math.hypot(x, y, z)
    const air = ctx.createBiquadFilter(), side = ctx.createStereoPanner(), level = ctx.createGain()
    const away = Math.max(0, far - NEAR)
    air.frequency.value = Math.max(700, 17000 * Math.exp(-away / 38))
    level.gain.value = 1 / (1 + away / 26)
    side.pan.value = clamp((x * e(0) + y * e(1) + z * e(2)) / Math.max(far, 5), -1, 1) * 0.75
    send.gain.value = room * (1 + Math.min(1, away / 40))
    eq.connect(air).connect(level).connect(side).connect(this.town)
    side.connect(send)
    return strip
  }

  /** The band stops to look at the explosion. */
  hushBand(seconds: number): void {
    const t = this.ctx.currentTime, g = this.duck.gain
    // and does not start again because something smaller has gone off as well
    this.quiet = Math.max(this.quiet, t + seconds)
    g.cancelScheduledValues(t)
    g.setTargetAtTime(0.2, t, 0.03)
    g.setTargetAtTime(1, this.quiet, 0.5)
  }
  private quiet = 0
  /** The band plays down the telephone. */
  hold(on: boolean): void {
    this.open = on ? 2600 : 9000
    this.phone.frequency.setTargetAtTime(on ? 620 : 10, this.ctx.currentTime, 0.05)
  }
  /** 0 = in the room with you, 1 = coming through a wall. */
  muffle(k: number): void {
    this.wall.frequency.setTargetAtTime(this.open * 0.06 ** k, this.ctx.currentTime, 0.12)
  }
}

/** The echo of a narrow street: a few slaps off the fronts, then a short tail. */
function street(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate, n = Math.floor(rate * 1.3), b = ctx.createBuffer(2, n, rate)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    let low = 0
    for (let i = 0; i < n; i++) {
      const t = i / rate, dull = 0.55 * Math.exp(-t * 3) + 0.06
      low += (Math.random() * 2 - 1 - low) * dull
      d[i] = low * Math.exp(-t * 5.2) * Math.min(1, t * 60)
    }
    for (const [t, v] of [[0.031, 0.9], [0.057, 0.6], [0.096, 0.45], [0.149, 0.3]] as const) {
      const i = Math.floor((t + c * 0.006) * rate)
      d[i] = (d[i] ?? 0) + v
    }
  }
  return b
}

/** A burst of noise going round and round a short loop, losing its edge: that is all a string is. */
function string(ctx: BaseAudioContext, hz: number, seconds: number): AudioBuffer {
  const rate = ctx.sampleRate, n = Math.floor(rate * seconds), loop = Math.round(rate / hz), b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0)
  for (let i = 0; i < loop; i++) d[i] = Math.random() * 2 - 1
  for (let i = loop; i < n; i++) d[i] = ((d[i - loop] ?? 0) + (d[i - loop + 1] ?? 0)) * 0.4985
  return b
}
