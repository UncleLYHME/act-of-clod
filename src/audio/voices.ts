import type { PersonId } from '../rules/people.ts'
import { any, type Sfx, type Synth, type Vowel } from './synth.ts'


/** How each of them takes it. */
interface Voice { hz: readonly [number, ...number[]]; say: readonly [Vowel, ...Vowel[]]; wobble: readonly [number, number]; wave?: OscillatorType; breath: number; grunt: number; plea: readonly [Vowel, ...Vowel[]] }
const VOICES: Record<PersonId, Voice> = {
  gary: { hz: [185, 420, 380, 350, 395, 270, 195], say: ['o', 'a', 'a', 'a', 'o'], wobble: [6.4, 17], breath: 0.22, grunt: 175, plea: ['m', 'e', 'm'] },
  nana: { hz: [315, 560, 645, 490, 630, 530, 380], say: ['u', 'o', 'u', 'o', 'u'], wobble: [5.4, 34], breath: 0.3, grunt: 290, plea: ['u', 'o', 'u'] },
  dusty: { hz: [230, 245, 330, 485, 420, 570, 620], say: ['i', 'i', 'a', 'a', 'a'], wobble: [7.5, 9], breath: 0.2, grunt: 150, plea: ['e', 'a'] },
  unit: { hz: [262, 262, 255, 268, 248, 221], say: ['e', 'a', 'e'], wobble: [27, 40], wave: 'square', breath: 0, grunt: 131, plea: ['i', 'u'] },
}

/** One long "waaaah". */
export const scream = (s: Synth, who: PersonId, seconds: number): ReturnType<Synth['mouth']> => {
  const v = VOICES[who], r = any(0.94, 1.07)
  return s.mouth({ hz: v.hz.map((h) => h * r), say: v.say, wobble: v.wobble, wave: v.wave ?? 'sawtooth', breath: v.breath, dur: seconds, vol: 0.5, attack: 0.12, hold: 0.5 })
}
/** The end of one. */
export const grunt = (s: Synth, who: PersonId): void => {
  const v = VOICES[who], hz = v.grunt * any(0.9, 1.1)
  s.mouth({ hz: [hz * 1.5, hz, hz * 0.7], say: ['a', 'u', 'm'], dur: 0.24, vol: 0.54, attack: 0.008, hold: 0.2, breath: v.breath * 1.8, wave: v.wave ?? 'sawtooth' })
}
/** "Mm-mm. Mm-mm." The tape is as tight as it goes and they have noticed. */
export const plea = (s: Synth, who: PersonId): void => {
  const v = VOICES[who], hz = v.grunt * 1.7
  for (const [at, k] of [[0, 1], [0.17, 1.18], [0.52, 1.1], [0.74, 1.32]] as const) s.mouth({ hz: [hz * k, hz * k * 1.12, hz * k * 0.94], say: v.plea, dur: 0.17, vol: 0.34, at, wobble: [13, 10], wave: v.wave ?? 'sawtooth', breath: v.breath })
}

/** Bystanders, motorists and livestock. */
export const CREATURES = {
  // Two rising yelps, with a narrow band of air in the throat.
  gull: (s, k) => {
    const f = any(731, 862)
    for (const [at, dur, r] of [[0, .336, 1], [.367, .248, .902]] as const) {
      const hz = f * r
      s.tone({ hz: [.611 * hz, hz, 1.246 * hz, 1.206 * hz, .915 * hz, .751 * hz],
        dur, at, attack: .033, hold: .61, wave: 'triangle', vol: .461 * k })
        .tone({ hz: [hz * 1.52, hz * 2.483, hz * 2.42, hz * 1.81], dur: dur * .89, at: at + .033, attack: .031, hold: .46, vol: .121 * k })
        .noise({ hz: [hz * 2, hz * 3.14, hz], q: 4, dur, at, attack: .025, hold: .57, vol: .122 * k })
    }
  },
  // A small terrace, not quite in unison. A few late claps.
  roar: (s, k) => {
    for (let i = 0; i < 6; i++) {
      const hz = any(146, 331)
      s.mouth({ hz: [hz, hz * 1.75, hz * 1.59, hz * 1.18], say: ['o', 'a', 'e'], wobble: [7, 16],
        dur: any(.76, 1.22), vol: .165 * k, attack: .075, hold: .37, breath: .41, at: i * .049 })
    }
    s.noise({ hz: [600, 1250, 580], q: .81, dur: 1.68, vol: .29 * k, attack: .19, hold: .32 })
    for (let j = 0; j < 14; j++) s.noise({ hz: any(840, 2300), q: 1, dur: .064, vol: .35 * k, at: .16 + j * .091 + any(0, .075) })
  },
  /** A knock on hollow timber, then several wingbeats rising out of unison. */
  swarm: (s, k) => {
    s.noise({ hz: [1240, 410], dur: .11, vol: .7 * k })
      .tone({ hz: [184, 96], dur: .12, vol: .42 * k })
    for (let i = 0; i < 4; i++) {
      const r = any(.94, 1.06), at = .032 + .043 * i
      s.tone({ hz: [163 * r, 242 * r, (213 + 8 * i) * r, 226 * r, 183 * r], wave: 'sawtooth',
        cut: [470, 1750, 760, 315], dur: .72 + i * .145, attack: .089, hold: .39, vol: .16 * k, at })
    }
  },
  yelp: (s) => { const p = any(330, 620); s.mouth({ hz: [p, p * 1.62, p * 1.28, p * 0.82], say: ['a', 'a', 'o'], dur: 0.3, vol: 0.5, attack: 0.01, breath: 0.25 }) },
  oi: (s) => { const p = any(135, 205); s.mouth({ hz: [p, p * 1.5, p * 0.95], say: ['o', 'o', 'e', 'i', 'i'], dur: 0.4, vol: 0.95, attack: 0.012, breath: 0.3 }) },
  meow: (s) => { const p = any(480, 720); s.mouth({ hz: [p, p * 1.35, p * 1.42, p * 0.92, p * 0.67], say: ['m', 'i', 'a', 'u'], dur: 0.55, vol: 0.5, wobble: [9, 14], breath: 0.1 }) },
  cowbell: (s, k) => {
    const hz = any(537, 573)
    s.noise({ hz: 2520, q: .86, dur: .026, vol: .94 * k })
      .tone({ hz: [205,95], wave: 'triangle', dur: .038, vol: .269 * k })
      .chime({ hz: hz * 2.383, partials: [1, 1.877, 2.501], dur: .126, vol: .27 * k })
      .chime({ hz, partials: [1, 1.464, 2.92, 3.765, 4.17], dur: .448, vol: .298 * k })
      .chime({ hz: hz * 1.026, partials: [1, 1.497, 2.113], dur: .264, vol: .189 * k })
  },
  moo: (s) => { const p = any(92, 125); s.mouth({ hz: [p, p * 1.18, p * 1.34, p * 1.21, p * 0.91, p * 0.77], say: ['m', 'u', 'o', 'u'], dur: 1.15, vol: 1.1, attack: 0.12, wobble: [5, 3] }) },
  quack: (s) => { const p = any(240, 330); for (const at of [0, 0.15]) s.mouth({ hz: [p * 1.2, p, p * 0.75], say: ['e', 'a', 'e'], dur: at ? 0.09 : 0.135, vol: at ? 0.61 : 0.85, at, attack: 0.006, wobble: [70, 55], breath: 0.5 }) },
  honk: (s) => { const p = any(250, 320); s.mouth({ hz: [p * 0.8, p * 1.32, p * 1.15, p * 0.74], say: ['o', 'a', 'e'], dur: 0.27, vol: 1, attack: 0.008, wobble: [52, 46], breath: 0.4 }) },
} satisfies Record<string, Sfx>
