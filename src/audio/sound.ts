import type { PersonId } from '../rules/people.ts'
import { Air, type Engine } from './air.ts'
import { Desk, type Spot } from './desk.ts'
import { EFFECTS, traits, type Effect } from './effects.ts'
import { MIX, PLAYER } from './mix.ts'
import { Band } from './music.ts'
import { Tension } from './sling.ts'
import { Pantry, type Stock } from './stock.ts'
import { Synth } from './synth.ts'
import { Takes } from './takes.ts'
import { grunt, plea, scream } from './voices.ts'

export type { Effect } from './effects.ts'
/** How hard, from where, and how far up the scale. Leave out `at` for things on the paperwork rather than in the town. */
export interface Cue { k?: number; at?: Spot; step?: number }

/** More than this at once is only noise. */
const CROWD = 26
// Reserve four slots for feedback even when a whole street comes down.
const FOREGROUND = new Set<Effect>(['coin', 'card', 'pick', 'stamp', 'typewriter', 'paper', 'dial', 'twang'])

interface Studio { ctx: BaseAudioContext; desk: Desk; air: Air; tape: Tension; band: Band }

/** Every sound is made on the spot; there are no audio files. */
export class Sound {
  /** Who does the screaming. */
  who: PersonId = 'gary'
  /** Recordings of the heaviest effects, started after the first click. */
  takes: Takes | null = null
  private studio: Studio | null = null
  private live: AudioContext | null = null
  private voice: { gain: GainNode; stop(at: number): void; until: number } | null = null
  private volume = 0.8
  private music = 0.35
  private readonly last = new Map<Effect, number>()
  private playing: number[] = []
  private readonly pantry = new Pantry()

  /** Whatever can be done before the first click, once the menu is up. */
  prepare(): void {
    if (this.live) return
    void this.pantry.prepare()
    // Chrome starts the part of it that makes sound when it is first needed, and the click would wait for that. A question about the speakers starts it as well. It asks the player nothing. Not for Safari and Firefox, where nobody has measured it
    if ('userAgentData' in navigator) navigator.mediaDevices?.enumerateDevices().catch(() => undefined)
  }
  /** Browsers only allow sound after a click or key press. */
  wake(): void {
    if (!this.live) {
      this.live = new AudioContext({ latencyHint: 'interactive' })
      this.set(this.live, this.pantry.take(this.live.sampleRate))
      // the picture first. In a hidden tab this waits, and `play` sees to it
      requestAnimationFrame(() => { setTimeout(() => this.studio?.desk.build()) })
      // not now: this click has enough to do
      setTimeout(() => {
        if (this.takes || !this.studio) return
        this.takes = new Takes()
        void this.takes.make(this.studio.desk)
      }, 1000)
    }
    // an iPhone can leave it 'interrupted' after a call. A browser that is not ready says no, and the next tap asks again
    if (this.live.state !== 'running') this.live.resume().catch(() => undefined)
  }
  /** Running, or about to be: the click that wakes it should be heard as well. */
  private get awake(): boolean {
    return !this.live || this.live.state === 'running' || this.live.currentTime === 0
  }
  /** Set up on any audio context, including one that only writes to memory. */
  open(ctx: BaseAudioContext): void {
    this.set(ctx).build()
  }
  private set(ctx: BaseAudioContext, stock?: Stock): Desk {
    const desk = new Desk(ctx, stock)
    this.studio = { ctx, desk, air: new Air(desk), band: new Band(desk), tape: new Tension(desk, () => plea(new Synth(desk, desk.strip(undefined, PLAYER.plea)), this.who)) }
    this.setVolume(this.volume, this.music)
    return desk
  }

  setVolume(volume: number, music: number): void {
    this.volume = volume
    this.music = music
    if (!this.studio) return
    this.studio.desk.town.gain.value = volume
    this.studio.desk.music.gain.value = music * 0.55
  }

  /** Once a frame: the air, the tape, the band, and where the camera is listening from. */
  update(o: { speed: number; pull: number; slow: number; ear: ArrayLike<number>; rain?: number; engine?: number; motor?: Engine }): void {
    if (!this.studio) return
    const { desk, air, tape, band } = this.studio
    desk.listen(o.ear)
    desk.muffle(1 - o.slow)
    air.update(o.speed, o.slow, o.rain ?? 0, o.engine, o.motor)
    tape.update(o.pull)
    if (this.music > 0) band.update()
  }

  /** On hold, or not. */
  hold(on: boolean): void {
    this.studio?.desk.hold(on)
  }

  play(e: Effect, cue: Cue = {}): void {
    const s = this.studio
    if (!s || !this.awake) return
    const t = s.ctx.currentTime, { gap, duck } = traits(e)
    if (t - (this.last.get(e) ?? -9) < gap) return
    this.playing = this.playing.filter((until) => until > t)
    const limit = FOREGROUND.has(e) ? CROWD : CROWD - 4
    if (this.playing.length >= limit && !duck) return
    this.last.set(e, t)
    const mix = MIX[e]
    // buttons have no echo, and one of them may be the first click
    if (mix[1] > 0) s.desk.build()
    if (duck) s.desk.hushBand(duck)
    const strip = s.desk.strip(cue.at, mix), k = cue.k ?? 1, take = this.takes?.pick(e, k)
    if (take) {
      const src = s.ctx.createBufferSource()
      src.buffer = take.buffer
      src.playbackRate.value = take.rate
      strip.gain.value *= take.gain
      src.connect(strip)
      src.start()
      this.playing.push(t + take.buffer.duration / take.rate)
      return
    }
    const synth = new Synth(s.desk, strip)
    EFFECTS[e](synth, k, cue.step ?? 0)
    this.playing.push(synth.until)
  }

  /** The tape goes, and so does whoever was in it. */
  launch(pull: number): void {
    this.studio?.tape.release()
    this.play('twang', { k: pull })
    this.scream(1.6 + pull * 1.6)
  }

  scream(seconds: number): void {
    const s = this.studio
    if (!s || !this.awake) return
    this.quiet()
    s.desk.build()
    const synth = new Synth(s.desk, s.desk.strip(undefined, PLAYER.scream)), v = scream(synth, this.who, seconds)
    this.voice = { ...v, until: synth.until }
  }
  /** Cut the scream short with a grunt. */
  hush(): void {
    const s = this.studio
    if (this.quiet() && s) grunt(new Synth(s.desk, s.desk.strip(undefined, PLAYER.grunt)), this.who)
  }
  private quiet(): boolean {
    const v = this.voice, t = this.studio?.ctx.currentTime ?? 0
    this.voice = null
    if (!v || v.until <= t) return false
    v.gain.gain.cancelScheduledValues(t)
    v.gain.gain.setTargetAtTime(0.0001, t, 0.02)
    v.stop(t + 0.1)
    return true
  }

  get screaming(): boolean {
    return this.voice !== null && this.voice.until > (this.studio?.ctx.currentTime ?? 0)
  }
}
