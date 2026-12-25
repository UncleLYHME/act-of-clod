import type { Desk } from './desk.ts'
import type { Effect } from './effects.ts'
import { HITS } from './hits.ts'
import { any, Synth, type Sfx } from './synth.ts'

/** The effects that cost most in a crash: how many recordings to keep, and how hard it is hit in them (`k`), about as hard as it mostly is in the game. With two strengths there are as many of each. None is for one that sounds the same however hard it is hit. `k` may only be loudness here, and `step` must do nothing. */
const KEEP = {
  crunch: [5, 0.7], crack: [5, 0.6], thud: [5, 0.28, 0.65], glass: [4, 1], boom: [3, 0.9], rumble: [2],
  creak: [3], paper: [5], cubes: [4, 1], door: [3, 1], fizz: [3],
} as const satisfies Partial<Record<keyof typeof HITS, readonly [takes: number, ...hard: number[]]>>
export const kept = Object.keys(KEEP) as (keyof typeof KEEP)[]
/** A note made twice as loud on the spot is not quite twice as loud altogether, because quiet ones take longer to die away. */
const LOUDER = 0.93
/** Milliseconds of work at a time, and of rest in between, so that nobody sees it being done. */
const WORK = 2, REST = 20

/** One recording, and how fast and how loud to play it this time. */
export interface Take { buffer: AudioBuffer; rate: number; gain: number }

/** Writes down what would be played, to be played bit by bit later. */
class Score extends Synth {
  readonly notes: ((s: Synth) => void)[] = []

  override tone(o: Parameters<Synth['tone']>[0]): this { return this.write(o, (s) => s.tone(o)) }
  override noise(o: Parameters<Synth['noise']>[0]): this { return this.write(o, (s) => s.noise(o)) }
  override pluck(o: Parameters<Synth['pluck']>[0]): this { return this.write(o, (s) => s.pluck(o)) }

  private write(o: { at?: number; dur: number }, note: (s: Synth) => void): this {
    this.notes.push(note)
    this.until = Math.max(this.until, Math.max(0, o.at ?? 0) + o.dur)
    return this
  }
}

/** Starting a crunch means building some fifty audio nodes, and a slow phone cannot do that ten times in one frame. So a few of each are recorded once and played back a little differently every time. */
export class Takes {
  private readonly kept = new Map<Effect, { list: AudioBuffer[]; hard: number }[]>()

  /** Something to play, if there is a recording that will do. */
  pick(e: Effect, k: number): Take | null {
    const far = (hard: number): number => Math.abs(Math.log(k / hard)), it = this.kept.get(e)?.reduce((a, b) => (far(b.hard) < far(a.hard) ? b : a))
    // turned down further than this, a hard hit does not sound like a soft one
    if (!it || k < it.hard / 2) return null
    const buffer = it.list.shift()
    if (!buffer) return null
    // to the back of the queue, so that it is as long as possible until it is heard again
    it.list.push(buffer)
    return { buffer, rate: any(0.95, 1.05), gain: (it.hard ? (k / it.hard) ** LOUDER : 1) * any(0.96, 1.04) }
  }

  /** Record them all. Whatever a browser cannot record goes on being made on the spot. */
  async make(desk: Desk): Promise<void> {
    try {
      for (const e of kept) {
        const [takes, ...hits]: readonly [number, ...number[]] = KEEP[e], sets: { list: AudioBuffer[]; hard: number }[] = []
        for (const hard of hits.length ? hits : [0]) {
          const list: AudioBuffer[] = []
          while (list.length < takes) list.push(await record(desk, HITS[e], hard || 1))
          sets.push({ list, hard })
        }
        // only now, or the first one would be heard over and over
        this.kept.set(e, sets)
      }
    } catch (err) {
      console.warn('the other sounds are made on the spot', err)
    }
  }
}

const rest = (): Promise<void> => new Promise((done) => { setTimeout(done, REST) })

async function record(desk: Desk, effect: Sfx, hard: number): Promise<AudioBuffer> {
  await rest()
  const score = new Score(desk, desk.town, 0), rate = desk.ctx.sampleRate
  effect(score, hard, 0)
  const ctx = new OfflineAudioContext(1, Math.ceil((score.until + 0.03) * rate), rate), synth = new Synth({ ctx, hiss: desk.hiss, string: desk.string }, ctx.destination, 0)
  let from = performance.now()
  for (const note of score.notes) {
    if (performance.now() - from > WORK) {
      await rest()
      from = performance.now()
    }
    note(synth)
  }
  return ctx.startRendering()
}
