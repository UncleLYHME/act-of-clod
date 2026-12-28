import { any, scatter, type Sfx } from './synth.ts'

export const TREAD = {
  pavement: 0, indoor: 1, stairs: 2, wet: 3, snow: 4, pool: 5, metal: 6,
  skates: 7, springs: 8, slippers: 9, flippers: 10,
  grass: 11, gravel: 12, boards: 13,
} as const

export function treadOf(surface: number, shoes?: string): number {
  if (surface !== TREAD.pavement) return surface
  switch (shoes) {
    case 'skates': case 'springs': case 'slippers': case 'flippers': return TREAD[shoes]
    default: return surface
  }
}

/** One footfall per heel strike. A wet road still has the hard attack
 * of the shoe underneath the spray. The pool swallows it entirely. */
export const tread: Sfx = (s, k, surface) => {
  if (surface === TREAD.grass) {
    // A soft landing, then stalks sliding past one another as the foot rolls.
    const r = any(.86, 1.13)
    s.noise({ hz: [462 * r, 132], q: .7, dur: .1, vol: .96 * k, attack: .008 })
      .tone({ hz: [138 * r, 54], dur: .093, vol: .39 * k, attack: .008 })
      .noise({ hz: [1270, 2780 * r, 950], q: .91, dur: .176, vol: .287 * k, attack: .025, hold: .18 })
    scatter(5, .007, .116, at => s.noise({ hz: [any(1800, 3750), 740], q: 1.7, dur: .043, at, vol: .209 * k }))
    return
  }
  if (surface === TREAD.gravel) {
    // Grit beds in under the heel, a few loose stones roll out at the toe.
    const r = any(.87, 1.14)
    s.noise({ hz: [810 * r, 360], q: 1.02, dur: .098, vol: .98 * k })
      .noise({ hz: [1600, 2860 * r, 1360], q: .73, dur: .144, vol: .48 * k, attack: .011, hold: .21 })
    scatter(9, .002, .088, at => {
      const f = any(1270, 5140)
      s.noise({ hz: [f, f * .62], q: 2.4, dur: any(.011, .03), at, vol: .76 * k })
    })
    return
  }
  if (surface === TREAD.boards) {
    const r = any(.89, 1.11)
    s.noise({ hz: [1160 * r, 490], q: 1.1, dur: .058, vol: .81 * k })
      .tone({ hz: [166 * r, 127 * r], dur: .146, vol: .47 * k, wave: 'triangle' })
      .pluck({ hz: 337 * r, dur: .14, at: .003, vol: .174 * k })
      .noise({ hz: [1550, 740], dur: .048, q: 2.2, at: .052, vol: .36 * k })
    return
  }
  if (surface === TREAD.pool || surface === TREAD.wet) {
    const deep = surface === TREAD.pool, r = any(.86, 1.14)
    s.noise({ hz: [940, 3600 * r, 1500], q: .72, dur: deep ? .245 : .13, vol: (deep ? .83 : .39) * k, attack: .014, hold: .18 })
    scatter(deep ? 4 : 2, .02, deep ? .18 : .08, at => {
      const hz = any(490, 1400)
      s.tone({ hz: [hz, hz * 1.74], at, dur: .046, hold: .21, vol: (deep ? .17 : .068) * k })
    })
    if (deep) {
      s.noise({ hz: [380, 820 * r, 480], q: .54, dur: .23, vol: 1.14 * k, hold: .23 })
        .tone({ hz: [185 * r, 88], dur: .087, vol: .5 * k })
      return
    }
  }
  if (surface === TREAD.snow) {
    const r = any(.86, 1.14)
    s.noise({ hz: [810 * r, 230], q: .8, dur: .134, vol: 1.22 * k, attack: .009, hold: .12 })
      .noise({ hz: [1910, 2600 * r, 980], q: 1.33, dur: .184, vol: .56 * k, attack: .035, hold: .15 })
    scatter(5, .009, .079, at => s.noise({ hz: any(2900, 5500), q: 3.7, dur: .026, vol: .54 * k, at }))
    return
  }
  if (surface === TREAD.skates) {
    // Two trucks touch down, then the wheels chatter on the grit.
    const r = any(.9, 1.15)
    for (const at of [0, .023]) {
      s.noise({ hz: [1900 * r, 530], q: 1.12, dur: .046, vol: .65 * k, at })
        .tone({ hz: [375 * r, 173], dur: .041, wave: 'triangle', vol: .4 * k, at })
    }
    s.noise({ hz: [442 * r, 805 * r, 468], q: 1.72, dur: .39, attack: .03, hold: .27, vol: .42 * k })
    scatter(6, .044, .264, at => s.noise({ hz: any(1120, 2210), q: 2.2, dur: .033, vol: .21 * k, at }))
    return
  }
  if (surface === TREAD.springs) {
    const r = any(.88, 1.12)
    s.tone({ hz: [175, 64], dur: .098, vol: .58 * k })
      .noise({ hz: [1320, 395], q: .8, dur: .072, vol: .86 * k })
      .pluck({ hz: [269 * r, 171 * r, 332 * r, 242 * r], at: .015, dur: .228, vol: .48 * k, hold: .14 })
      .pluck({ hz: [1493 * r, 1004 * r], at: .019, dur: .1, vol: .09 * k })
    return
  }
  if (surface === TREAD.slippers) {
    s.noise({ hz: [570, 283], q: .63, dur: .112, vol: .83 * k, attack: .009 })
      .noise({ hz: [3800, 2200, 1170], q: .72, dur: .132, vol: .32 * k, at: .027, attack: .036 })
      .tone({ hz: [135, 77], dur: .071, vol: .35 * k })
    return
  }
  if (surface === TREAD.flippers) {
    const at = any(.033, .056)
    s.noise({ hz: [650, 330], q: .86, dur: .077, vol: .86 * k })
      .noise({ hz: [3000, 1370], q: .72, dur: .041, vol: .98 * k, at })
      .tone({ hz: [412, 117], wave: 'triangle', dur: .083, vol: .47 * k, at })
      .noise({ hz: 1410, q: 1.21, dur: .036, vol: .33 * k, at: at + .035 })
    return
  }
  if (surface === TREAD.metal) {
    // A rubber sole damps the ringing plate. Its bracket knocks once underneath.
    const r = any(.94, 1.05)
    s.noise({ hz: [2200, 560], q: 1, dur: .055, vol: .76 * k })
      .tone({ hz: [225 * r, 125], dur: .084, vol: .65 * k })
      .pluck({ hz: 638 * r, dur: .11, vol: .22 * k })
      .noise({ hz: [880, 370], q: 2.8, dur: .067, vol: .62 * k, at: .039 })
    return
  }
  // A hollow tread sounds through the stairwell. The runner absorbs the heel.
  if (surface === TREAD.stairs) {
    const r = any(0.91, 1.1)
    s.noise({ hz: [1040, 400], q: 1.4, dur: 0.07, vol: 0.88 * k })
     .tone({ hz: [165 * r, 122 * r], dur: 0.145, vol: 0.62 * k, wave: 'triangle' })
     .noise({ hz: [690, 370], q: 2.8, dur: 0.075, at: 0.042, vol: 0.39 * k })
    return
  }
  if (surface === TREAD.indoor) {
    s.noise({ hz: [680, 175], q: 0.7, dur: 0.084, vol: 0.76 * k })
     .tone({ hz: [120, 62], dur: 0.075, vol: 0.49 * k })
     .noise({ hz: [2500, 1250], q: 0.7, at: 0.035, dur: 0.08, vol: 0.21 * k })
    return
  }
  // Heel first. The toe lands sooner under a hard landing.
  s.noise({ hz: [1450, 510], q: 1.4, dur: 0.075, vol: 0.65 * k, at: 0.07 - 0.036 * k, hold: 0.12 })
  const r = any(0.85, 1.2)
  s.noise({ hz: [620 * r, 210], q: 0.9, dur: 0.06, vol: 1.1 * k }).tone({ hz: [150 * r, 70], dur: 0.05, vol: 0.55 * k }).noise({ hz: 2700 * r, q: 2, dur: 0.012, vol: 0.4 * k })
}
