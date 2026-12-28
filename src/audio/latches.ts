import { any, type Sfx } from './synth.ts'

/** The small catch sounds at the hand. The weight of the panel is heard
 * separately, only once the door actually meets the frame. */
export const LATCHES = {
  // A rim joint running over the drive tyre, then a squeak at its bearing.
  roller: (s, k) => {
    const r = any(.89, 1.17)
    s.noise({ hz: [175, 344 * r, 146], q: .92, attack: .125, hold: .54, dur: .926, vol: .59 * k })
      .tone({ hz: [70, 79, 74], wave: 'triangle', dur: .86, attack: .133, hold: .49, vol: .154 * k })
      .noise({ hz: [661, 278], dur: .162, vol: .61 * k, at: .132 })
      .tone({ hz: [174 * r, 91], dur: .244, vol: .35 * k, at: .125 })
      .noise({ hz: [930, 677], dur: .093, q: 1.4, vol: .46 * k, at: .196 })
      .tone({ hz: [548 * r, 637 * r, 613 * r], wave: 'triangle', dur: .303, at: .183, attack: .067, hold: .29, vol: .081 * k })
  },
  latch: (s, k) => {
    const r = any(.94, 1.06)
    s.noise({ hz: [3300, 1250], q: 2.1, dur: .053, vol: .59 * k })
      .tone({ hz: [940 * r, 505 * r], dur: .042, vol: .29 * k, wave: 'triangle' })
      .noise({ hz: [1830, 630], q: 1, dur: .07, vol: .77 * k, at: .052 })
      .tone({ hz: [370 * r, 165 * r], dur: .095, vol: .35 * k, at: .055 })
  },
  hinge: (s, k) => {
    const r = any(.78, 1.13)
    s.noise({ hz: [680, 1260, 470], q: 2.7, dur: .36, vol: .28 * k, hold: .46, attack: .072 })
      .tone({ hz: [342 * r, 486 * r, 448 * r, 562 * r], dur: .25, vol: .064 * k, attack: .06, wave: 'triangle', at: .035 })
  },
  shut: (s, k) => {
    const r = any(.94, 1.06)
    s.noise({ hz: [740, 290], dur: .11, vol: .86 * k, q: .78 })
      .tone({ hz: [175 * r, 83 * r, 65], dur: .21, vol: .72 * k })
      .noise({ hz: 2120, q: 1.5, dur: .046, vol: .63 * k, at: .031 })
      .pluck({ hz: 262 * r, dur: .095, vol: .32 * k, at: .045 })
  },
  carShut: (s, k) => {
    const r = any(.96, 1.04)
    s.noise({ hz: [1650, 370], dur: .081, vol: .96 * k, q: .8 })
      .tone({ hz: [155 * r, 65 * r, 46], dur: .31, vol: .98 * k, at: .014 })
      .noise({ hz: [430, 160], q: .63, dur: .22, vol: .86 * k, at: .016 })
      .noise({ hz: [2980, 1840], q: 1.5, dur: .062, vol: .63 * k, at: .049 })
      .tone({ hz: [643, 511], dur: .082, vol: .18 * k, at: .058, wave: 'triangle' })
  },
} satisfies Record<string, Sfx>
