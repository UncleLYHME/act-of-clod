import type { Mix } from './mix.ts'
import { clamp } from '../core/math.ts'
import { Pantry, type Stock } from './stock.ts'

/** Anywhere a sound can come from. */
export interface Spot { readonly x: number; readonly y: number; readonly z: number }

const NEAR = 16

/** The mixing desk: a town bus with an echo on it, a music bus that ducks, and a ceiling nothing gets over. */
export class Desk {
  readonly ctx: BaseAudioContext
  readonly town: GainNode
  readonly music: GainNode
  readonly hiss: AudioBuffer
  readonly string: AudioBuffer
  private street: AudioBuffer | null
  private readonly echo: ConvolverNode
  private readonly duck: GainNode
  private readonly wall: BiquadFilterNode
  /** Takes the bottom out of the band when it is only a voice on the phone. */
  private readonly phone: BiquadFilterNode
  private open = 9000
  private ear: ArrayLike<number> | null = null

  constructor(ctx: BaseAudioContext, stock: Stock = new Pantry().take(ctx.sampleRate)) {
    this.ctx = ctx
    this.hiss = stock.hiss
    this.string = stock.string
    this.street = stock.street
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
    this.echo.connect(this.town)

    this.music = ctx.createGain()
    this.duck = ctx.createGain()
    this.wall = ctx.createBiquadFilter()
    this.wall.frequency.value = 9000
    this.phone = ctx.createBiquadFilter()
    this.phone.type = 'highpass'
    this.phone.frequency.value = 10
    this.music.connect(this.wall).connect(this.phone).connect(this.duck).connect(glue)
  }

  /** Puts the fronts up that sounds come back from. The browser takes its time over that, so the first click leaves it until after the next picture, or until something with an echo is heard. */
  build(): void {
    if (!this.street) return
    this.echo.buffer = this.street
    this.street = null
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
