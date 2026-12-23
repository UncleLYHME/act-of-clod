import * as THREE from 'three'
import { Batch, type Turn } from '../gfx/batch.ts'
import { LOOK, type Look } from '../gfx/surface.ts'

/** The parts that move separately. The numbers are used by the shader in `crowd.ts`. */
const BONES = { body: 0, head: 1, armL: 2, armR: 3, foreL: 4, foreR: 5, legL: 6, legR: 7, shinL: 8, shinR: 9 } as const
type Bone = keyof typeof BONES
/** Colours that differ from person to person. `shin` and `cuff` are skin on anybody in shorts or short sleeves. */
const TONES = { own: 0, coat: 1, legs: 2, skin: 3, hair: 4, shin: 5, cuff: 6 } as const
type Tone = keyof typeof TONES

/** Everything somebody can have on or about them. 0 is always nothing. */
export const HATS = ['none', 'bowler', 'bobble', 'hard', 'police', 'chef', 'cap', 'balaclava', 'nightcap', 'party', 'headphones', 'top', 'sun', 'glasses', 'crown'] as const
export const PROPS = ['none', 'phone', 'mug', 'case', 'sack', 'baton', 'paper', 'umbrella', 'broom', 'pan', 'balloon', 'bags', 'brush', 'spoon', 'mallet'] as const
export const GARMENTS = ['none', 'coat', 'dress', 'apron', 'hivis', 'tie', 'dungarees', 'scarf', 'tunic', 'bib', 'rucksack', 'gown'] as const
export const HAIRS = ['bald', 'short', 'long', 'bun', 'quiff', 'afro', 'fringe', 'pigtails', 'ring'] as const
export type Hat = (typeof HATS)[number]
export type Prop = (typeof PROPS)[number]
export type Garment = (typeof GARMENTS)[number]
export type Hair = (typeof HAIRS)[number]
type Slot = readonly ['hat', Hat] | readonly ['prop', Prop] | readonly ['garment', Garment] | readonly ['hair', Hair]
/** One number for "only if they are wearing this one": which rail it hangs on, and where. */
const tag = (s: Slot | null): number => {
  if (!s) return 0
  const [rail, at] = s[0] === 'hat' ? [0, HATS.indexOf(s[1])] : s[0] === 'prop' ? [1, PROPS.indexOf(s[1])] : s[0] === 'garment' ? [2, GARMENTS.indexOf(s[1])] : [3, HAIRS.indexOf(s[1])]
  return rail * 32 + at
}

const marble = new THREE.SphereGeometry(1, 7, 5), pebble = new THREE.SphereGeometry(1, 5, 3)
const ball = new THREE.SphereGeometry(1, 9, 6), bead = new THREE.IcosahedronGeometry(1, 0)
const RED = 0xcf3a2f, CREAM = 0xf0e2c0, INK = 0x1d1b2b, STEEL = 0xb9bcc0, WHITE = 0xf7f5ee, BROWN = 0x7a4a2c, HIVIS = 0xe8f03a

/** One person, wearing everything there is. The shader hides what each of them left at home. Feet at -0.85, facing +z.
 * `plain` is somebody seen from across the street: no clothes of their own yet, no nose, and a quarter of the corners. */
export function wardrobe(plain = false): THREE.BufferGeometry {
  const done: { geo: THREE.BufferGeometry; bone: number; tone: number; slot: number }[] = []
  const add = (bone: Bone, tone: Tone, slot: Slot | null, fill: (b: Batch) => void): void => {
    const b = new Batch()
    fill(b)
    done.push({ geo: b.bake(), bone: BONES[bone], tone: TONES[tone], slot: tag(slot) })
  }
  const round = (b: Batch, r: number, x: number, y: number, z: number, c = WHITE, look: Look = LOOK.matte, t: Turn = {}): Batch => {
    const s = t.s ?? 1, k = typeof s === 'number' ? [s, s, s] as const : s
    return b.put(!plain ? ball : r > 0.15 ? marble : pebble, c, look, x, y, z, { ...t, s: [r * k[0], r * k[1], r * k[2]] })
  }
  /** Between two joints, so nobody sees the ends. */
  const limb = (b: Batch, top: number, bottom: number, h: number, x: number, y: number, z: number, t?: Turn): Batch => (plain ? b.put(new THREE.CylinderGeometry(top, bottom, h, 5, 1, true), WHITE, LOOK.matte, x, y, z, t) : b.cyl(top, bottom, h, x, y, z, WHITE, LOOK.matte, 7, t))
  const dot = (b: Batch, r: number, x: number, y: number, z: number, c: number, look: Look = LOOK.gloss): Batch => b.put(bead, c, look, x, y, z, { s: r })
  const SEG = 10

  add('body', 'coat', null, (b) => b.spin([[0, -0.44], [0.2, -0.42], [0.255, -0.3], [0.25, 0.02], [0.215, 0.2], [0.11, 0.31], [0, 0.32]], 0, 0, 0, WHITE, LOOK.matte, plain ? 7 : 12, { s: [1, 1, 0.8] }))
  add('body', 'skin', null, (b) => limb(b, 0.075, 0.085, 0.1, 0, 0.34, 0))
  add('head', 'skin', null, (b) => {
    round(b, 0.23, 0, 0.56, 0, WHITE, LOOK.matte, { s: [0.95, 1.06, 0.95] })
    if (plain) return
    round(b, 0.05, 0, 0.53, 0.23)
    for (const e of [-1, 1]) dot(b, 0.05, e * 0.22, 0.55, 0, WHITE, LOOK.matte)
  })
  add('head', 'own', null, (b) => {
    if (plain) {
      for (const e of [-1, 1]) dot(b, 0.03, e * 0.081, 0.61, 0.21, INK)
      return
    }
    for (const e of [-1, 1]) {
      round(b, 0.05, e * 0.082, 0.61, 0.185, 0xf5f2ea, LOOK.gloss, { s: [1, 1.2, 0.6] })
      dot(b, 0.025, e * 0.08, 0.61, 0.213, INK)
    }
    b.box(0.1, 0.022, 0.02, 0, 0.44, 0.2, 0x7a3a3a, LOOK.matte, 0)
  })
  for (const [e, arm, fore, leg, shin] of [[1, 'armL', 'foreL', 'legL', 'shinL'], [-1, 'armR', 'foreR', 'legR', 'shinR']] as const) {
    add(arm, 'coat', null, (b) => { round(b, 0.085, e * 0.215, 0.19, 0); limb(b, 0.075, 0.066, 0.24, e * 0.245, 0.08, 0, { rz: e * 0.2 }) })
    add(fore, 'cuff', null, (b) => { round(b, 0.068, e * 0.27, -0.04, 0); limb(b, 0.066, 0.055, 0.21, e * 0.272, -0.15, 0) })
    add(fore, 'skin', null, (b) => { round(b, 0.068, e * 0.272, -0.29, 0); if (!plain) dot(b, 0.03, e * 0.235, -0.27, 0.045, WHITE, LOOK.matte) })
    add(leg, 'legs', null, (b) => { round(b, 0.1, e * 0.105, -0.39, 0); limb(b, 0.1, 0.082, 0.22, e * 0.108, -0.49, 0) })
    add(shin, 'shin', null, (b) => { round(b, 0.082, e * 0.11, -0.6, 0); limb(b, 0.08, 0.066, 0.17, e * 0.11, -0.68, 0) })
    add(shin, 'own', null, (b) => round(b, 0.1, e * 0.11, -0.79, 0.055, 0x3a2a26, LOOK.gloss, { s: [0.88, 0.6, 1.5] }))
  }
  if (plain) return merge(done)

  // hair
  const hair = (style: Hair, fill: (b: Batch) => void): void => add('head', 'hair', ['hair', style], fill)
  const cap = (b: Batch): Batch => round(b, 0.243, 0, 0.62, -0.045, WHITE, LOOK.matte, { s: [1, 0.96, 0.95] })
  hair('short', cap)
  hair('long', (b) => { cap(b); round(b, 0.21, 0, 0.42, -0.13, WHITE, LOOK.matte, { s: [1.12, 1.35, 0.62] }) })
  hair('bun', (b) => { cap(b); round(b, 0.115, 0, 0.89, -0.09) })
  hair('quiff', (b) => { cap(b); round(b, 0.11, 0, 0.83, 0.1, WHITE, LOOK.matte, { s: [1.5, 0.95, 1.2], rx: -0.5 }) })
  hair('afro', (b) => round(b, 0.34, 0, 0.7, -0.09))
  hair('fringe', (b) => { cap(b); b.box(0.36, 0.1, 0.1, 0, 0.74, 0.15, WHITE, LOOK.matte, 0, { rx: -0.2 }); for (const e of [-1, 1]) b.box(0.07, 0.3, 0.2, e * 0.215, 0.53, 0.02, WHITE, LOOK.matte, 0) })
  hair('pigtails', (b) => { cap(b); for (const e of [-1, 1]) round(b, 0.09, e * 0.3, 0.52, -0.05, WHITE, LOOK.matte, { s: [0.9, 1.6, 0.9], rz: e * 0.35 }) })
  hair('ring', (b) => { for (const e of [-1, 1]) round(b, 0.1, e * 0.18, 0.58, -0.05, WHITE, LOOK.matte, { s: [0.7, 1.1, 1.6] }); round(b, 0.12, 0, 0.55, -0.16, WHITE, LOOK.matte, { s: [1.5, 1, 0.7] }) })

  // hats
  const hat = (kind: Hat, fill: (b: Batch) => void, tone: Tone = 'own'): void => add('head', tone, ['hat', kind], fill)
  hat('bowler', (b) => b.spin([[0.33, 0], [0.32, 0.03], [0.22, 0.03], [0.21, 0.16], [0.12, 0.25], [0, 0.26]], 0, 0.72, 0, 0x33354a, LOOK.matte, SEG))
  hat('bobble', (b) => { b.spin([[0.262, -0.04], [0.262, 0.04], [0.21, 0.16], [0.08, 0.26], [0, 0.27]], 0, 0.68, -0.01, RED, LOOK.matte, SEG); dot(b, 0.08, 0, 0.98, -0.01, CREAM, LOOK.matte) })
  hat('hard', (b) => b.spin([[0.34, 0], [0.31, 0.03], [0.26, 0.03], [0.23, 0.14], [0.12, 0.23], [0, 0.24]], 0, 0.7, 0.02, 0xe8b23c, LOOK.gloss, SEG))
  hat('police', (b) => { b.spin([[0.3, 0], [0.29, 0.03], [0.245, 0.03], [0.24, 0.2], [0.17, 0.33], [0, 0.38]], 0, 0.69, 0, 0x1f2a4a, LOOK.matte, SEG); dot(b, 0.055, 0, 0.84, 0.23, STEEL).cyl(0.04, 0.04, 0.06, 0, 1.08, 0, STEEL, LOOK.metal, 6) })
  hat('chef', (b) => { b.cyl(0.22, 0.235, 0.2, 0, 0.8, 0, WHITE, LOOK.matte, SEG); round(b, 0.27, 0, 0.98, 0, WHITE, LOOK.matte, { s: [1, 0.55, 1] }) })
  hat('cap', (b) => { round(b, 0.255, 0, 0.66, -0.02, 0x3f7f9f, LOOK.matte, { s: [1, 0.86, 1] }); b.box(0.3, 0.03, 0.22, 0, 0.72, 0.29, 0x2f5f7f, LOOK.matte, 0) })
  hat('balaclava', (b) => { round(b, 0.252, 0, 0.57, -0.022, INK, LOOK.matte, { s: [1, 1.06, 0.98] }); b.box(0.33, 0.1, 0.08, 0, 0.61, 0.2, 0xe0a880, LOOK.matte, 0); for (const e of [-1, 1]) dot(b, 0.04, e * 0.08, 0.61, 0.245, WHITE).put(bead, INK, LOOK.gloss, e * 0.08, 0.61, 0.275, { s: 0.022 }) })
  hat('nightcap', (b) => { b.spin([[0.25, -0.03], [0.255, 0.04], [0.17, 0.2], [0.07, 0.34], [0, 0.36]], 0, 0.7, -0.02, 0x6f8fc9, LOOK.matte, SEG, { rz: 0.3 }); dot(b, 0.07, -0.16, 1.02, -0.02, WHITE, LOOK.matte) })
  hat('party', (b) => { b.cyl(0, 0.17, 0.36, 0, 0.94, 0, 0xe88fb0, LOOK.matte, 9); dot(b, 0.055, 0, 1.13, 0, 0xf2c23a, LOOK.matte) })
  hat('headphones', (b) => { b.ring(0.255, 0.025, 0, 0.6, 0, INK, LOOK.gloss, {}, 12); for (const e of [-1, 1]) b.cyl(0.085, 0.085, 0.07, e * 0.255, 0.56, 0, 0xe8503a, LOOK.gloss, 8, { rz: 1.57 }) })
  hat('top', (b) => b.spin([[0.34, 0], [0.33, 0.03], [0.2, 0.03], [0.215, 0.42], [0, 0.43]], 0, 0.73, 0, INK, LOOK.gloss, SEG))
  hat('sun', (b) => b.spin([[0.45, -0.02], [0.4, 0.03], [0.24, 0.05], [0.21, 0.16], [0, 0.21]], 0, 0.71, 0, 0xe8cf90, LOOK.matte, SEG))
  hat('glasses', (b) => { for (const e of [-1, 1]) b.box(0.13, 0.1, 0.03, e * 0.085, 0.61, 0.232, INK, LOOK.gloss, 0); b.box(0.42, 0.025, 0.03, 0, 0.645, 0.2, INK, LOOK.gloss, 0) })
  hat('crown', (b) => { b.cyl(0.24, 0.225, 0.1, 0, 0.8, 0, 0xf2b82a, LOOK.metal, SEG); for (let i = 0; i < 5; i++) b.cyl(0, 0.055, 0.13, Math.sin(i * 1.257) * 0.21, 0.9, Math.cos(i * 1.257) * 0.21, 0xf2b82a, LOOK.metal, 5) })

  // clothes that are more than a colour
  const wear = (kind: Garment, tone: Tone, fill: (b: Batch) => void): void => add('body', tone, ['garment', kind], fill)
  wear('coat', 'coat', (b) => b.spin([[0.36, -0.66], [0.3, -0.5], [0.268, -0.28], [0.26, 0.02], [0.225, 0.2], [0.13, 0.3]], 0, 0, 0, WHITE, LOOK.matte, 12, { s: [1, 1, 0.86] }))
  wear('coat', 'own', (b) => { for (let i = 0; i < 4; i++) dot(b, 0.022, 0.05, 0.15 - i * 0.14, 0.195 + i * 0.022, INK); b.cyl(0.13, 0.17, 0.07, 0, 0.29, 0, 0x4a4450, LOOK.matte, 9) })
  wear('dress', 'coat', (b) => b.spin([[0.41, -0.62], [0.34, -0.46], [0.235, -0.2], [0.24, 0]], 0, 0, 0, WHITE, LOOK.matte, 12, { s: [1, 1, 0.9] }))
  wear('dress', 'own', (b) => { b.cyl(0.25, 0.25, 0.05, 0, -0.17, 0, CREAM, LOOK.matte, 12, { s: [1, 1, 0.84] }); for (let i = 0; i < 5; i++) dot(b, 0.028, Math.sin(i * 1.257) * 0.12, 0.285, Math.cos(i * 1.257) * 0.11, 0xfaf0d8) })
  wear('apron', 'own', (b) => { b.box(0.34, 0.56, 0.03, 0, -0.24, 0.225, WHITE, LOOK.matte, 0); b.box(0.24, 0.26, 0.03, 0, 0.1, 0.2, WHITE, LOOK.matte, 0, { rx: -0.13 }); b.box(0.16, 0.09, 0.02, 0, -0.2, 0.245, RED, LOOK.matte, 0) })
  wear('hivis', 'own', (b) => { b.spin([[0.262, -0.34], [0.268, -0.28], [0.263, 0.02], [0.23, 0.2], [0.13, 0.305]], 0, 0, 0, HIVIS, LOOK.paint, 12, { s: [1, 1, 0.83] }); b.cyl(0.27, 0.27, 0.06, 0, -0.17, 0, 0xe8eef2, LOOK.gloss, 12, { s: [1, 1, 0.84] }) })
  wear('tie', 'own', (b) => { b.box(0.075, 0.34, 0.02, 0, 0.06, 0.205, RED, LOOK.matte, 0, { rx: -0.08 }).box(0.09, 0.06, 0.03, 0, 0.25, 0.165, RED, LOOK.matte, 0); for (const e of [-1, 1]) b.box(0.11, 0.05, 0.03, e * 0.06, 0.29, 0.13, WHITE, LOOK.matte, 0, { rz: e * 0.5 }) })
  wear('dungarees', 'legs', (b) => { b.spin([[0.215, -0.44], [0.265, -0.3], [0.262, -0.08]], 0, 0, 0, WHITE, LOOK.matte, 12, { s: [1, 1, 0.83] }); b.box(0.28, 0.26, 0.03, 0, 0.02, 0.205, WHITE, LOOK.matte, 0); for (const e of [-1, 1]) b.box(0.05, 0.3, 0.025, e * 0.11, 0.2, 0.15, WHITE, LOOK.matte, 0, { rx: -0.5 }) })
  wear('scarf', 'own', (b) => { b.ring(0.13, 0.055, 0, 0.31, 0, 0xd9743a, LOOK.matte, { rx: 1.57 }, 10); b.box(0.1, 0.34, 0.04, 0.08, 0.13, 0.2, 0xd9743a, LOOK.matte, 0, { rx: -0.1 }) })
  wear('tunic', 'own', (b) => { b.cyl(0.263, 0.268, 0.065, 0, -0.24, 0, INK, LOOK.gloss, 12, { s: [1, 1, 0.83] }).box(0.08, 0.08, 0.03, 0, -0.24, 0.225, STEEL, LOOK.metal, 0); for (let i = 0; i < 4; i++) dot(b, 0.024, 0, 0.18 - i * 0.11, 0.175 + i * 0.016, STEEL); dot(b, 0.045, 0.11, 0.12, 0.175, 0xf2c23a) })
  wear('bib', 'own', (b) => { for (const e of [-1, 1]) b.box(0.28, 0.24, 0.02, 0, 0, e * 0.212, WHITE, LOOK.matte, 0).box(0.05, 0.14, 0.02, -0.04, 0, e * 0.222, RED, LOOK.matte, 0).box(0.05, 0.14, 0.02, 0.05, 0, e * 0.222, RED, LOOK.matte, 0) })
  wear('rucksack', 'own', (b) => { b.box(0.32, 0.42, 0.2, 0, 0, -0.29, 0x5f7f4f, LOOK.matte, 0.05).box(0.24, 0.16, 0.08, 0, -0.08, -0.42, 0x4a653d, LOOK.matte, 0.02); for (const e of [-1, 1]) b.box(0.05, 0.36, 0.03, e * 0.12, 0.08, 0.19, 0x4a653d, LOOK.matte, 0, { rx: -0.15 }) })
  wear('gown', 'coat', (b) => b.spin([[0.34, -0.74], [0.3, -0.5], [0.265, -0.28], [0.255, 0.02], [0.22, 0.2]], 0, 0, 0, WHITE, LOOK.matte, 12, { s: [1, 1, 0.88] }))
  wear('gown', 'own', (b) => b.cyl(0.275, 0.28, 0.05, 0, -0.2, 0, CREAM, LOOK.matte, 12, { s: [1, 1, 0.88] }).box(0.05, 0.22, 0.03, 0.08, -0.32, 0.25, CREAM, LOOK.matte, 0))

  // whatever is in their right hand, or needs both
  const hold = (kind: Prop, fill: (b: Batch) => void, bone: Bone = 'foreR'): void => add(bone, 'own', ['prop', kind], fill)
  const X = -0.272, Y = -0.33
  hold('phone', (b) => b.box(0.1, 0.03, 0.17, X, Y - 0.02, 0.05, INK, LOOK.gloss, 0).box(0.08, 0.01, 0.14, X, Y - 0.003, 0.05, 0x9fd8ff, LOOK.lamp, 0))
  hold('mug', (b) => b.cyl(0.055, 0.05, 0.12, X, Y, 0.09, RED, LOOK.gloss, 8, { rx: -1.4 }))
  hold('case', (b) => b.box(0.11, 0.26, 0.4, X, Y - 0.2, 0, BROWN, LOOK.wood, 0.03).box(0.03, 0.05, 0.13, X, Y - 0.05, 0, INK, LOOK.matte, 0))
  hold('sack', (b) => { round(b, 0.24, X, Y - 0.2, -0.05, 0xd9c090, LOOK.matte, { s: [0.95, 1.1, 0.95] }); b.cyl(0.1, 0.05, 0.1, X, Y + 0.05, -0.05, 0xc9a870, LOOK.matte, 7).box(0.02, 0.2, 0.1, X - 0.23, Y - 0.2, -0.05, 0x3f6f3a, LOOK.matte, 0) })
  hold('baton', (b) => b.cyl(0.03, 0.035, 0.5, X, Y - 0.05, 0.18, INK, LOOK.gloss, 7, { rx: 1.57 }))
  hold('paper', (b) => { for (const e of [-1, 1]) b.box(0.28, 0.4, 0.012, e * 0.135, 0.14, 0.44, 0xf2ecdc, LOOK.matte, 0, { ry: e * 0.22 }).box(0.2, 0.05, 0.014, e * 0.135, 0.27, 0.447, INK, LOOK.matte, 0, { ry: e * 0.22 }) }, 'body')
  hold('umbrella', (b) => b.cyl(0.02, 0.02, 1.5, -0.27, 0.62, 0.3, INK, LOOK.metal, 5).spin([[0.78, 0], [0.66, 0.12], [0.36, 0.26], [0, 0.32]], -0.2, 1.22, 0.22, 0x3f5f9f, LOOK.matte, 8), 'body')
  hold('broom', (b) => b.cyl(0.02, 0.02, 1.25, X, Y - 0.05, 0.12, 0xb87a44, LOOK.wood, 5, { rx: -0.2 }).box(0.34, 0.12, 0.09, X, Y - 0.66, 0.24, 0xe0b850, LOOK.matte, 0))
  hold('pan', (b) => b.cyl(0.17, 0.14, 0.05, X, Y - 0.03, 0.36, INK, LOOK.metal, 10).box(0.04, 0.03, 0.26, X, Y - 0.03, 0.1, INK, LOOK.metal, 0).cyl(0.09, 0.09, 0.02, X, Y + 0.005, 0.36, 0xf5e8b0, LOOK.matte, 8))
  hold('balloon', (b) => { b.cyl(0.006, 0.006, 1.2, X, Y + 0.6, 0, WHITE, LOOK.matte, 4); round(b, 0.24, X, Y + 1.4, 0, 0xe8505f, LOOK.gloss, { s: [1, 1.2, 1] }) })
  hold('bags', (b) => { for (const [e, c] of [[-0.08, 0xe88fb0], [0.1, 0x5fb0c0]] as const) b.box(0.11, 0.28, 0.24, X, Y - 0.2, e, c, LOOK.matte, 0) })
  hold('brush', (b) => b.cyl(0.015, 0.015, 0.3, X, Y, 0.14, 0xb87a44, LOOK.wood, 5, { rx: 1.57 }).box(0.04, 0.04, 0.08, X, Y, 0.31, 0x5f9ac0, LOOK.matte, 0))
  hold('spoon', (b) => { b.cyl(0.018, 0.018, 0.42, X, Y - 0.12, 0.08, 0xc98f5a, LOOK.wood, 5, { rx: -0.3 }); dot(b, 0.05, X, Y - 0.32, 0.14, 0xc98f5a, LOOK.wood) })
  hold('mallet', (b) => b.cyl(0.025, 0.025, 0.5, X, Y, 0.2, 0xb87a44, LOOK.wood, 6, { rx: 1.57 }).cyl(0.11, 0.11, 0.26, X, Y, 0.47, RED, LOOK.gloss, 9))

  return merge(done)
}

function merge(list: readonly { geo: THREE.BufferGeometry; bone: number; tone: number; slot: number }[]): THREE.BufferGeometry {
  const verts = list.reduce((n, d) => n + d.geo.getAttribute('position').count, 0), index: number[] = [], out = new THREE.BufferGeometry()
  const bones = new Float32Array(verts * 3)
  for (const [name, size, kind] of [['position', 3, Float32Array], ['normal', 4, Int8Array], ['color', 4, Uint16Array], ['aLook', 4, Uint16Array]] as const) {
    const all = new kind(verts * size)
    let at = 0
    for (const { geo } of list) {
      const a = geo.getAttribute(name).array
      all.set(a, at)
      at += a.length
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, size, name === 'normal' || name === 'color'))
  }
  let v = 0
  for (const { geo, bone, tone, slot } of list) {
    const n = geo.getAttribute('position').count
    for (const i of geo.index?.array ?? []) index.push(i + v)
    for (let i = 0; i < n; i++) bones.set([bone, tone, slot], (v + i) * 3)
    v += n
    geo.dispose()
  }
  out.setAttribute('aBone', new THREE.BufferAttribute(bones, 3))
  out.setIndex(index)
  return out
}
