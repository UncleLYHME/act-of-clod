import { any, scatter, type Sfx, type Synth, up } from './synth.ts'

/** Coins go up this as a chain grows. */
const LADDER = [0, 2, 4, 7, 9] as const

const brass = (s: Synth, hz: number, at: number, dur: number, vol: number): void => {
  s.tone({ hz, wave: 'sawtooth', cut: [500, 2600, 900], dur, vol, at, attack: 0.02, hold: 0.5 }).tone({ hz: hz * 1.004, wave: 'sawtooth', cut: [400, 1900, 700], dur, vol: vol * 0.7, at, attack: 0.025, hold: 0.5 })
}

/** Money, paperwork and things with a tune in them. */
export const JINGLES = {
  coin: (s, k, step) => {
    const hz = up(1047, (LADDER[step % 5] ?? 0) + 12 * Math.min(1, Math.floor(step / 5)))
    s.chime({ hz, partials: [1, 2.76], dur: 0.09, vol: 0.12 * k }).chime({ hz: hz * 1.335, partials: [1, 2.76, 5.4], dur: 0.34, vol: 0.14 * k, at: 0.05 })
  },
  cash: (s) => {
    // drawer, bell, and a handful of change
    s.noise({ hz: [1500, 620], q: 1, dur: 0.06, hold: 0.18, vol: 0.8 }).tone({ hz: [170, 90], dur: 0.08, vol: 0.4 }).chime({ hz: 2093, partials: [1, 2.4, 3.9], dur: 0.7, vol: 0.2, at: 0.07 }).noise({ hz: [900, 1600], q: 1, dur: 0.12, vol: 0.4, at: 0.09 })
    scatter(7, 0.16, 0.5, (at) => s.chime({ hz: any(2600, 4400), partials: [1, 1.6], dur: 0.08, vol: 0.06, at }))
  },
  stamp: (s) => { s.noise({ hz: 2600, q: 2, dur: 0.02, vol: 0.4 }).tone({ hz: [165, 72, 44], dur: 0.19, hold: 0.09, vol: 1.06, at: 0.03 }).noise({ hz: [900, 260], q: 0.6, dur: 0.12, vol: 1.1, at: 0.03 }).noise({ hz: 3400, q: 3, dur: 0.02, vol: 0.35, at: 0.17 }) },
  card: (s) => { s.noise({ hz: [1250, 3600, 2200], q: 0.9, dur: 0.07, attack: 0.009, hold: 0.24, vol: 0.32 * any(0.9, 1.1) }).noise({ hz: 1100, q: 1.4, dur: 0.03, vol: 0.5, at: 0.06 }) },
  pick: (s) => { s.noise({ hz: 2800, q: 2, dur: 0.018, vol: 0.8 }).pluck({ hz: [360, 280], dur: 0.1, hold: 0.12, vol: 0.4 }).noise({ hz: 3900, q: 3, dur: 0.014, vol: 0.4, at: 0.055 }) },
  typewriter: (s) => {
    let at = 0
    for (let i = 0; i < 9; i++) {
      s.noise({ hz: any(2400, 4200), q: 2.4, dur: 0.02, vol: 0.9, at }).tone({ hz: [any(190, 260), 90], dur: 0.035, vol: 0.35, at })
      at += i === 4 ? 0.16 : any(0.055, 0.095)
    }
    s.chime({ hz: 2350, partials: [1, 2.7], dur: 0.6, vol: 0.16, at: at + 0.05 })
  },
  fanfare: (s) => {
    for (const [i, [n, at, dur]] of ([[0, 0, 0.13], [0, 0.14, 0.13], [0, 0.28, 0.13], [4, 0.42, 0.24], [7, 0.66, 0.24], [12, 0.92, 0.85]] as const).entries()) for (const [v, k] of i === 5 ? ([[0, 1], [-5, 0.7], [-8, 0.7]] as const) : ([[0, 1], [-5, 0.5]] as const)) brass(s, up(392, n + v), at, dur, 0.2 * k)
    s.noise({ hz: 6500, q: 0.4, dur: 1.1, vol: 0.4, at: 0.92 }).tone({ hz: [120, 45], dur: 0.25, vol: 0.9, at: 0.92 })
  },
  // wah, wah, wah, waaaaah
  denied: (s) => { [0, -1, -2, -3].forEach((n, i) => { const hz = up(233, n), last = i === 3; s.mouth({ hz: last ? [hz, hz, hz * 0.94] : [hz * 1.02, hz], say: last ? ['u', 'a', 'o', 'a', 'o', 'u'] : ['u', 'a', 'o'], dur: last ? 1.1 : 0.3, vol: 0.75, at: i * 0.32, attack: 0.03, breath: 0, wobble: last ? [6, 9] : [5, 2] }) }) },
  found: (s) => { [0, 4, 7, 11, 14, 19].forEach((n, i) => s.chime({ hz: up(523, n), partials: [1, 2, 3.01], dur: 0.6, vol: 0.2, at: i * 0.065 })); scatter(8, 0.35, 0.95, (at) => s.chime({ hz: any(3000, 6000), partials: [1], dur: 0.12, vol: 0.05, at })) },
  // the real tones, for anybody who wants to ring somebody
  dial: (s, _, step) => { for (const hz of [[697, 1209], [697, 1336], [697, 1477], [770, 1209], [770, 1336]][step % 5] ?? []) s.tone({ hz, dur: 0.15, vol: 0.2, hold: 0.8 }) },
  // words, at the far end of a long wire
  adviser: (s) => { let at = 0; for (let i = 0; i < 9; i++) { const dur = any(0.09, 0.2), hz = any(150, 215) * (i > 6 ? 0.86 : 1); s.mouth({ hz: [hz, hz * any(0.88, 1.12)], say: [(['a', 'e', 'o', 'u'] as const)[Math.floor(any(0, 4))] ?? 'a', 'm'], dur, vol: 0.4, at, attack: 0.02, breath: 0.1 }); at += dur + (i === 3 ? 0.13 : any(0, 0.035)) } },
  ding: (s, k) => {
    s.noise({ hz: [3100, 1460], q: 1.1, dur: .023, vol: .38 * k })
      .chime({ hz: 1137, partials: [1, 1.007, 2.73, 4.31], dur: 1.08, vol: .51 * k })
      .chime({ hz: 884, partials: [1, 2.07, 3.39], dur: .29, vol: .18 * k })
  },
  toll: (s, k) => {
    s.noise({ hz: 1570, q: 2, dur: .027, vol: .34 * k })
    for (const [at, vol] of [[0, .53], [.31, .196]] as const) {
      s.chime({ hz: 476, partials: [1, 1.51, 2.06, 2.63, 4.28], dur: 1.83, vol: vol * k, at })
    }
  },
  // A finger on the launch's air valve. Two short trumpets come up
  // to pressure a little apart, then die away as the valve springs shut.
  hoot: (s, k) => {
    s.noise({ hz: [3650, 1720, 690], q: 1.16, dur: .31, hold: .52, vol: .17 * k })
    for (const [hz, at] of [[209, .014], [263, .028]] as const) {
      s.tone({ hz: [hz * .91, hz, hz * 1.012, hz, hz * .963], at, dur: .398, attack: .041,
        wave: 'sawtooth', cut: [553, 2060, 1680, 479], vol: k * .253, hold: .63 })
        .tone({ hz: [hz * 1.94, hz * 2.004, hz * 1.98], at, dur: .399, attack: .055, hold: .55, vol: k * .086 })
    }
    s.noise({ hz: [1920, 570], at: .313, q: .82, dur: .136, vol: .123 * k })
  },
  foghorn: (s, k) => {
    for (const hz of [134, 179, 270]) {
      s.tone({ hz: [hz * .955, hz, hz * 1.003, hz, hz * .966], dur: 1.61, attack: .082, hold: .69,
        wave: 'sawtooth', cut: [380, 1350, 985, 370], vol: k * .19 })
    }
    s.noise({ hz: [870, 1190, 206], q: .85, dur: 1.86, attack: .09, hold: .62, vol: .125 * k })
  },
  bell: (s, k) => { s.noise({ hz: 2200, q: 1, dur: 0.03, vol: 0.6 * k }).chime({ hz: 98, partials: [1, 2, 2.4, 3, 4.03, 5.4, 6.7], dur: 3.6, vol: 0.6 * k }).chime({ hz: 196.7, partials: [1, 2.01, 2.76, 4.1], dur: 2.4, vol: 0.4 * k }) },
  piano: (s) => {
    scatter(20, 0, 0.16, (at) => { const hz = up(55, Math.floor(any(0, 48))); s.pluck({ hz, dur: any(0.8, 1.5), vol: 0.26, at }).tone({ hz, dur: any(0.6, 1.4), vol: 0.1, wave: 'triangle', at }) })
    s.tone({ hz: [120, 34], dur: 0.5, vol: 1.2 }).noise({ hz: [1300, 300], q: 0.5, dur: 0.4, vol: 1 })
    // one key it had been saving
    s.pluck({ hz: 1568, dur: 0.6, vol: 0.4, at: 1.15 }).tone({ hz: 1568, dur: 0.5, vol: 0.12, at: 1.15 })
  },
  horn: (s) => { for (const [at, dur] of [[0, 0.13], [0.18, 0.42]] as const) for (const hz of [349, 440]) s.tone({ hz: [hz * 0.94, hz, hz, hz * 0.975], wave: 'sawtooth', cut: [1500, 2400], dur, vol: 0.2, at, attack: 0.012, hold: 0.8 }) },
  ring: (s) => { for (const d of [0, 0.42]) for (let i = 0; i < 9; i++) s.chime({ hz: i % 2 ? 1330 : 1060, partials: [1, 2.7], dur: 0.09, vol: 0.17, at: d + i * 0.034 + any(0, 0.003) }) },
  disco: (s) => {
    [0, 12, 7, 12, 10, 12, 7, 3, 0, 12, 15, 12].forEach((n, i) => {
      s.tone({ hz: up(82.4, n), wave: 'sawtooth', cut: [1800, 300], dur: 0.14, vol: 0.4, at: i * 0.125 })
      if (i % 2 === 0) s.tone({ hz: [150, 42], dur: 0.12, vol: 0.9, at: i * 0.125 })
      if (i % 4 === 2) s.noise({ hz: 1900, q: 0.6, dur: 0.1, vol: 0.6, at: i * 0.125 })
      s.noise({ hz: 8000, q: 1.5, dur: i % 2 ? 0.08 : 0.03, vol: 0.28, at: i * 0.125 })
    })
    for (const [n, at] of [[0, 0], [3, 0], [7, 0], [0, 0.75], [3, 0.75], [8, 0.75]] as const) s.tone({ hz: up(330, n), wave: 'sawtooth', cut: [2400, 700], dur: 0.2, vol: 0.09, at })
  },
  // badum, tss
  drums: (s) => {
    for (const [at, hz] of [[0, 210], [0.13, 150], [0.26, 105]] as const) s.tone({ hz: [hz, hz * 0.45], dur: 0.2, vol: 0.9, at }).noise({ hz: 1900, q: 0.7, dur: 0.06, vol: 0.5, at })
    s.noise({ hz: 7200, q: 0.5, dur: 1, vol: 0.6, at: 0.46 }).chime({ hz: 3100, partials: [1, 1.34, 1.79], dur: 0.7, vol: 0.05, at: 0.46 }).tone({ hz: [130, 42], dur: 0.16, vol: 0.9, at: 0.46 })
  },
  warble: (s) => { s.tone({ hz: Array.from({ length: 15 }, (_, i) => (i % 2 ? 980 : 420) + i * 22), dur: 1.15, vol: 0.22, hold: 0.7 }).tone({ hz: Array.from({ length: 15 }, (_, i) => (i % 2 ? 1475 : 635) + i * 30), dur: 1.15, vol: 0.09, wave: 'triangle', hold: 0.7 }) },
} satisfies Record<string, Sfx>
