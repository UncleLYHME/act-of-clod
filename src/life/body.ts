import * as THREE from 'three'
import { Batch, type Turn } from '../gfx/batch.ts'
import { LOOK, type Look } from '../gfx/surface.ts'
import { broom } from './broom.ts'
import { balloon, canopy, cone, luggage, umbrella } from './accessories.ts'
import { curls, haircut } from './haircut.ts'
import { fastenings, overcoat, sash, skirt, tie } from './tailoring.ts'

/** The parts that move separately. The numbers are used by the shader in `crowd.ts`. */
const BONES = { body: 0, head: 1, armL: 2, armR: 3, foreL: 4, foreR: 5, legL: 6, legR: 7, shinL: 8, shinR: 9, lids: 10, pupils: 11, mouth: 12, brows: 13, shoeL: 14, shoeR: 15 } as const
type Bone = keyof typeof BONES
/** Colours that differ from person to person. `shin` and `cuff` are skin on anybody in shorts or short sleeves. */
const TONES = { own: 0, coat: 1, legs: 2, skin: 3, hair: 4, shin: 5, cuff: 6, fabric: 7 } as const
type Tone = keyof typeof TONES

/** Everything somebody can have on or about them. 0 is always nothing. */
export const HATS = ['none', 'bowler', 'bobble', 'hard', 'police', 'chef', 'cap', 'balaclava', 'nightcap', 'party', 'headphones', 'top', 'sun', 'glasses', 'crown'] as const
export const PROPS = ['none', 'phone', 'mug', 'case', 'sack', 'baton', 'paper', 'umbrella', 'broom', 'pan', 'balloon', 'bags', 'brush', 'spoon', 'mallet', 'foam', 'cue', 'wrench', 'cornet'] as const
export const GARMENTS = ['none', 'coat', 'dress', 'apron', 'hivis', 'tie', 'dungarees', 'scarf', 'tunic', 'bib', 'rucksack', 'gown', 'lap'] as const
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
const RED = 0xcf3a2f, CREAM = 0xf0e2c0, INK = 0x1d1b2b, STEEL = 0xb9bcc0, WHITE = 0xf7f5ee, HIVIS = 0xe8f03a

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

  add('body', 'coat', null, (b) => b.spin([[0, -.44], [.2, -.42], [.255, -.3], [.255, -.14], [.25, .02],
    [.215, .2], [.11, .31], [0, .32]], 0, 0, 0, WHITE, LOOK.matte, plain ? 7 : 12, { s: [1, 1, .8] }))
  add('body', 'skin', null, (b) => limb(b, 0.075, 0.085, 0.1, 0, 0.34, 0))
  add('head', 'skin', null, (b) => {
    if (plain) {
      round(b, 0.23, 0, 0.56, 0, WHITE, LOOK.matte, { s: [0.95, 1.06, 0.95] })
      return
    }
    b.put(new THREE.SphereGeometry(1, 16, 10), WHITE, LOOK.matte, 0, 0.56, 0, { s: [0.2185, 0.244, 0.2185] })
    round(b, 0.048, 0, 0.528, 0.228, WHITE, LOOK.matte, { s: [1, 0.86, 1] })
    for (const e of [-1, 1]) b.put(marble, WHITE, LOOK.matte, e * 0.219, 0.55, 0, { s: [0.037, 0.055, 0.04] })
  })
  if (!plain) {
    // The shader lays these strokes onto the face after posing them.
    add('mouth', 'own', null, (b) => b.put(ball, 0x582334, LOOK.matte, 0, 0.446, 0, { s: [0.062, 0.009, 0.008] }))
    add('brows', 'own', null, (b) => {
      for (const e of [-1, 1]) b.put(marble, 0x432622, LOOK.matte, e * 0.082, 0.679, 0, { s: [0.055, 0.009, 0.009] })
    })
    add('lids', 'own', null, (b) => {
      for (const e of [-1, 1]) round(b, 0.05, e * 0.082, 0.61, 0.185, 0xf5f2ea, LOOK.gloss, { s: [1, 1.2, 0.6] })
    })
  }
  add('pupils', 'own', null, (b) => {
    for (const e of [-1, 1]) {
      if (plain) dot(b, 0.03, e * 0.08, 0.61, 0.213, INK)
      else {
        b.put(marble, INK, LOOK.gloss, e * 0.08, 0.61, 0.211, { s: [0.024, 0.029, 0.011] })
        dot(b, 0.0065, e * 0.08 - 0.006, 0.622, 0.222, WHITE, LOOK.lamp)
      }
    }
  })
  for (const [e, arm, fore, leg, shin] of [[1, 'armL', 'foreL', 'legL', 'shinL'], [-1, 'armR', 'foreR', 'legR', 'shinR']] as const) {
    add(arm, 'coat', null, (b) => { round(b, 0.085, e * 0.215, 0.19, 0); limb(b, 0.075, 0.066, 0.24, e * 0.245, 0.08, 0, { rz: e * 0.2 }) })
    add(fore, 'cuff', null, (b) => { round(b, 0.068, e * 0.27, -0.04, 0); limb(b, 0.066, 0.055, 0.21, e * 0.272, -0.15, 0) })
    add(fore, 'skin', null, (b) => { round(b, 0.068, e * 0.272, -0.29, 0); if (!plain) dot(b, 0.03, e * 0.235, -0.27, 0.045, WHITE, LOOK.matte) })
    add(leg, 'legs', null, (b) => { round(b, 0.1, e * 0.105, -0.39, 0); limb(b, 0.1, 0.082, 0.22, e * 0.108, -0.49, 0) })
    add(shin, 'shin', null, (b) => { round(b, 0.082, e * 0.11, -0.6, 0); limb(b, 0.08, 0.066, 0.17, e * 0.11, -0.68, 0) })
    add(e === 1 ? 'shoeL' : 'shoeR', 'own', null, (b) => round(b, 0.1, e * 0.11, -0.79, 0.055, 0x3a2a26, LOOK.gloss, { s: [0.88, 0.6, 1.5] }))
  }
  if (plain) return merge(done)

  const hair = (style: Hair, fill: (b: Batch) => void): void => add('head', 'hair', ['hair', style], fill)
  const cropped = haircut('short')
  const cap = (b: Batch): Batch => b.put(cropped, WHITE, LOOK.matte)
  hair('short', cap)
  hair('long', (b) => { cap(b); round(b, 0.21, 0, 0.42, -0.145, WHITE, LOOK.matte, { s: [1.13, 1.35, 0.62] }) })
  hair('bun', (b) => { cap(b); round(b, 0.123, 0, 0.851, -0.132) })
  hair('quiff', (b) => { cap(b); round(b, 0.11, -0.036, 0.813, 0.088, WHITE, LOOK.matte, { s: [1.65, 0.92, 1.22], rx: -0.42, rz: 0.22 }) })
  hair('afro', (b) => b.put(curls(), WHITE, LOOK.matte))
  hair('fringe', (b) => {
    b.put(haircut('fringe'), WHITE, LOOK.matte)
    for (const e of [-1, 1]) round(b, 0.089, e * 0.217, 0.516, -0.038, WHITE, LOOK.matte, { s: [0.65, 2.06, 1.54], rz: e * 0.12 })
  })
  hair('pigtails', (b) => { cap(b); for (const e of [-1, 1]) round(b, 0.097, e * 0.273, 0.525, -0.053, WHITE, LOOK.matte, { s: [0.93, 1.6, 0.9], rz: e * 0.35 }) })
  hair('ring', (b) => b.put(haircut('ring'), WHITE, LOOK.matte))

  const hat = (kind: Hat, fill: (b: Batch) => void, tone: Tone = 'own'): void => add('head', tone, ['hat', kind], fill)
  hat('bowler', (b) => b.spin([[0.33, 0], [0.32, 0.03], [0.22, 0.03], [0.21, 0.16], [0.12, 0.25], [0, 0.26]], 0, 0.72, 0, 0x33354a, LOOK.matte, SEG))
  hat('bobble', (b) => { b.spin([[0.233, -0.04], [0.262, -0.04], [0.262, 0.04], [0.21, 0.16], [0.08, 0.26], [0, 0.27]], 0, 0.737, -0.01, RED, LOOK.matte, SEG); dot(b, 0.08, 0, 1.024, -0.01, CREAM, LOOK.matte) })
  hat('hard', (b) => b.spin([[0.34, 0], [0.31, 0.03], [0.26, 0.03], [0.23, 0.14], [0.12, 0.23], [0, 0.24]], 0, 0.7, 0.02, 0xe8b23c, LOOK.gloss, SEG))
  hat('police', (b) => { b.spin([[0.3, 0], [0.29, 0.03], [0.245, 0.03], [0.24, 0.2], [0.17, 0.33], [0, 0.38]], 0, 0.69, 0, 0x1f2a4a, LOOK.matte, SEG); dot(b, 0.055, 0, 0.84, 0.23, STEEL).cyl(0.04, 0.04, 0.06, 0, 1.08, 0, STEEL, LOOK.metal, 6) })
  hat('chef', (b) => { b.cyl(0.22, 0.235, 0.2, 0, 0.8, 0, WHITE, LOOK.matte, SEG); round(b, 0.27, 0, 0.98, 0, WHITE, LOOK.matte, { s: [1, 0.55, 1] }) })
  hat('cap', (b) => {
    b.spin([[0.233, -0.02], [0.25, -0.01], [0.244, 0.061], [0.224, 0.132], [0.167, 0.18], [0.092, 0.202], [0, 0.211]], 0, 0.698, -0.018, 0x3f7f9f, LOOK.matte, 14)
    const bill = new THREE.SphereGeometry(1, 14, 6), p = bill.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setY(i, 0.012 * p.getY(i) - 0.04 * p.getX(i) ** 2 - 0.022 * p.getZ(i))
    bill.computeVertexNormals()
    b.put(bill, 0x2f5f7f, LOOK.matte, 0, 0.72, 0.252, { s: [0.184, 1, 0.134] })
    b.put(pebble, 0x2f5f7f, LOOK.matte, 0, 0.909, -0.018, { s: [0.023, 0.012, 0.023] })
  })
  hat('balaclava', (b) => {
    b.spin([[0, 0.683], [0.239, 0.682], [0.21, 0.752], [0.119, 0.813], [0, 0.847]], 0, 0, 0, INK, LOOK.matte, 16)
    b.spin([[0.09, 0.305], [0.184, 0.376], [0.246, 0.463], [0.26, 0.52], [0, 0.509]], 0, 0, 0, INK, LOOK.matte, 16)
    b.put(new THREE.CylinderGeometry(0.239, 0.26, 0.162, 12, 1, true, Math.PI / 4, 1.5 * Math.PI), INK, LOOK.matte, 0, 0.601, 0)
  })
  hat('nightcap', (b) => { b.spin([[0, -0.012], [0.261, -0.03], [0.255, 0.04], [0.17, 0.2], [0.07, 0.34], [0, 0.36]], 0, 0.743, -0.02, 0x6f8fc9, LOOK.matte, SEG, { rz: 0.12 }); dot(b, 0.07, -0.076, 1.08, -0.02, WHITE, LOOK.matte) })
  hat('party', (b) => { b.cyl(0, 0.17, 0.36, 0, 0.94, 0, 0xe88fb0, LOOK.matte, 9); dot(b, 0.055, 0, 1.13, 0, 0xf2c23a, LOOK.matte) })
  hat('headphones', (b) => { b.ring(0.255, 0.025, 0, 0.6, 0, INK, LOOK.gloss, {}, 12); for (const e of [-1, 1]) b.cyl(0.085, 0.085, 0.07, e * 0.255, 0.56, 0, 0xe8503a, LOOK.gloss, 8, { rz: 1.57 }) })
  hat('top', (b) => b.spin([[0.34, 0], [0.33, 0.03], [0.2, 0.03], [0.215, 0.42], [0, 0.43]], 0, 0.73, 0, INK, LOOK.gloss, SEG))
  hat('sun', (b) => b.spin([[0.45, -0.02], [0.4, 0.03], [0.24, 0.05], [0.21, 0.16], [0, 0.21]], 0, 0.71, 0, 0xe8cf90, LOOK.matte, SEG))
  hat('glasses', (b) => {
    for (const e of [-1, 1]) {
      b.box(0.138, 0.129, 0.025, e * 0.091, 0.609, 0.237, INK, LOOK.gloss, 0.012)
      b.box(0.016, 0.021, 0.238, e * 0.196, 0.619, 0.107, INK, LOOK.matte, 0, { ry: -e * 0.3, rx: -0.23 })
    }
    b.box(0.34, 0.025, 0.045, 0, 0.65, 0.221, INK, LOOK.gloss, 0)
  })
  hat('crown', (b) => { b.cyl(0.24, 0.225, 0.1, 0, 0.8, 0, 0xf2b82a, LOOK.metal, SEG); for (let i = 0; i < 5; i++) b.cyl(0, 0.055, 0.13, Math.sin(i * 1.257) * 0.21, 0.9, Math.cos(i * 1.257) * 0.21, 0xf2b82a, LOOK.metal, 5) })

  // clothes that are more than a colour
  const wear = (kind: Garment, tone: Tone, fill: (b: Batch) => void): void => add('body', tone, ['garment', kind], fill)
  wear('coat', 'coat', overcoat)
  wear('coat', 'own', fastenings)
  wear('dress', 'coat', skirt)
  wear('dress', 'own', (b) => { sash(b); for (let i = 0; i < 5; i++) dot(b, 0.028, Math.sin(i * 1.257) * 0.12, 0.285, Math.cos(i * 1.257) * 0.11, 0xfaf0d8) })
  wear('apron', 'own', (b) => {
    const panel = (edge: [number, number][], span: number, ink: number): void => {
      const cloth = new THREE.LatheGeometry(edge.map(([r, y]) => new THREE.Vector2(r, y)), 8, -span, 2 * span)
      b.put(cloth, ink, LOOK.matte, 0, 0, 0, { s: [1, 1, 0.86] })
    }
    panel([[0.285, -0.284], [0.283, -0.18], [0.277, 0.025]], 1.04, WHITE)
    panel([[0.281, 0.02], [0.24, 0.207]], 0.59, WHITE)
    panel([[0.279, 0.071], [0.266, 0.131]], 0.323, RED)
  })
  wear('hivis', 'own', (b) => { b.spin([[0.262, -0.34], [0.268, -0.28], [0.263, 0.02], [0.23, 0.2], [0.13, 0.305]], 0, 0, 0, HIVIS, LOOK.paint, 12, { s: [1, 1, 0.83] }); b.cyl(0.27, 0.27, 0.06, 0, -0.17, 0, 0xe8eef2, LOOK.gloss, 12, { s: [1, 1, 0.84] }) })
  wear('tie', 'own', tie)
  wear('dungarees', 'legs', (b) => { b.spin([[0.215, -0.44], [0.265, -0.3], [0.262, -0.08]], 0, 0, 0, WHITE, LOOK.matte, 12, { s: [1, 1, 0.83] }); b.box(0.28, 0.26, 0.03, 0, 0.02, 0.205, WHITE, LOOK.matte, 0); for (const e of [-1, 1]) b.box(0.05, 0.3, 0.025, e * 0.11, 0.2, 0.15, WHITE, LOOK.matte, 0, { rx: -0.5 }) })
  wear('scarf', 'own', (b) => { b.ring(0.13, 0.055, 0, 0.31, 0, 0xd9743a, LOOK.matte, { rx: 1.57 }, 10); b.box(0.1, 0.34, 0.04, 0.08, 0.13, 0.2, 0xd9743a, LOOK.matte, 0, { rx: -0.1 }) })
  wear('tunic', 'own', (b) => { b.cyl(0.263, 0.268, 0.065, 0, -0.24, 0, INK, LOOK.gloss, 12, { s: [1, 1, 0.83] }).box(0.08, 0.08, 0.03, 0, -0.24, 0.225, STEEL, LOOK.metal, 0); for (let i = 0; i < 4; i++) dot(b, 0.024, 0, 0.18 - i * 0.11, 0.175 + i * 0.016, STEEL); dot(b, 0.045, 0.11, 0.12, 0.175, 0xf2c23a) })
  wear('bib', 'own', (b) => { for (const e of [-1, 1]) b.box(0.28, 0.24, 0.02, 0, 0, e * 0.212, WHITE, LOOK.matte, 0).box(0.05, 0.14, 0.02, -0.04, 0, e * 0.222, RED, LOOK.matte, 0).box(0.05, 0.14, 0.02, 0.05, 0, e * 0.222, RED, LOOK.matte, 0) })
  wear('rucksack', 'own', (b) => { b.box(0.32, 0.42, 0.2, 0, 0, -0.29, 0x5f7f4f, LOOK.matte, 0.05).box(0.24, 0.16, 0.08, 0, -0.08, -0.42, 0x4a653d, LOOK.matte, 0.02); for (const e of [-1, 1]) b.box(0.05, 0.36, 0.03, e * 0.12, 0.08, 0.19, 0x4a653d, LOOK.matte, 0, { rx: -0.15 }) })
  // A folded coat or dress needs extra cloth over both knees and less
  // behind them. Each ring gives the height, width and back/front edges.
  wear('lap', 'coat', (b) => {
    const rings = [[-0.508, 0.326, -0.151, 0.5], [-0.413, 0.327, -0.18, 0.499],
      [-0.295, 0.309, -0.232, 0.454], [-0.221, 0.27, -0.221, 0.256], [-0.164, 0.264, -0.218, 0.218]] as const
    const g = new THREE.LatheGeometry(rings.map(([, r], i) => new THREE.Vector2(r, i)), 16)
    const pos = g.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const [y, r, back, front] = rings[i % rings.length]!
      pos.setY(i, y)
      pos.setZ(i, (front + back) / 2 + (front - back) * pos.getZ(i) / (2 * r))
    }
    g.computeVertexNormals()
    b.put(g, WHITE, LOOK.matte)
  })
  wear('lap', 'own', (b) => b.cyl(0.28, 0.28, 0.055, 0, -0.173, 0, CREAM, LOOK.matte, 12, { s: [1, 1, 0.87] }))
  wear('gown', 'coat', (b) => b.spin([[0.34, -0.74], [0.3, -0.5], [0.265, -0.28], [0.255, 0.02], [0.22, 0.2]], 0, 0, 0, WHITE, LOOK.matte, 12, { s: [1, 1, 0.88] }))
  wear('gown', 'own', (b) => b.cyl(0.275, 0.28, 0.05, 0, -0.2, 0, CREAM, LOOK.matte, 12, { s: [1, 1, 0.88] }).box(0.05, 0.22, 0.03, 0.08, -0.32, 0.25, CREAM, LOOK.matte, 0))

  // whatever is in their right hand, or needs both
  const hold = (kind: Prop, fill: (b: Batch) => void, bone: Bone = 'foreR'): void => add(bone, 'own', ['prop', kind], fill)
  const X = -0.272, Y = -0.33
  hold('phone', (b) => b.box(0.1, 0.03, 0.17, X, Y - 0.02, 0.05, INK, LOOK.gloss, 0).box(0.08, 0.01, 0.14, X, Y - 0.003, 0.05, 0x9fd8ff, LOOK.lamp, 0))
  hold('mug', (b) => b.cyl(0.055, 0.05, 0.12, X, Y, 0.09, RED, LOOK.gloss, 8, { rx: -1.4 }))
  hold('cornet', cone)
  hold('case', (b) => luggage(b, false))
  hold('sack', (b) => { round(b, 0.24, X, Y - 0.2, -0.05, 0xd9c090, LOOK.matte, { s: [0.95, 1.1, 0.95] }); b.cyl(0.1, 0.05, 0.1, X, Y + 0.05, -0.05, 0xc9a870, LOOK.matte, 7).box(0.02, 0.2, 0.1, X - 0.23, Y - 0.2, -0.05, 0x3f6f3a, LOOK.matte, 0) })
  // The socket points along the forearm when held at a wheel nut.
  hold('wrench', b => {
    b.box(.064, .074, .211, X, -.285, .012, INK, LOOK.rubber, .01)
    b.cyl(.062, .065, .195, X, -.297, .09, RED, LOOK.paint, 10)
    b.cyl(.048, .043, .07, X, -.409, .09, INK, LOOK.rubber, 9)
    b.cyl(.023, .026, .062, X, -.47, .09, STEEL, LOOK.metal, 7)
    b.box(.098, .125, .059, X, -.276, -.103, RED, LOOK.gloss, .013)
  })
  hold('baton', (b) => b.cyl(0.03, 0.035, 0.5, X, Y - 0.05, 0.18, INK, LOOK.gloss, 7, { rx: 1.57 }))
  hold('paper', (b) => {
    for (const e of [-1, 1]) b.at(e * 0.135, 0.14, 0.44, e * 0.22, () => {
      b.box(0.28, 0.4, 0.012, 0, 0, 0, 0xf2ecdc, LOOK.matte, 0)
      for (const face of [-1, 1]) {
        const print = (w: number, h: number, x: number, y: number, c: number): void => {
          b.box(w, h, 0.002, x, y, 0.007 * face, c, LOOK.matte, 0)
        }
        print(0.231, 0.048, 0, 0.149, e * face > 0 ? INK : RED)
        print(0.11, 0.097, -0.061, 0.056, e > 0 ? 0xa48970 : 0x69878d)
        for (let row = 0; row < 8; row++) {
          const end = row === 7
          print(end ? 0.066 : 0.1, 0.011, end ? 0.049 : 0.066, 0.094 - row * 0.035, 0x575663)
          if (row > 2) print(0.106, 0.011, -0.06, 0.094 - row * 0.035, 0x575663)
        }
      }
    })
  }, 'body')
  hold('umbrella', umbrella)
  add('foreR', 'fabric', ['prop', 'umbrella'], canopy)
  hold('broom', broom)
  hold('cue', b => b.cyl(.013, .022, 1.349, X, Y, .112, 0xc38c53, LOOK.wood, 7, { rx: Math.PI / 2 })
    .cyl(.021, .023, .311, X, Y, -.417, INK, LOOK.matte, 7, { rx: Math.PI / 2 }))
  hold('pan', (b) => b.cyl(0.17, 0.14, 0.05, X, Y - 0.03, 0.36, INK, LOOK.metal, 10).box(0.04, 0.03, 0.26, X, Y - 0.03, 0.1, INK, LOOK.metal, 0).cyl(0.09, 0.09, 0.02, X, Y + 0.005, 0.36, 0xf5e8b0, LOOK.matte, 8))
  hold('balloon', balloon)
  hold('bags', (b) => luggage(b, true))
  hold('brush', (b) => b.cyl(0.015, 0.015, 0.3, X, Y, 0.14, 0xb87a44, LOOK.wood, 5, { rx: 1.57 }).box(0.04, 0.04, 0.08, X, Y, 0.31, 0x5f9ac0, LOOK.matte, 0))
  hold('spoon', (b) => { b.cyl(0.018, 0.018, 0.42, X, Y - 0.12, 0.08, 0xc98f5a, LOOK.wood, 5, { rx: -0.3 }); dot(b, 0.05, X, Y - 0.32, 0.14, 0xc98f5a, LOOK.wood) })
  hold('foam', (b) => {
    // One silhouette from cuff to fingertip. The palm points away
    // from the forearm, so the number reads upright when raised.
    const rim = [[-.092,.102],[.09,.102],[.12,-.078],[.092,-.398],[.07,-.426],[.026,-.421],
      [.014,-.39],[.02,-.185],[-.013,-.193],[-.046,-.178],[-.062,-.15],[-.092,-.144],[-.105,-.11],
      [-.132,-.094],[-.137,-.045]]
    const face = new THREE.Shape(rim.map(([x, y]) => new THREE.Vector2(x, y)))
    const mitt = new THREE.ExtrudeGeometry(face, { depth: .114, bevelSize: .012, bevelThickness: .012, bevelSegments: 1 })
    b.put(mitt, 0xe92f19, LOOK.matte, X, Y, -.057)
    for (const e of [-1, 1]) {
      const z = e * .071
      b.box(.177, .016, .006, X, Y + .075, z, CREAM, LOOK.matte, 0)
      b.box(.034, .147, .006, X, Y - .052, z, WHITE, LOOK.matte, 0)
      b.box(.049, .028, .006, X + e * .019, Y - .107, z, WHITE, LOOK.matte, 0, { rz: e * .73 })
      b.box(.098, .024, .006, X, Y + .013, z, WHITE, LOOK.matte, 0)
      b.box(.016, .177, .006, X + .054, Y - .299, z, CREAM, LOOK.matte, 0)
    }
  })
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
