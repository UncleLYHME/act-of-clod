import { tread } from './tread.ts'
import { any, scatter, type Sfx } from './synth.ts'


/** Things hitting things, and what comes off them. `k` is how hard. */
export const HITS = {
  // A wrapped bundle gives, then a spray of broken straw.
  chaff: (s, k) => {
    s.noise({ hz: [540, 221], q: .957, dur: .133, vol: .94 * k })
      .noise({ hz: [2520, 1460, 710], q: .77, dur: .319, vol: .526 * k, attack: .009 })
    scatter(9, .011, .227, at => {
      s.noise({ hz: any(1580, 6720), q: 1.96, dur: any(.021, .057), vol: any(.19, .61) * k, at })
    })
  },
  // a sack of laundry with somebody in it
  thud: (s, k) => {
    s.noise({ hz: [460, 180], dur: 0.15, vol: 0.42 * k, at: 0.045, hold: 0.12 })
    const r = any(0.88, 1.12)
    s.tone({ hz: [165 * r, 62, 40], dur: 0.24, vol: 0.95 * k }).noise({ hz: [900 * r, 240], q: 0.6, dur: 0.11, vol: 0.8 * k }).noise({ hz: 2100 * r, q: 0.8, dur: 0.03, vol: 0.35 * k })
    s.tone({ hz: [240 * r, 330 * r, 210], dur: 0.09, vol: 0.12 * k, wave: 'triangle', at: 0.05 })
  },
  // The boot and the short, pitched sound of the inflated bladder.
  kick: (s, k) => {
    const r = any(.94, 1.06)
    s.noise({ hz: [2450, 550], q: .74, dur: .041, vol: .68 * k })
      .tone({ hz: [204 * r, 102 * r, 89 * r], dur: .163, vol: .97 * k })
      .tone({ hz: [386 * r, 192 * r], dur: .094, vol: .31 * k, wave: 'triangle', at: .007 })
      .noise({ hz: [570, 210], q: 1.8, dur: .11, vol: .57 * k, at: .004 })
  },
  // Air forced out of a rubber bladder, then drawn back in.
  squeak: (s, k) => {
    const r = any(.91, 1.04)
    s.tone({ hz: [540 * r, 1240 * r, 1016 * r, 832 * r], wave: 'triangle', dur: .135, vol: .354 * k, hold: .42 })
      .tone({ hz: [714 * r, 1021 * r, 701 * r], wave: 'triangle', dur: .127, at: .145, vol: .232 * k, hold: .37 })
      .noise({ hz: [957, 2948, 1373], dur: .219, vol: .139 * k, q: .9 })
  },
  // A bite through a crust, a softer chew and a swallow.
  bite: (s, k) => {
    const r = any(.91, 1.09)
    for (const [at, gain] of [[0, .81], [.117, .59], [.214, .36]] as const) {
      s.noise({ hz: [3350 * r, 1120], q: 1.31, dur: .046, vol: .59 * gain * k, at })
        .noise({ hz: [1300 * r, 420], q: .89, dur: .091, vol: .683 * gain * k, at: at + .009 })
      scatter(5, at, at + .046, t => s.noise({ hz: any(2100, 5320), q: 3.1, dur: .019, vol: .74 * gain * k, at: t }))
    }
    s.tone({ hz: [316 * r, 467 * r, 152 * r], dur: .12, vol: .342 * k, wave: 'triangle', at: .317 })
  },
  // A hot plate hisses, with a few bright snaps as fat spits off it.
  sizzle: (s, k) => {
    s.noise({ hz: [3100, 5100, 2960], q: .81, dur: .648, vol: .196 * k, hold: .34 })
      .noise({ hz: [984, 1470, 674], q: 1.06, dur: .54, vol: .124 * k, hold: .49 })
    for (let i = 0; i < 14; i++) {
      const at = .032 * i + any(0, .024), r = any(.71, 1.3)
      s.noise({ hz: [4310 * r, 1740 * r], dur: any(.016, .047), vol: any(.26, .47) * k, q: 1.24, at })
        .tone({ hz: [1040 * r, 1730 * r, 598 * r], dur: .019, vol: .061 * k, at })
    }
  },
  // A thin rolled rim rings with several inharmonic overtones.
  // The dented sidewall flexes and sounds a duller second time.
  clatter: (s, k) => {
    const r = any(.91, 1.13)
    for (const [at, scale] of [[0, 1], [.081, .62], [.21, .36]] as const) {
      const f = any(471, 587) * r
      s.noise({ hz: [4400, 751], q: 1.17, dur: .071, vol: .62 * k * scale, at })
        .tone({ hz: [f * 1.15, f, f * .99], dur: .187, vol: .45 * k * scale, at })
        .tone({ hz: [f * 2.66, f * 2.507], dur: .265, vol: .262 * k * scale, at })
        .tone({ hz: f * 4.117, dur: .15, vol: .119 * k * scale, at })
    }
  },
  // Pull cord, uneven two-stroke ignition, then a dying cough.
  putter: s => {
    s.noise({ hz: [620, 1760, 510], dur: .187, vol: .32, hold: .64 })
      .tone({ hz: [122, 71], dur: .104, vol: .6, wave: 'triangle' })
      .tone({ hz: [43, 84, 86, 68, 32], at: .127, dur: 1.075, hold: .64, vol: .205, wave: 'sawtooth', cut: [430, 940, 243] })
    let at = .126
    for (let i = 0; i < 15; i++) {
      const k = Math.sin(Math.PI * i / 14)
      s.noise({ hz: [1820, 473], dur: .062, vol: .28 * any(.67, 1), at })
        .tone({ hz: [145 + 44 * k, 49 + 22 * k], wave: 'triangle', dur: .098, vol: .45, at })
      at += (.091 - k * .043) * any(.95, 1.06)
    }
  },
  // A wet slap followed by the last few drops leaving the counter.
  splat: (s, k) => {
    const r = any(.84, 1.1)
    s.noise({ hz: [4190, 1490, 470], q: .58, dur: .087, vol: .68 * k })
      .tone({ hz: [273 * r, 124, 72], dur: .122, vol: .78 * k })
      .noise({ hz: [590, 1400, 205], q: 1.02, dur: .21, at: .018, vol: .65 * k })
    for (let i = 0; i < 6; i++) {
      const f = any(488, 1650)
      s.tone({ hz: [f, f * 1.8], dur: any(.019, .057), at: .028 * i + .022, vol: .174 * k / (1 + i * .28) })
    }
  },
  // celery, mostly
  crunch: (s, k) => {
    s.tone({ hz: [210, 84, 52], dur: 0.19, vol: 0.36 * k, at: 0.065, wave: 'triangle' })
    const r = any(0.9, 1.1)
    s.tone({ hz: [130 * r, 48, 32], dur: 0.38, vol: 1.1 * k }).noise({ hz: [1300, 380], q: 0.5, dur: 0.24, vol: 1 * k })
    scatter(6, 0, 0.13, (at) => s.noise({ hz: any(1400, 3600), q: 5, dur: 0.022, vol: 1.3 * k, at }))
    scatter(7, 0.12, 0.6, (at) => s.noise({ hz: any(700, 2600), q: 3, dur: 0.05, vol: 0.34 * k * (1 - at), at }))
  },
  // Two full bottles kiss, then the necks touch on the way back.
  clink: (s, k) => {
    const pitch = any(.94, 1.06)
    for (const [at, hz, strength] of [[0, 997, 1], [.021, 1151, .79], [.102, 989, .47]] as const) {
      s.chime({ hz: hz * pitch, partials: [1, 2.72, 4.45], dur: .142, vol: strength * .147 * k, at })
        .noise({ hz: 2810, q: 1.3, dur: .015, vol: strength * .48 * k, at })
    }
    s.tone({ hz: [242, 179], dur: .071, vol: .22 * k, wave: 'triangle' })
  },
  glass: (s, k) => {
    s.chime({ hz: any(840, 1120), partials: [1, 2.32, 3.8], dur: 0.27, vol: 0.13 * k })
    s.noise({ hz: 6200, q: 0.8, dur: 0.16, vol: 1 * k }).noise({ hz: 3100, q: 2, dur: 0.05, vol: 0.8 * k }).tone({ hz: [310, 120], dur: 0.07, vol: 0.3 * k })
    scatter(9, 0.02, 0.3, (at) => s.chime({ hz: any(2100, 5200), partials: [1, 1.52, 2.31], dur: any(0.08, 0.26), vol: 0.085 * k, at }))
    // the bits that take a moment to land
    scatter(7, 0.3, 0.95, (at) => s.chime({ hz: any(3200, 6800), partials: [1, 1.7], dur: 0.09, vol: 0.05 * k, at }))
  },
  // toughened: one pop, and then a bucket of gravel somebody has polished
  cubes: (s, k) => {
    s.noise({ hz: [1850, 680], dur: 0.32, vol: 0.35 * k, at: 0.055, hold: 0.21 })
    s.noise({ hz: 4200, q: 0.7, dur: 0.05, vol: 1.5 * k }).tone({ hz: [420, 150], dur: 0.05, vol: 0.4 * k }).noise({ hz: [7600, 5200], q: 0.9, dur: 0.34, vol: 0.55 * k, at: 0.01 })
    scatter(16, 0.03, 0.7, (at) => s.chime({ hz: any(3600, 7400), partials: [1, 1.83], dur: any(0.03, 0.07), vol: 0.06 * k * (1 - at), at }))
    scatter(8, 0.1, 0.6, (at) => s.noise({ hz: any(5200, 8200), q: 6, dur: 0.012, vol: 0.5 * k * (1 - at), at }))
  },
  boom: (s, k) => {
    s.noise({ hz: [380, 125], type: 'lowpass', dur: 0.94, vol: 1.1 * k, attack: 0.08, hold: 0.16, at: 0.11 })
    s.noise({ hz: 3200, q: 0.4, dur: 0.05, vol: 1.6 * k }).tone({ hz: [150, 46, 24], dur: 1.25, vol: 1.7 * k }).tone({ hz: [82, 30], dur: 0.5, vol: 0.7 * k, wave: 'triangle' })
    s.noise({ hz: [2600, 420, 110], q: 0.4, dur: 1.5, vol: 1.9 * k, type: 'lowpass' }).noise({ hz: [700, 180], q: 0.6, dur: 0.7, vol: 0.9 * k, at: 0.06 })
    scatter(12, 0.3, 1.7, (at) => s.noise({ hz: any(900, 3800), q: 3, dur: 0.07, vol: 0.4 * k * (1.9 - at) * 0.6, at }))
  },
  crack: (s, k) => {
    s.noise({ hz: [1250, 490], q: 3, dur: 0.11, vol: 0.72 * k, at: any(0.022, 0.046) })
    const r = any(0.85, 1.15)
    s.noise({ hz: 2300 * r, q: 1, dur: 0.035, vol: 1.3 * k }).noise({ hz: [900 * r, 300], q: 0.9, dur: 0.2, vol: 0.7 * k, at: 0.012 }).tone({ hz: [190 * r, 70], dur: 0.1, vol: 0.4 * k })
    scatter(6, 0.04, 0.4, (at) => s.noise({ hz: any(1800, 4200), q: 5, dur: 0.018, vol: 0.7 * k * (1 - at * 1.6), at }))
  },
  // a building having second thoughts: lots of little slips that speed up
  creak: (s) => {
    s.tone({ hz: [120, 146, 128, 210], wave: 'triangle', dur: 1.4, vol: 0.11, attack: 0.22, hold: 0.66 })
    let at = 0
    for (let i = 0; at < 1.5; i++) {
      s.pluck({ hz: 58 + i * 2.2 + any(0, 9), dur: 0.12, vol: 0.55, at }).noise({ hz: 420 + i * 26, q: 7, dur: 0.05, vol: 0.7, at })
      at += 0.11 * 0.95 ** i + any(0, 0.03)
    }
    s.noise({ hz: [110, 240], q: 1.2, dur: 1.8, vol: 0.9, type: 'lowpass', attack: 0.5 })
  },
  rumble: (s) => {
    s.noise({ hz: [740, 240], dur: 1.6, vol: 0.65, attack: 0.14, hold: 0.18, at: 0.65 })
    s.noise({ hz: [90, 260, 120], q: 0.5, dur: 4, vol: 2.4, type: 'lowpass', attack: 0.35, hold: 0.35 }).tone({ hz: [58, 27], dur: 3.4, vol: 1, attack: 0.2 })
    scatter(26, 0.2, 3.2, (at) => s.tone({ hz: [any(80, 170), 40], dur: 0.16, vol: 0.5, at }).noise({ hz: any(300, 1700), q: 0.8, dur: any(0.08, 0.25), vol: 0.6, at }))
    s.noise({ hz: [3000, 1200], q: 0.4, dur: 2.6, vol: 0.22, at: 1.6, attack: 0.8 })
  },
  door: (s, k) => {
    s.tone({ hz: [148, 73], dur: 0.17, vol: 0.32 * k, at: 0.29 }).noise({ hz: 680, dur: 0.09, vol: 0.5 * k, at: 0.29 })
    s.tone({ hz: [210, 74], dur: 0.17, vol: 0.9 * k }).noise({ hz: 1300, q: 0.8, dur: 0.1, vol: 0.9 * k }).pluck({ hz: 150, dur: 0.12, vol: 0.6 * k })
    // hinges
    s.tone({ hz: [620, 900, 520], dur: 0.17, vol: 0.09, wave: 'sawtooth', cut: 2400, at: 0.07 }).noise({ hz: 2600, q: 4, dur: 0.03, vol: 0.5 * k, at: 0.3 })
  },
  // The pallet of a clock striking the escape wheel.
  tick: (s, k) => {
    s.noise({ hz: [3000, 1270], dur: 0.041, q: 2.8, vol: 0.87 * k })
      .tone({ hz: [1030, 847], dur: 0.042, vol: 0.36 * k, wave: 'triangle' })
      .tone({ hz: 302, dur: 0.106, vol: 0.37 * k, at: 0.019 })
  },
  snap: (s) => {
    s.noise({ hz: [1800, 3300], q: 2, dur: 0.08, vol: 0.55, hold: 0.16, at: 0.016 })
    const r = any(0.9, 1.1)
    s.noise({ hz: 3000 * r, q: 0.8, dur: 0.025, vol: 1.4 }).pluck({ hz: 210 * r, dur: 0.14, vol: 0.8 }).tone({ hz: [420 * r, 120], dur: 0.07, vol: 0.4, wave: 'triangle' })
    scatter(3, 0.05, 0.22, (at) => s.noise({ hz: any(1500, 3000), q: 5, dur: 0.02, vol: 0.4, at }))
  },
  // A sleeve accelerating past the ear. Leave a short gap for the impact.
  swish: (s) => {
    const r = any(.92, 1.08)
    s.noise({ hz: [370, 1620 * r, 270], q: .84, dur: .164, attack: .052, hold: .12, vol: .53 })
      .noise({ hz: [1140, 3620 * r, 910], q: .6, dur: .125, attack: .033, at: .021, vol: .21 })
  },
  slap: (s) => {
    s.noise({ hz: [3200, 880], q: 1.7, dur: 0.055, vol: 0.56, at: 0.013 })
    const r = any(0.9, 1.1)
    s.noise({ hz: 1700 * r, q: 0.5, dur: 0.045, vol: 1.7 }).noise({ hz: 700, q: 1, dur: 0.09, vol: 0.7, at: 0.004 }).tone({ hz: [320 * r, 110], dur: 0.08, vol: 0.55 })
  },
  scrub: (s, k) => {
    const r = any(.96, 1.04)
    s.tone({ hz: [93, 105 * r, 101], dur: .586, vol: .212 * k, attack: .082, hold: .69, wave: 'triangle' })
      .noise({ hz: [172, 279, 146], q: 1.26, dur: .591, attack: .071, hold: .51, vol: .96 * k })
    // Three folds of wet cloth slapping the panel, a half-turn apart as a group.
    for (const at of [0, .17, .35]) {
      s.noise({ hz: [380, 880 * r, 270], q: .61, dur: .21, attack: .045, hold: .33, vol: .74 * k, at })
        .noise({ hz: [2440 * r, 1440], q: .5, dur: .126, attack: .023, vol: .34 * k, at: at + .047 })
    }
  },
  wash: (s, k) => {
    s.noise({ hz: [510, 1140, 860, 440], q: .61, dur: .769, vol: .79 * k, attack: .152, hold: .43 })
      .noise({ hz: [2800, 2400, 3100, 1500], q: .58, dur: .623, vol: .48 * k, attack: .093, hold: .46 })
    scatter(8, .02, .54, at => s.noise({ hz: any(620, 1420), q: 1.1, vol: .218 * k, dur: .127, at }))
  },
  splash: (s) => {
    s.noise({ hz: [720, 2900, 850], dur: 0.46, vol: 0.42, attack: 0.055, hold: 0.25, at: 0.03 })
    s.tone({ hz: [240, 60], dur: 0.2, vol: 0.7 }).noise({ hz: [500, 1500, 700], q: 0.5, dur: 0.7, vol: 1.1 }).noise({ hz: [3600, 2000], q: 0.6, dur: 0.6, vol: 0.4, at: 0.05 })
    scatter(9, 0.18, 0.95, (at) => { const hz = any(420, 1100); s.tone({ hz: [hz, hz * 1.9], dur: 0.055, hold: 0.29, vol: 0.11, at }) })
  },
  step: tread,
  hop: (s) => {
    s.noise({ hz: [1600, 650], dur: 0.11, vol: 0.36, hold: 0.15, at: 0.012 })
    s.tone({ hz: [185, 420, 480], dur: 0.14, hold: 0.42, vol: 0.23, wave: 'triangle' }).noise({ hz: [500, 1300], q: 0.8, dur: 0.09, vol: 0.4 })
  },
  flop: (s) => {
    s.noise({ hz: [1150, 470], dur: 0.18, vol: 0.46, at: 0.095 }).tone({ hz: [125, 65], dur: 0.14, vol: 0.27, at: 0.095 })
    s.noise({ hz: [950 * any(0.9, 1.1), 320], q: 0.7, dur: 0.15, vol: 0.9 }).tone({ hz: [190, 90], dur: 0.12, vol: 0.4 }).tone({ hz: [240, 390], dur: 0.09, vol: 0.13, wave: 'triangle', at: 0.05 })
  },
  grab: (s) => { s.noise({ hz: [700, 2200], q: 1.2, dur: 0.06, vol: 0.9 }).noise({ hz: 500, q: 1, dur: 0.05, vol: 0.8, at: 0.05 }).pluck({ hz: [210, 145], hold: 0.11, dur: 0.12, vol: 0.4, at: 0.05 }) },
  paper: (s) => {
    s.noise({ hz: [1350, 3800, 1100], dur: 0.17, vol: 0.31, attack: 0.03, hold: 0.2, at: 0.052 })
    s.noise({ hz: [2400, 4200, 1700], q: 0.6, dur: 0.24, vol: 0.55 })
    scatter(7, 0, 0.26, (at) => s.noise({ hz: any(2500, 6000), q: 2.5, dur: 0.02, vol: 0.55, at }))
  },
  fizz: (s) => {
    s.noise({ hz: [2400, 6200], q: 0.6, dur: 1.1, vol: 0.5, attack: 0.05, hold: 0.3 }).tone({ hz: [420, 980, 1700], dur: 0.35, hold: 0.54, vol: 0.085 })
    scatter(12, 0, 1, (at) => s.noise({ hz: any(3500, 8000), q: 4, dur: 0.018, vol: 0.6, at }))
  },
  boing: (s) => {
    s.noise({ hz: [840, 210], dur: 0.11, vol: 0.53 })
    const r = any(0.92, 1.08)
    s.tone({ hz: [120 * r, 430 * r, 190 * r, 360 * r, 220 * r, 290 * r, 240 * r], dur: 0.62, hold: 0.48, vol: 0.42, wave: 'triangle' }).tone({ hz: [240 * r, 870 * r, 380 * r, 720 * r, 440 * r], dur: 0.36, vol: 0.14, wave: 'sawtooth', cut: 1600 })
    s.tone({ hz: [150, 60], dur: 0.09, vol: 0.6 })
  },
  trickle: (s, k) => { scatter(5, 0, 0.42, (at) => { const hz = any(500, 1300); s.tone({ hz: [hz, hz * 1.7], dur: 0.065, hold: 0.35, vol: 0.045 * k, at }) }); s.noise({ hz: [2600, 3200, 2400], q: 0.5, dur: 0.6, vol: 0.13 * k, attack: 0.15, hold: 0.4 }) },
  geyser: (s) => { s.noise({ hz: [380, 1700, 1100, 600], q: 0.5, dur: 3.2, vol: 1.1, attack: 0.18, hold: 0.55 }).tone({ hz: [70, 130, 60], dur: 0.9, hold: 0.27, vol: 0.39 }) },
  // rubber, asked to do too much
  skid: (s) => { s.noise({ hz: [1150, 2050, 1740, 2130, 1300], q: 9, dur: 0.75, vol: 1.1, attack: 0.03, hold: 0.5 }).tone({ hz: [980, 1180, 760], dur: 0.7, vol: 0.12, wave: 'sawtooth', cut: 2600, attack: 0.04 }) },
  siren: (s) => { s.tone({ hz: [580, 850, 950, 810, 580], dur: 0.98, vol: 0.34, wave: 'triangle', attack: 0.04, hold: 0.7 }).tone({ hz: [290, 425, 475, 405, 290], dur: 0.98, vol: 0.14, wave: 'square', cut: 1500, attack: 0.04, hold: 0.7 }) },
  alarm: (s) => { for (let i = 0; i < 7; i++) s.chime({ hz: i % 2 ? 1455 : 1505, partials: [1, 2.76, 5.4], dur: 0.12, vol: 0.13, at: i * 0.085 }) },
  whistle: (s) => { for (const [at, dur] of [[0, 0.14], [0.2, 0.5]] as const) s.tone({ hz: [2100, 2490, 2410, 2460, 2240], dur, vol: 0.24, wave: 'triangle', at, attack: 0.01, hold: 0.7 }).noise({ hz: 2450, q: 12, dur, vol: 0.5, at, attack: 0.01, hold: 0.7 }) },
  // a very polite threat
  beep: (s) => { let at = 0; for (let i = 0; i < 6; i++) { const hz = any(300, 1300); s.tone({ hz: [hz, hz * any(0.7, 1.5)], dur: 0.08, hold: 0.24, vol: 0.16, wave: 'square', cut: 2400, at }); at += any(0.07, 0.13) } },
  /** The sling letting go, `k` being how far it was pulled. */
  twang: (s, k) => {
    const hard = 0.35 + k * 0.65
    // tape cracking past his ears
    s.noise({ hz: 4200, q: 0.5, dur: 0.02 + k * 0.02, vol: 1.7 * hard }).noise({ hz: [1800, 500], q: 0.8, dur: 0.1, vol: 0.9 * hard })
    s.tone({ hz: [210, 70, 38], dur: 0.3, vol: 1.2 * hard }).pluck({ hz: [70 + k * 60, 52], dur: 0.6, hold: 0.16, vol: 0.86 * hard }).pluck({ hz: [143 + k * 118, 104], dur: 0.45, vol: 0.6 * hard, at: 0.012 })
    // him, leaving
    s.noise({ hz: [350, 900 + k * 2300, 260], q: 1.1, dur: 0.35 + k * 0.5, vol: 1.1 * hard, attack: 0.07 })
    // two very large pencils, like a ruler off the edge of a desk
    let at = 0.1
    const taps = Math.round(6 + k * 14)
    for (let i = 0; i < taps; i++) {
      const left = 1 - i / taps
      s.pluck({ hz: 74 + (1 - left) * 88, dur: 0.09, vol: 0.85 * hard * left, at }).tone({ hz: 148 + (1 - left) * 176, dur: 0.05, vol: 0.26 * hard * left, wave: 'triangle', at })
      at += 0.052 * left + 0.017
    }
  },
} satisfies Record<string, Sfx>
