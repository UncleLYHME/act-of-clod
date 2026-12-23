import type { Desk } from './desk.ts'
import { Synth, up } from './synth.ts'

const STEP = 0.2, C = 130.81
/** Two beats to the bar and eight steps to a chord. You are third in the queue. */
const CHORDS = [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5]] as const
const BASS: readonly (readonly [step: number, note: number])[] = [[0, 0], [3, 2], [4, 2], [7, 0]]
const KNOCK = [0, 3, 6, 10, 13]
const MELODY = [16, null, 19, null, null, 16, 14, null, 12, null, 16, null, null, 12, 9, null, 14, null, 17, null, null, 14, 12, null, 11, null, 14, null, 19, null, 17, null] as const

/** Hold music, played by nobody in particular. */
export class Band {
  private readonly desk: Desk
  private beat = 0
  private next: number

  constructor(desk: Desk) {
    this.desk = desk
    this.next = desk.ctx.currentTime + 0.3
  }

  update(): void {
    const t = this.desk.ctx.currentTime
    // after a spell in a background tab, carry on from here rather than catching up
    if (this.next < t - 1) this.next = t
    for (; this.next < t + 0.15; this.next += STEP) this.play(this.beat++, this.next)
  }

  private play(beat: number, at: number): void {
    const s = new Synth(this.desk, this.desk.music, at), i = beat % 8, bar = Math.floor(beat / 8) % 4, chord = CHORDS[bar] ?? CHORDS[0], verse = Math.floor(beat / 32) % 4
    for (const [step, note] of BASS) if (step === i) s.pluck({ hz: up(C / 2, chord[note] ?? 0), dur: 0.42, vol: 0.85 }).tone({ hz: up(C / 2, chord[note] ?? 0), dur: 0.34, vol: 0.4 })
    if (i === 1 || i === 4 || (i === 6 && bar % 2)) for (const n of chord) s.tone({ hz: up(C * 2, n), dur: 0.36, vol: 0.075 }).tone({ hz: up(C * 4, n), dur: 0.12, vol: 0.02 })
    s.noise({ hz: 7200, q: 1.2, dur: i % 2 ? 0.06 : 0.03, vol: i % 2 ? 0.16 : 0.09 })
    if (KNOCK.includes(beat % 16)) s.tone({ hz: [880, 700], dur: 0.03, vol: 0.13, wave: 'triangle' })
    const m = MELODY[beat % 32]
    if ((verse === 1 || verse === 2) && m !== null && m !== undefined) {
      const hz = up(C * 2, m)
      s.tone({ hz, dur: 0.42, vol: 0.24, attack: 0.02 }).tone({ hz: hz * 2, dur: 0.2, vol: 0.05 }).tone({ hz: hz * 3.01, dur: 0.05, vol: 0.05 })
    }
  }
}
