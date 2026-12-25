import type { PersonId } from '../rules/people.ts'
import { Desk } from './desk.ts'
import { EFFECTS, type Effect } from './effects.ts'
import { Sound, type Cue } from './sound.ts'
import { Takes } from './takes.ts'

const RATE = 48000, FRAME = 1 / 60
const HERE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

/** Something to do at a given time. */
type Script = (t: number, sound: Sound) => { speed?: number; pull?: number; slow?: number } | undefined

/** Run the real mixer into memory, a frame at a time. Only the test tools load this. */
async function record(seconds: number, music: number, who: PersonId, script: Script, takes: Takes | null = null): Promise<[Float32Array, Float32Array]> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), sound = new Sound()
  sound.who = who
  sound.takes = takes
  sound.setVolume(0.8, music)
  sound.open(ctx)
  const frame = (t: number): void => { sound.update({ speed: 0, pull: 0, slow: 1, ear: HERE, ...script(t, sound) }) }
  sound.update({ speed: 0, pull: 0, slow: 1, ear: HERE })
  frame(0)
  for (let t = FRAME; t < seconds - 0.05; t += FRAME) void ctx.suspend(t).then(() => { frame(t); void ctx.resume() })
  const b = await ctx.startRendering()
  return [b.getChannelData(0), b.getChannelData(1)]
}

export const effects = Object.keys(EFFECTS) as Effect[]

/** The ones the game plays back instead of making them on the spot. */
export { kept } from './takes.ts'
/** One set for each number: noise and string are different every time the game starts, so one set says little. */
const sets = new Map<number, Promise<Takes>>()
export const rehearse = (set: number): Promise<Takes> => {
  const make = async (): Promise<Takes> => {
    const t = new Takes()
    await t.make(new Desk(new OfflineAudioContext(2, 1, RATE)))
    return t
  }
  const had = sets.get(set) ?? make()
  sets.set(set, had)
  return had
}

/** How many things are set off by `job`: one for a recording, several for anything made on the spot. */
export const started = (job: () => void): number => {
  const all = BaseAudioContext.prototype, { createBufferSource, createOscillator } = all
  let n = 0
  all.createBufferSource = function () { n++; return createBufferSource.call(this) }
  all.createOscillator = function () { n++; return createOscillator.call(this) }
  try { job() } finally { Object.assign(all, { createBufferSource, createOscillator }) }
  return n
}

export const effect = (e: Effect, seconds = 4.5, cue: Cue = {}, from: Takes | null = null): Promise<[Float32Array, Float32Array]> => {
  let done = false
  return record(seconds, 0, 'gary', (_, s) => {
    if (done) return undefined
    done = true
    const n = started(() => { s.play(e, cue) })
    if (from && n !== 1) throw new Error(`${e} at ${cue.k ?? 1} was not played from a recording`)
    return undefined
  }, from)
}

/** Pull back, hold it, let go, fly, and arrive. */
export const fling = (who: PersonId = 'gary', to = 1, music = 0): Promise<[Float32Array, Float32Array]> => {
  const once = new Set<string>(), hold = 2.5, land = hold + 1.9
  let pull = 0
  return record(land + 1.9, music, who, (t, s) => {
    const cue = (name: string, at: number, act: () => void): void => { if (t >= at && !once.has(name)) { once.add(name); act() } }
    if (t < hold) {
      if (t > 0.25) pull = Math.min(to, pull + FRAME * (0.95 - pull * 0.42))
      return { pull }
    }
    cue('go', hold, () => s.launch(pull))
    cue('hit', land, () => { s.hush(); s.play('crunch'); s.play('glass', { at: { x: 5, y: 0, z: -4 } }) })
    for (let i = 0; i < 6; i++) cue(`coin${i}`, land + 0.35 + i * 0.16, () => s.play('coin', { step: i }))
    return { speed: t < land ? 18 + pull * 30 : 0 }
  })
}
