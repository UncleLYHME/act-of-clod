import { any, scatter, type Sfx } from './synth.ts'

export const COACHWORK = {
  // A dry pop through the boss, nylon snapping taut and the slower
  // hiss of gas through the vents while the driver rocks back.
  airbag: (s, k) => {
    s.noise({ hz: [3780, 1420, 390], q: .62, dur: .061, vol: 1.12 * k })
      .tone({ hz: [238, 119, 64], dur: .095, vol: .64 * k, at: .01 })
      .noise({ hz: [1300, 446], q: .89, dur: .103, vol: .94 * k, at: .034 })
      .noise({ hz: [4960, 2850, 1470], q: .71, dur: .414, attack: .023, hold: .29, vol: .52 * k, at: .102 })
      .noise({ hz: [1610, 580], q: 1.26, dur: .264, vol: .23 * k, at: .281 })
  },
  // An electric pump takes the load and stops at the upper limit.
  hydraulics: (s, k) => {
    const r = any(.98, 1.04)
    s.noise({ hz: [343, 858, 618], dur: 1.023, q: .83, vol: .31 * k, attack: .082, hold: .78 })
      .tone({ hz: [63, 113, 111, 114, 108, 93], dur: 1.064, wave: 'triangle', vol: .342 * k, attack: .038, hold: .77 })
      .tone({ hz: [219, 468 * r, 456 * r, 441 * r, 314], dur: 1.044, vol: .077 * k, attack: .089, hold: .81 })
      .noise({ hz: [1852, 429], dur: .159, q: .95, vol: .48 * k, at: .947 })
  },
  // The impact gun spins up freely, then knocks as the nut tightens.
  wrench: (s, k) => {
    const r = any(.91, 1.104)
    s.noise({ hz: [918, 4146, 1812], q: .6, dur: .315, attack: .03, hold: .64, vol: .356 * k })
      .tone({ hz: [261, 706 * r, 831 * r, 413, 202], wave: 'triangle', dur: .188, vol: .164 * k, attack: .028, hold: .28 })
    for (let i = 0; i < 7; i++) {
      const at = .102 + .0265 * i + .00239 * i * i, size = k * (1 - i * .05)
      s.noise({ hz: [3110, 928], q: .96, dur: .028, vol: .882 * size, at })
        .tone({ hz: [295 * r, 121], dur: .04, vol: .632 * size, at })
    }
    s.noise({ hz: [2567, 438], q: .73, dur: .132, vol: .216 * k, at: .359 })
  },
  // A thin panel buckles behind the deeper thump of the collision.
  crumple: (s, k) => {
    const r = any(.88, 1.16)
    s.tone({ hz: [157 * r, 73 * r, 39], dur: .334, wave: 'triangle', vol: 1.18 * k })
      .noise({ hz: [641, 223, 89], q: .74, dur: .288, vol: 1.12 * k })
      .noise({ hz: [3218, 728, 413], q: .78, dur: .423, vol: .62 * k, at: .052 })
    for (const [at, depth] of [[.012, 1], [.057, .81], [.095, .66], [.209, .4]] as const) {
      const f = any(357, 542) * r
      s.noise({ hz: [4972, 971], dur: .067, q: .7, vol: depth * .84 * k, at })
        .tone({ hz: [f * 1.23, f, f * .41], dur: .094, vol: depth * .44 * k, at })
        .tone({ hz: [f * 2.95, f * 2.8, f * 1.73], dur: .093, vol: depth * .16 * k, at })
    }
  },
  // The caliper rattles while the edge of the disc runs on the road.
  scrape: (s, k) => {
    const r = any(.87, 1.19)
    s.noise({ hz: [612, 882, 536], q: .56, attack: .026, dur: .411, vol: .45 * k, hold: .37 })
      .noise({ hz: [5487, 2713, 2127], attack: .052, dur: .398, vol: .34 * k, hold: .38 })
      .tone({ hz: [921 * r, 1632 * r, 1545 * r], dur: .19, attack: .056, vol: .13 * k, at: .067 })
    scatter(8, .012, .241, at => s.noise({ hz: any(217, 2918), q: 2.8, dur: .041, vol: any(.13, .45) * k, at }))
  },
} satisfies Record<string, Sfx>
