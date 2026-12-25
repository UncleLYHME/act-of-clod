import type { Desk } from './desk.ts'

export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u' | 'm'
type Glide = number | readonly number[]
interface Note { dur: number; vol: number; /** Seconds from now. */ at?: number; attack?: number; /** How much of it stays at full volume. */ hold?: number }

/** What the mouth does for each: three resonances. */
const VOWELS: Record<Vowel, readonly [number, number, number]> = { a: [820, 1250, 2700], e: [520, 1850, 2550], i: [310, 2250, 3000], o: [470, 860, 2600], u: [330, 780, 2300], m: [240, 900, 2100] }
const FORMANTS = [[5, 1], [8, 0.6], [9, 0.28]] as const
const FLOOR = 0.0001

/** What an instrument needs from the desk. */
type Rack = Pick<Desk, 'ctx' | 'hiss' | 'string'>

/** `k` is how hard, `step` how many there have been in a row. */
export type Sfx = (s: Synth, k: number, step: number) => void

/** The instruments. One of these is made for each sound, and everything it plays goes down the same strip. */
export class Synth {
  /** When the last note is over. */
  until: number
  private readonly desk: Rack
  private readonly ctx: BaseAudioContext
  private readonly out: AudioNode
  private readonly now: number

  constructor(desk: Rack, out: AudioNode, now = desk.ctx.currentTime) {
    this.desk = desk
    this.ctx = desk.ctx
    this.out = out
    this.now = now
    this.until = now
  }

  private along(p: AudioParam, v: Glide, t: number, dur: number): void {
    const list = typeof v === 'number' ? [v] : v
    list.forEach((x, i) => {
      if (i === 0) p.setValueAtTime(Math.max(FLOOR, x), t)
      else p.exponentialRampToValueAtTime(Math.max(FLOOR, x), t + (dur * i) / (list.length - 1))
    })
  }

  private envelope(o: Note): { gain: GainNode; t: number } {
    const gain = this.ctx.createGain(), t = this.now + Math.max(0, o.at ?? 0), attack = Math.min(o.attack ?? 0.004, o.dur * 0.5), v = Math.max(FLOOR * 2, o.vol)
    gain.gain.setValueAtTime(FLOOR, t)
    gain.gain.exponentialRampToValueAtTime(v, t + attack)
    if (o.hold) gain.gain.setValueAtTime(v, t + attack + (o.dur - attack) * o.hold)
    gain.gain.exponentialRampToValueAtTime(FLOOR, t + o.dur)
    gain.connect(this.out)
    this.until = Math.max(this.until, t + o.dur)
    return { gain, t }
  }

  tone(o: Note & { hz: Glide; wave?: OscillatorType; /** Low-pass, for brass and anything with a lid on. */ cut?: Glide }): this {
    const { gain, t } = this.envelope(o), osc = this.ctx.createOscillator()
    osc.type = o.wave ?? 'sine'
    this.along(osc.frequency, o.hz, t, o.dur)
    if (o.cut === undefined) osc.connect(gain)
    else {
      const f = this.ctx.createBiquadFilter()
      this.along(f.frequency, o.cut, t, o.dur)
      osc.connect(f).connect(gain)
    }
    osc.start(t)
    osc.stop(t + o.dur + 0.02)
    return this
  }

  noise(o: Note & { hz: Glide; q?: number; type?: BiquadFilterType }): this {
    const { gain, t } = this.envelope({ attack: 0.001, ...o }), src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter()
    src.buffer = this.desk.hiss
    src.loop = true
    f.type = o.type ?? 'bandpass'
    f.Q.value = o.q ?? 0.7
    this.along(f.frequency, o.hz, t, o.dur)
    src.connect(f).connect(gain)
    src.start(t, Math.random() * 0.9)
    src.stop(t + o.dur + 0.02)
    return this
  }

  /** Tape, strings, and pencils under load. */
  pluck(o: Note & { hz: Glide }): this {
    const { gain, t } = this.envelope({ attack: 0.001, ...o }), src = this.ctx.createBufferSource()
    src.buffer = this.desk.string
    this.along(src.playbackRate, typeof o.hz === 'number' ? o.hz / 110 : o.hz.map((h) => h / 110), t, o.dur)
    src.connect(gain)
    src.start(t)
    src.stop(t + o.dur + 0.02)
    return this
  }

  /** Struck metal and glass: partials that do not quite agree with each other. */
  chime(o: Note & { hz: number; partials: readonly number[] }): this {
    o.partials.forEach((m, i) => this.tone({ ...o, hz: [o.hz * m, o.hz * m * 0.997], dur: o.dur / (1 + i * 0.5), vol: o.vol / (1 + i * 0.8) }))
    return this
  }

  /** Somebody, or something, with a mouth. Returns the volume knob and a way to shut it up. */
  mouth(o: Note & { hz: Glide; say: readonly Vowel[]; wobble?: readonly [hz: number, depth: number]; wave?: OscillatorType; breath?: number }): { gain: GainNode; stop(at: number): void } {
    const { gain, t } = this.envelope({ attack: 0.03, hold: 0.55, ...o }), { ctx } = this, osc = ctx.createOscillator(), air = ctx.createBufferSource(), airLevel = ctx.createGain()
    const sources: AudioScheduledSourceNode[] = [osc, air]
    osc.type = o.wave ?? 'sawtooth'
    this.along(osc.frequency, o.hz, t, o.dur)
    air.buffer = this.desk.hiss
    air.loop = true
    airLevel.gain.value = o.breath ?? 0.12
    air.connect(airLevel)
    if (o.wobble) {
      const lfo = ctx.createOscillator(), depth = ctx.createGain()
      lfo.frequency.value = o.wobble[0]
      depth.gain.value = o.wobble[1]
      lfo.connect(depth).connect(osc.frequency)
      sources.push(lfo)
    }
    FORMANTS.forEach(([q, v], i) => {
      const f = ctx.createBiquadFilter(), level = ctx.createGain()
      f.type = 'bandpass'
      f.Q.value = q
      this.along(f.frequency, o.say.map((s) => VOWELS[s][i] ?? 1000), t, o.dur)
      level.gain.value = v * 1.6
      osc.connect(f)
      airLevel.connect(f)
      f.connect(level).connect(gain)
    })
    for (const s of sources) {
      s.start(t)
      s.stop(t + o.dur + 0.02)
    }
    return { gain, stop: (at) => { for (const s of sources) s.stop(at) } }
  }
}

/** Bits and pieces landing at no particular time. */
export const scatter = (n: number, from: number, to: number, each: (at: number, i: number) => void): void => {
  for (let i = 0; i < n; i++) each(from + Math.random() * (to - from), i)
}
export const any = (lo: number, hi: number): number => lo + Math.random() * (hi - lo)
/** Semitones above a note. */
export const up = (hz: number, n: number): number => hz * 2 ** (n / 12)
