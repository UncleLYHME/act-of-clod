import { any, scatter, type Sfx } from './synth.ts'

export const COACHWORK = {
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
