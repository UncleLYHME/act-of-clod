import { any, type Sfx } from './synth.ts'

/** One very short release of steam. The valve opens four times per
 * revolution, alternating sides. Pressure drops as the train coasts. */
export const RAIL_SOUNDS = {
  drains: (s, k) => {
    s.noise({ hz: [6310, 3023, 1034], q: .64, vol: .627 * k, dur: .9, hold: .15, attack: .027 })
      .noise({ hz: [1263, 821, 460], q: 2.1, vol: .379 * k, dur: .653, attack: .106 })
      .tone({ hz: [512, 132], vol: .123 * k, dur: .072 })
  },
  chuff: (s, k, stroke) => {
    const r = any(.95, 1.05) * (stroke % 2 ? .96 : 1.04)
    s.noise({ hz: [936 * r, 433 * r, 234], q: .54, dur: .159, vol: .56 * k, attack: .008 })
      .noise({ hz: [3450, 1741 * r, 913], q: 1.25, dur: .119, vol: .217 * k, attack: .013 })
      .tone({ hz: [159 * r, 86 * r, 71], dur: .124, vol: .249 * k, attack: .004 })
    if (!(stroke % 2)) s.noise({ hz: [2840, 900], q: 1.68, dur: .029, vol: .46 * k, at: .013 })
  },
  // A brass steam whistle. A breath of air leads the pressure rise.
  steam: (s, k) => {
    const r = any(.978, 1.022)
    s.noise({ hz: [2600, 4700, 1960], q: .61, dur: 1.146, vol: .29 * k, hold: .53, attack: .046 })
    for (const [base, lvl] of [[475, .314], [482, .147], [594, .236]] as const) {
      const f = base * r
      s.tone({ hz: [f * .84, f, f * .996, f * 1.002, f, f * .93], dur: .866, vol: lvl * k, hold: .68, attack: .104, at: .044 })
        .tone({ hz: [f * 1.87, f * 2.016, f * 2.01, f * 1.96], dur: .758, vol: lvl * .23 * k, hold: .69, attack: .085, at: .097 })
        .noise({ hz: f * 2.98, q: 10, dur: .802, vol: lvl * .473 * k, hold: .47, attack: .12, at: .071 })
    }
  },
  // Alternating gates share a single, slightly beating metal bowl.
  crossing: (s, k) => {
    const f = any(841, 852)
    s.chime({ hz: f, partials: [1, 1.007, 2.563, 4.295], dur: .571, vol: .239 * k })
      .tone({ hz: [392, 355], dur: .078, vol: .212 * k })
      .noise({ hz: [4170, 730], q: 1.22, dur: .045, vol: .52 * k })
  },
} satisfies Record<string, Sfx>
