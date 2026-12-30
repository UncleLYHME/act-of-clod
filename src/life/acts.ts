import { carryBroom, sweep } from './broom.ts'
import { waveBack, type Reply } from './greeting.ts'
import type { Prop } from './body.ts'
import { still, type Limbs } from './crowd.ts'
import type { Gait } from './looks.ts'

type Move = (l: Limbs, t: number, g: Gait) => void
const { sin, cos, abs, max, PI } = Math
/** 0..1 in a sharp beat, `n` times a second. */
const beat = (t: number, n: number): number => max(0, sin(t * n * PI * 2)) ** 2
/** Goes over to 1 for a share of every `every` seconds. */
const now = (t: number, every: number, share: number): number => { const k = (t / every) % 1; return k < share ? Math.min(1, sin((k / share) * PI) * 2.2) : 0 }
const squat = (l: Limbs, a: number): void => { l.legL = l.legR = a; l.kneeL = l.kneeR = a * 2; l.up -= 0.42 * (1 - cos(a)) }
const seated: Move = (l, t) => { l.legL = 1.42; l.legR = 1.5; l.kneeL = 1.35 + sin(t * 1.7) * 0.05; l.kneeR = 1.45 }

/** Walking and running. `t` is not time but how far round the legs are, so that feet do not slide. */
function step(l: Limbs, t: number, a: number, swing: number, knee: number, bounce: number): void {
  const s = sin(t), c = cos(t)
  l.legL = a * s
  l.legR = -a * s
  l.kneeL = 0.12 + knee * max(0, c)
  l.kneeR = 0.12 + knee * max(0, -c)
  l.armL = -swing * s
  l.armR = swing * s
  l.elbowL = 0.25 + swing * 0.5 * max(0, -s)
  l.elbowR = 0.25 + swing * 0.5 * max(0, s)
  l.up = abs(c) * bounce - 0.42 * (1 - cos(a * s)) * 0.8
  l.spin = s * a * 0.16
}

/** Everything anybody can be seen doing. Each writes the whole pose; `Actor` smooths the way from one to the next. */
export const ACTS = {
  stand: (l, t) => { l.up = sin(t * 1.9) * 0.008; l.turn = sin(t * 0.43) * 0.5 * now(t, 7, 0.5); l.roll = sin(t * 0.7) * 0.02; l.elbowL = l.elbowR = 0.2 },
  walk: (l, t, g) => { step(l, t, g.stride, g.swing, g.stride * 1.3, g.bounce); l.roll = sin(t) * g.waddle; l.lean = g.lean; l.nod = -g.lean * 0.7 },
  run: (l, t, g) => { step(l, t, 0.95, 1.15, 1.7, 0.13); l.elbowL = l.elbowR = 1.5; l.lean = 0.24; l.nod = -0.2; l.roll = sin(t) * g.waddle * 0.8 },
  flee: (l, t, g) => { step(l, t, 1, 0, 1.6, 0.14); l.armL = 2.7 + sin(t * 1.3) * 0.4; l.armR = 2.7 + cos(t * 1.3) * 0.4; l.outL = l.outR = 0.45; l.elbowL = l.elbowR = 0.3; l.lean = -0.06; l.nod = 0.1; l.roll = sin(t) * (0.07 + g.waddle) },
  sneak: (l, t) => { step(l, t, 0.75, 0, 1.5, 0.05); l.up -= 0.05; l.lean = 0.42; l.nod = -0.4; l.armL = 1.3 + sin(t) * 0.25; l.armR = 1.3 - sin(t) * 0.25; l.elbowL = l.elbowR = 1.2; l.turn = sin(t * 0.4) * 0.7 },
  wave: (l, t) => { l.outR = 2.65 + sin(t * 9) * 0.34; l.elbowR = 0.15; l.up = beat(t, 1.6) * 0.05; l.roll = sin(t * 4.5) * 0.04; l.nod = -0.06; l.elbowL = 0.3 },
  hail: (l, t) => { l.outL = 2.5 + sin(t * 10) * 0.45; l.outR = 2.5 + cos(t * 10) * 0.45; l.up = beat(t, 2.4) * 0.12; l.nod = -0.15 },
  text: (l, t) => { l.armR = 0.75; l.elbowR = 1.35; l.armL = 0.6; l.elbowL = 1.4; l.outL = l.outR = -0.05; l.nod = 0.42; l.up = sin(t * 1.6) * 0.006; l.elbowL += sin(t * 14) * 0.05 * now(t, 3, 0.6) },
  call: (l, t) => { l.armR = 1.2; l.outR = 0.55; l.elbowR = 2.3; l.armL = 0.5 + sin(t * 3) * 0.5; l.elbowL = 1.1 + sin(t * 4.1) * 0.4; l.roll = -0.05; l.turn = sin(t * 0.8) * 0.3; l.nod = sin(t * 3.4) * 0.09 },
  film: (l, t) => { l.armR = 1.65; l.elbowR = 0.5; l.armL = 1.5; l.elbowL = 0.7; l.outL = l.outR = -0.12; l.lean = -0.08; l.up = sin(t * 2) * 0.01 },
  point: (l, t) => { l.armR = 1.95; l.elbowR = 0.05 + beat(t, 2) * 0.15; l.outL = 0.5; l.elbowL = 1.4; l.lean = -0.06; l.nod = -0.15 },
  gawp: (l, t) => { l.lean = -0.14; l.nod = -0.32; l.armL = 0.2; l.elbowL = l.elbowR = 0.35; l.outL = l.outR = 0.35; l.up = sin(t * 2) * 0.008 },
  chat: (l, t) => { l.armR = 0.5 + sin(t * 2.3) * 0.5 * now(t, 4, 0.55); l.elbowR = 1 + sin(t * 3.7) * 0.5; l.armL = 0.3 + sin(t * 1.9) * 0.4 * now(t + 2, 5, 0.5); l.elbowL = 0.8 + sin(t * 3.1) * 0.4; l.nod = sin(t * 3) * 0.12; l.roll = sin(t * 1.1) * 0.05 },
  argue: (l, t) => { const k = now(t, 2.6, 0.6); l.armR = 1.5 * k; l.elbowR = 0.5 + beat(t, 3) * 0.7; l.outL = 0.7; l.elbowL = 1.7; l.lean = 0.13 * k; l.nod = beat(t, 3) * 0.16; l.up = k * beat(t, 3) * 0.05 },
  box: (l, t) => { l.armL = 1.25 + beat(t, 1.5) * 0.35; l.elbowL = 1.5 - beat(t, 1.5) * 1.4; l.armR = 1.25 + beat(t + 0.33, 1.5) * 0.35; l.elbowR = 1.5 - beat(t + 0.33, 1.5) * 1.4; l.legL = 0.3; l.legR = -0.25; l.kneeL = 0.35; l.up = abs(sin(t * 8)) * 0.05 - 0.02; l.spin = sin(t * 9.4) * 0.25; l.lean = 0.12 },
  sit: (l, t, g) => { seated(l, t, g); l.armL = l.armR = 0.5; l.elbowL = l.elbowR = 0.9; l.lean = -0.1; l.nod = 0.05; l.turn = sin(t * 0.3) * 0.16 },
  /** Behind a wheel, or under their own arms. */
  drive: (l, t) => { const k = sin(t * 0.9) * 0.18; l.armL = 1.2 + k; l.armR = 1.2 - k; l.elbowL = l.elbowR = 0.4; l.outL = l.outR = -0.06; l.lean = -0.04; l.turn = sin(t * 0.37) * 0.25; l.roll = k * 0.2 },
  duck: (l, t) => { l.armL = l.armR = 2.5; l.elbowL = l.elbowR = 1.9; l.outL = l.outR = -0.1; l.lean = 0.22; l.nod = 0.45; l.roll = sin(t * 34) * 0.02 },
  slump: (l, t, g) => { seated(l, t, g); l.lean = -0.3; l.nod = 0.5 + sin(t * 1.5) * 0.06; l.armL = l.armR = 0.15; l.outL = 0.5; l.up = sin(t * 1.5) * 0.01 },
  /** On their feet. The grandstand and the sofa have a seated cheer. */
  hooray: (l, t) => {
    const k = now(t + .43, 3.9, .51), pump = k * beat(t, 2.1)
    l.armL = 0.4 + 1.99 * k + .34 * pump
    l.armR = 0.44 + 2.2 * k + .17 * pump
    l.outL = l.outR = .12 - .45 * k
    l.elbowL = l.elbowR = 1.09 - .55 * k - .36 * pump
    l.waist = .088 * Math.sin(t * 3)
    l.nod = -.16 * k + .08 * pump
  },
  cheer: (l, t, g) => { seated(l, t, g); const k = now(t, 6, 0.4); l.armL = l.armR = 0.5 + k * 2.2; l.elbowL = l.elbowR = 0.9 - k * 0.7; l.up = k * beat(t, 2.5) * 0.16; l.lean = -0.08 },
  read: (l, t) => { l.armL = l.armR = 0.85; l.elbowL = l.elbowR = 0.75; l.outL = l.outR = -0.04; l.nod = 0.2; l.turn = sin(t * 0.9) * 0.14 },
  sleep: (l, t) => { l.outL = 0.3; l.armR = 0.25; l.elbowR = 0.36; l.up = 0.006 * sin(t * 1.4); l.nod = 0.1 + sin(t * 1.4) * 0.03; l.legL = 0.12; l.kneeL = 0.25; l.roll = sin(t * 1.4) * 0.012 },
  wake: (l, t) => { l.armL = 0.74; l.armR = 1.24; l.elbowL = 0.5; l.elbowR = 0.78; l.nod = 0.63; l.turn = 0.38 * sin(3 * t); l.legL = 0.38; l.kneeL = 0.72 },
  type: (l, t) => { l.armL = l.armR = 0.72; l.elbowL = 0.85 + sin(t * 17) * 0.12; l.elbowR = 0.85 + sin(t * 21 + 1) * 0.12; l.outL = l.outR = 0.02; l.lean = 0.1; l.nod = 0.15 + now(t, 5, 0.3) * 0.12 },
  bang: (l, t) => { const a = beat(t, 1.1); l.armL = l.armR = 1.1 + a * 1.5; l.elbowL = l.elbowR = 0.7; l.lean = 0.18 - a * 0.25; l.nod = 0.1 },
  music: (l, t) => { l.armL = 0.8 + sin(t * 3) * 0.12; l.armR = 0.8 + sin(t * 3 + 2) * 0.12; l.elbowL = 0.7 + beat(t, 3) * 0.3; l.elbowR = 0.7 + beat(t + 0.17, 3) * 0.3; l.outL = 0.15 + sin(t * 1.3) * 0.2; l.outR = 0.15 - sin(t * 1.3) * 0.2; l.lean = 0.12 + sin(t * 3) * 0.09; l.nod = sin(t * 6) * 0.14; l.roll = sin(t * 1.5) * 0.07 },
  dance: (l, t) => { const b = t * 6.6; l.up = abs(sin(b)) * 0.09 - 0.04; l.roll = sin(b) * 0.14; l.armL = 2 + sin(b) * 0.8; l.armR = 2 - sin(b) * 0.8; l.outL = l.outR = 0.5; l.elbowL = l.elbowR = 0.7; l.legL = max(0, sin(b)) * 0.5; l.kneeL = max(0, sin(b)) * 0.9; l.legR = max(0, -sin(b)) * 0.5; l.kneeR = max(0, -sin(b)) * 0.9; l.spin = sin(b / 4) * 0.7 },
  disco: (l, t) => { const b = t * 6.6, k = sin(b / 2) > 0 ? 1 : 0; l.outR = 0.3 + k * 2.1; l.armR = 0.3; l.elbowR = 0.1; l.outL = 0.7; l.elbowL = 1.7; l.roll = k * 0.13 - 0.06; l.up = abs(sin(b)) * 0.04; l.legR = -0.15 * k; l.spin = 0.3 - k * 0.6; l.nod = -0.1 * k },
  twist: (l, t) => { const b = t * 6.6; l.spin = sin(b) * 0.75; squat(l, 0.4 + sin(b / 4) * 0.25); l.armL = 0.8 + sin(b) * 0.7; l.armR = 0.8 - sin(b) * 0.7; l.elbowL = l.elbowR = 1.3; l.outL = l.outR = 0.4 },
  jumps: (l, t) => { const k = 0.5 - 0.5 * cos(t * 9); l.outL = l.outR = 0.1 + k * 2.5; l.up = sin(k * PI) * 0.16; l.elbowL = l.elbowR = 0.05 },
  jog: (l, t) => { step(l, t * 11, 0.7, 0.9, 1.4, 0.1); l.elbowL = l.elbowR = 1.5; l.lean = 0.1 },
  lift: (l, t) => { const k = 0.5 - 0.5 * cos(t * 2.4); squat(l, 0.75 * (1 - k)); l.armL = l.armR = 1.1 + k * 1.95; l.elbowL = l.elbowR = 1.6 * (1 - k); l.roll = k * sin(t * 19) * 0.025; l.nod = -0.15 * k },
  stretch: (l, t) => { const k = sin(t * 1.3); l.outL = 1.5; l.outR = 1.5; l.roll = k * 0.5; l.elbowL = l.elbowR = 0; l.nod = -0.1 },
  sweep,
  cook: (l, t) => { l.armR = 0.85 + sin(t * 5) * 0.13; l.elbowR = 0.85 + cos(t * 5) * 0.16; l.outR = 0.1 + cos(t * 5) * 0.1; l.outL = 0.6; l.elbowL = 1.6; l.nod = 0.25; l.roll = sin(t * 1.2) * 0.03 },
  toss: (l, t) => { const a = now(t, 2.4, 0.35); l.armR = 0.9 + a * 0.8; l.elbowR = 0.7; l.nod = 0.15 - a * 0.5; l.elbowL = 1.6; l.outL = 0.6; l.up = a * 0.05 },
  paint: (l, t) => { l.armR = 1.35 + sin(t * 2.1) * 0.3; l.elbowR = 0.35 + sin(t * 5.3) * 0.18; l.outR = 0.1 + sin(t * 1.3) * 0.2; l.elbowL = 1.5; l.armL = 0.3; l.lean = -0.05; l.turn = sin(t * 0.5) * 0.2; l.roll = now(t, 8, 0.3) * 0.16 },
  peer: (l, t) => { l.lean = 0.4; l.armL = l.armR = 1.1; l.elbowL = l.elbowR = 1.2; l.nod = -0.25; l.turn = sin(t * 0.7) * 0.25; l.legR = -0.3 },
  lookout: (l, t) => { l.armR = 1.35; l.outR = 0.8; l.elbowR = 2.15; l.outL = 0.6; l.elbowL = 1.5; l.turn = sin(t * 0.6) * 0.6; l.lean = 0.05 },
  drink: (l, t) => { const k = now(t, 5, 0.4); l.armR = 0.6 + k * 0.85; l.elbowR = 1.3 + k * 0.7; l.nod = -0.28 * k; l.elbowL = 0.3; l.roll = sin(t * 0.8) * 0.04 },
  present: (l, t) => { l.armL = 1.5 + sin(t * 1.2) * 0.35; l.outL = 0.7; l.elbowL = 0.1; l.armR = 0.4; l.elbowR = 1.2 + sin(t * 3.3) * 0.35; l.nod = sin(t * 2.6) * 0.08; l.turn = sin(t * 0.7) * 0.35 },
  flex: (l, t) => { const k = 0.6 + 0.4 * sin(t * 2.2); l.outL = l.outR = 1.45; l.armL = l.armR = 0; l.elbowL = l.elbowR = 1.8 + k * 0.6; l.lean = -0.08; l.turn = sin(t * 1.1) * 0.6; l.up = k * 0.015 },
  scratch: (l, t) => { l.outR = 1.2; l.armR = 1.3; l.elbowR = 2.2 + sin(t * 16) * 0.14; l.nod = 0.2; l.roll = 0.05; l.elbowL = 0.4 },
  sulk: (l, t) => { l.armL = l.armR = 0.75; l.elbowL = l.elbowR = 1.7; l.outL = l.outR = -0.35; l.nod = 0.22; l.legR = 0.2; l.kneeR = beat(t, 1.8) * 0.12 },
  cower: (l, t) => { squat(l, 1.05); l.armL = l.armR = 2.3; l.elbowL = l.elbowR = 1.7; l.lean = 0.3; l.nod = 0.4; l.roll = sin(t * 34) * 0.018 },
  puff: (l, t) => { squat(l, 0.35); l.lean = 0.75; l.armL = l.armR = 0.85; l.elbowL = l.elbowR = 0.35; l.nod = -0.2; l.up += sin(t * 7) * 0.02 },
  fall: (l, t) => { l.armL = 1.6 + sin(t * 13) * 1.2; l.armR = 1.6 + cos(t * 11) * 1.2; l.legL = sin(t * 12) * 0.9; l.legR = -sin(t * 10.3) * 0.9; l.kneeL = 0.7 + sin(t * 9) * 0.5; l.kneeR = 0.7 + cos(t * 9) * 0.5; l.outL = l.outR = 0.7; l.nod = sin(t * 8) * 0.3 },
  dangle: (l, t) => {
    const kick = sin(t * 9.6), twist = cos(t * 6.4)
    l.legL = .48 + .38 * kick; l.legR = .48 - .38 * kick
    l.kneeL = 1.04 + .47 * cos(t * 9.6); l.kneeR = 1.04 - .47 * cos(t * 9.6)
    l.outL = 1.38 + .41 * twist; l.outR = 1.32 - .4 * twist
    l.armL = .36 + .34 * kick; l.armR = .36 - .34 * kick
    l.elbowL = .72 - .43 * kick; l.elbowR = .68 + .44 * kick
    l.nod = .36 + .09 * twist; l.turn = .35 * sin(t * 4.8)
    l.roll = .045 * twist; l.lean = -.12
  },
  flat: (l, t) => { l.outL = 1.3; l.outR = 1.1; l.legL = 0.3; l.legR = -0.15; l.kneeR = 0.5; l.armR = 0.4 + now(t, 3, 0.2) * 0.4; l.turn = 0.4 },
  throw: (l, t) => { const k = (t / 2.2) % 1, a = k < 0.55 ? k / 0.55 : max(0, 1 - (k - 0.55) * 9); l.armL = l.armR = 0.7 + a * 2.3; l.elbowL = l.elbowR = 0.6 * a + 0.2; l.lean = 0.3 - a * 0.5; l.up = 0.03 * a },
  rob: (l, t) => { step(l, t, 0.95, 0.9, 1.6, 0.13); l.armR = 2.5; l.elbowR = 1.5; l.outR = 0.25; l.elbowL = 1.5; l.lean = 0.2; l.turn = sin(t * 0.23) > 0.6 ? 1.1 : 0 },
  chase: (l, t) => { step(l, t, 1, 1.1, 1.7, 0.13); l.armR = 2.3 + sin(t * 1.7) * 0.5; l.elbowR = 0.3; l.elbowL = 1.4; l.lean = 0.28; l.nod = -0.2 },
  carry: (l, t, g) => {
    step(l, t, g.stride, 0, g.stride, 0.02)
    // Let the hips turn through the stride without twisting the handles.
    l.waist = -l.spin
    l.armL = l.armR = 1.35
    l.elbowL = l.elbowR = 0.25
    l.lean = -0.06
  },
  tighten: (l, t) => {
    const pulse = beat(t, 3.68)
    l.armR = 1.216 - .063 * pulse
    l.elbowR = .424 + .047 * pulse
    l.outR = 0
    l.armL = 1.015
    l.elbowL = .564
    l.outL = -.762
    l.lean = .06 + .012 * pulse
    l.turn = -.303
    l.nod = .443
    l.legR = .294
    l.kneeR = .258
    l.legL = -.134
    l.up = -.012
  },
  collect: l => {
    l.armR = 1.815
    l.elbowR = .46
    l.outR = 0
    l.lean = .045
    l.nod = .133
    l.turn = -.192
  },
  /** Hand over hand, and then lean on it. */
  haul: (l, t) => { const k = max(0, sin(t * 2.6)), s = sin(t * 5.2); l.armL = 1.75 - k * 0.7 + s * 0.35; l.armR = 1.75 - k * 0.7 - s * 0.35; l.elbowL = 0.3 + k * 0.7; l.elbowR = 0.3 + k * 0.7; l.lean = 0.08 - k * 0.42; l.legL = 0.45 + k * 0.15; l.legR = -0.3; l.kneeL = 0.35 + k * 0.4; l.kneeR = 0.15 + k * 0.2; l.nod = -0.25; l.up -= 0.05 + k * 0.05 },
  play: (l, t) => { l.legL = 0.3; l.legR = -0.25; l.kneeL = 0.3; l.armR = 0.9 + sin(t * 5) * 0.75; l.elbowR = 0.7; l.spin = sin(t * 5) * 0.3; l.roll = sin(t * 2.5) * 0.1; l.lean = 0.15; l.elbowL = 1.1; l.up = abs(sin(t * 5)) * 0.03 },
  bathe: (l, t, g) => { seated(l, t, g); l.kneeL = l.kneeR = 0.2; l.outL = l.outR = 1.2; l.lean = -0.35; l.nod = -0.1; l.armR = 0.4; l.elbowR = 0.4 + sin(t * 2) * 0.3 },
} as const satisfies Record<string, Move>
export type Act = keyof typeof ACTS
/** Acts whose clock is distance. */
export const ON_FOOT: ReadonlySet<Act> = new Set<Act>(['walk', 'run', 'flee', 'sneak', 'rob', 'chase', 'carry'])
const BUSY_HANDS: ReadonlySet<Act> = new Set<Act>(['stand', 'walk', 'run', 'gawp', 'chat'])

const WANT = still()
/** Move `l` towards what `act` looks like at `t`. `rate` is how quickly: 60 is at once. */
export function perform(l: Limbs, act: Act, t: number, g: Gait, prop: Prop, rate: number, dt: number, look = { turn: 0, nod: 0 }, inChair = false, brace = 0, reply?: Reply): void {
  const w = WANT
  // field by field: this runs for everybody in town, every frame, and a loop over names is five times as slow
  w.armL = w.armR = w.elbowL = w.elbowR = w.legL = w.legR = w.kneeL = w.kneeR = w.turn = w.nod = w.up = w.lean = w.roll = w.spin = w.waist = 0
  w.outL = w.outR = 0.12
  ACTS[act](WANT, t, g)
  const carrying = prop === 'sack' && (act === 'lookout' || act === 'scratch' || act === 'peer')
  if (BUSY_HANDS.has(act) || prop === 'umbrella' || prop === 'case' || prop === 'bags' || carrying || prop === 'balloon') hold(WANT, prop)
  if (prop === 'broom' && act !== 'sweep') carryBroom(w)
  if (prop === 'cornet') {
    const taste = act === 'stand' || act === 'chat' ? max(0, sin(t * 1.89)) ** 3 : 0
    w.armR = .407 + .04 * sin(t) + .334 * taste
    w.elbowR = 1.32 + .871 * taste
    w.outR = .073 - .738 * taste
    w.turn -= .637 * taste
    w.nod += .17 * taste
  }
  if (inChair) {
    // Reading and reacting use the same hands as when standing up.
    w.lean = Math.min(0.21, max(-0.25, w.lean))
    w.legL = 1.55 + w.lean
    w.legR = 1.59 + w.lean
    w.kneeL = 1.45 + sin(t * 1.7) * 0.06
    w.kneeR = 1.39
    if (act === 'cheer' || act === 'sit') w.nod = 0.278 - w.lean
    if (prop === 'foam') {
      const raise = act === 'cheer' ? now(t, 6, .4) : 0
      w.elbowR = 1.63 - 1.29 * raise
      w.outR = .17 - .386 * raise
      w.outL = .21 - .45 * raise
    }
    w.up = act === 'cheer' ? w.up * 0.34 : 0
  }
  WANT.turn += look.turn
  WANT.nod += look.nod
  if (brace) {
    // Duck between the hands. Leaning forward when somebody is already
    // at arm's length puts a tall person's head inside their visitor.
    const duck = act === 'cower'
    w.lean += ((duck ? -0.035 : -0.11) - w.lean) * brace
    w.nod += ((duck ? 0.14 : look.nod + 0.11) - w.nod) * brace
    if (duck || act === 'argue') {
      w.armL += (1.92 - w.armL) * brace
      w.armR += (1.92 - w.armR) * brace
      w.elbowL += (1.51 - w.elbowL) * brace
      w.elbowR += (1.51 - w.elbowR) * brace
      w.outL += (0.07 - w.outL) * brace
      w.outR += (0.07 - w.outR) * brace
    }
  }
  if (reply) waveBack(w, reply)
  const k = 1 - Math.exp(-rate * dt)
  l.armL += (w.armL - l.armL) * k; l.armR += (w.armR - l.armR) * k; l.elbowL += (w.elbowL - l.elbowL) * k; l.elbowR += (w.elbowR - l.elbowR) * k
  l.legL += (w.legL - l.legL) * k; l.legR += (w.legR - l.legR) * k; l.kneeL += (w.kneeL - l.kneeL) * k; l.kneeR += (w.kneeR - l.kneeR) * k
  l.outL += (w.outL - l.outL) * k; l.outR += (w.outR - l.outR) * k; l.turn += (w.turn - l.turn) * k; l.nod += (w.nod - l.nod) * k
  l.waist += (w.waist - l.waist) * k
  l.up += (w.up - l.up) * k; l.lean += (w.lean - l.lean) * k; l.roll += (w.roll - l.roll) * k; l.spin += (w.spin - l.spin) * k
}
/** The right hand is spoken for. */
function hold(l: Limbs, prop: Prop): void {
  if (prop === 'umbrella') { l.armR = 0.59; l.elbowR = 1.56; l.outR = 0.17 }
  else if (prop === 'wrench') { l.armR = .17 + l.armR * .21; l.elbowR = .64; l.outR = .25 }
  else if (prop === 'mug') { l.armR = 0.35 + l.armR * 0.1; l.elbowR = 1.35; l.outR = 0.1 }
  else if (prop === 'phone') { l.armR = 0.75; l.elbowR = 1.35; l.outR = -0.05; l.nod += 0.3 }
  else if (prop === 'case' || prop === 'bags' || prop === 'sack') { l.armR = Math.min(0.37, l.armR * 0.25); l.elbowR = 0.05; l.outR = 0.23 }
  else if (prop === 'balloon') { l.armR = 0.46; l.elbowR = 1.34; l.outR = 0.38 }
}
