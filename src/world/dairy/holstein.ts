import * as THREE from 'three'
import { prototype, type Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { COAL, IVORY, ROSE, coat, contours, flank } from './coat.ts'

const HOOF = 0x47373b, MUZZLE = 0x663e48, BRASS = 0xfaba49
const SIDES = [-1, 1] as const
export const SHOULDER = .174, WITHERS = .507
const LENGTH = .693
const feet = SIDES.flatMap(side => [false, true].map(rear => {
  const x = side * .243, z = (rear ? -.572 : .545) + .045 * side
  return { x, z, rear, toe: z + (rear ? -.047 : .002) }
}))
export const stance = { patches: [
  ...feet.map(({ x, toe }) => ({ at: [x, -.925, toe] as const, rest: .055, diameter: .52 })),
  ...[-.39, .4].map(z => ({ at: [0, 0, z] as const, rest: .98, diameter: 1.96, strength: .57 })),
] }

function legs(b: Batch): void {
  const hind = contours([
    [.071, .058, .06, .066], [.147, .078, .074, .075], [.24,.084,.062,.06],
    [.39, .103, .062, .078], [.487,.115,.077,.093], [.586,.079,.087,.111],
    [.721,.009,.112,.157], [.933,.019,.154,.23], [1.177,.024,.145,.18], [1.29,.014,.079,.128],
  ], 13)
  const front = contours([
    [.07,.013,.063,.063], [.164,.027,.074,.077], [.26,.027,.061,.065],
    [.416,.014,.067,.069], [.478,.008,.074,.086], [.548,.019,.084,.086],
    [.711,.054,.095,.115], [.841,.035,.13,.15], [1.079,.02,.124,.153], [1.214,.01,.083,.097],
  ], 13)
  for (const { rear, x, z, toe } of feet) {
    b.put(rear ? hind : front, IVORY, LOOK.matte, x, -.98, z, { rx: -Math.PI / 2 })
    for (const t of SIDES) {
      b.spin([[.001,0],[.039,.002],[.048,.023],[.042,.077],[.026,.127],[0,.135]],
        x + t * .041, -.98, toe, HOOF, LOOK.matte, 10, { s: [1,1,2.2], ry: t * .11 })
    }
  }
  for (const side of SIDES) {
    b.ball(.17, side * .071, -.35, -.421, 0xe3978d, LOOK.matte, { s: [.78,.92,1.29] })
    for (const z of [-.48, -.347]) {
      b.spin([[0,-.093],[.02,-.087],[.029,-.067],[.032,.01]], .105 * side, -.468, z, 0xe3978d, LOOK.matte, 8)
    }
  }
}

function face(b: Batch): void {
  coat(b, contours([
    [-.236,.017,.057,.062], [-.199,.014,.157,.156], [-.124,.022,.224,.218],
    [-.043,.027,.254,.233], [.034,.042,.249,.223], [.091,.035,.239,.218],
    [.142,.029,.219,.199], [.202,.012,.191,.173], [.278,-.014,.156,.143],
    [.345,-.048,.141,.128], [.41,-.081,.146,.107], [.472,-.099,.117,.079],
  ], 28), (x, y, z) => Math.abs(x + .013 * Math.sin(14 * z + y * 11)) - (.072 + .18 * y) + Math.max(0, -.033 - z))
  for (const e of SIDES) {
    b.put(contours([
      [0,0,.06,.057], [.076,.049,.047,.044], [.13,.072,.031,.031], [.199,.084,.004,.005],
    ], 10), 0xf7daa3, LOOK.matte, .122 * e, .19, -.025, { ry: Math.PI * .5 * e })
    // A heavy lid above a dark, glossy eye.
    b.ball(.068, .171 * e, .124, .152, 0x433849, LOOK.matte, { s: [.78,.55,1.16], ry: -.51 * e, rz: .21 * e })
    b.ball(.036, e * .189, .004, .186, COAL, LOOK.matte, { s: [1,1.17,.98] })
  }
  for (let j = -1; j < 2; j++) {
    b.ball(.059, .054 * j, .247, -.002 - .01 * j, IVORY, LOOK.matte, { s: [1,.731,1.45], rx: -.19, rz: -.56 })
  }
  b.ball(.173, 0, -.081, .456, ROSE, LOOK.matte, { s: [1.12,.635,.751] })
  for (const e of SIDES) {
    b.ball(.043, .101 * e, -.053, .555, MUZZLE, LOOK.matte, { s: [.91,.63,.6], ry: .38 * e, rz: .388 * e })
    b.ball(.012, .036 * e, -.084, .584, 0xb36567, LOOK.matte, {s:[.739,.74,.165]})
    b.ball(.008, .058 * e, -.072, .579, 0xb36567, LOOK.matte, {s:[.718,.734,.16]})
  }
  b.ball(.14, 0, -.157, .425, MUZZLE, LOOK.matte, { s: [1,.275,.981] })
}

function ear(side: number): THREE.Mesh {
  const ear = prototype('heiferEar' + side, b => {
    const t = { ry: side * Math.PI / 2 }
    b.put(contours([
      [0,0,.027,.051], [.087,.022,.067,.091], [.154,.043,.074,.094],
      [.226,.065,.054,.067], [.303,.079,.005,.009],
    ], 12), COAL, LOOK.matte, 0, 0, 0, t)
    b.ball(.084, .144 * side, .032, .049, 0xb56e6e, LOOK.matte, { s: [1.28,.715,.356], rz: .27 * side })
    if (side === -1) {
      b.box(.087,.099,.02,-.184,-.05,.073,0xffb71c,LOOK.paint,.018)
      b.cyl(.013,.013,.032,-.184,-.018,.073,BRASS,LOOK.metal,9,{ rx: Math.PI / 2 })
      for (let i = -1; i <= 1; i++) b.box(.011,.03,.006,-.184 + i * .021,-.064,.085,COAL,LOOK.matte,0)
    }
  })
  ear.position.set(.183 * side, .13, -.036)
  return ear
}

/** The casting hangs under the collar, with an open rim for the clapper. */
function bell(): THREE.Mesh {
  return prototype('stockBell', b => {
    b.ring(.045,.013,0,-.026,0,0xa97230,LOOK.metal,{},12)
    b.spin([[.089,-.21],[.103,-.21],[.107,-.196],[.099,-.181],[.069,-.097],[.05,-.064],[.034,-.056],[0,-.056]],
      0,0,0,BRASS,LOOK.metal,13, {s:[1,1,.838]})
    b.cyl(.093,.093,.011,0,-.159,0,0x9b5428,LOOK.metal,13, {s:[1,1,.838]})
    b.spin([[0,-.09],[.049,-.1],[.077,-.172],[.089,-.21]],
      0,0,0,0x75432a,LOOK.matte,13, {s:[1,1,.838]})
  })
}

export function holstein(pattern: number) {
  const root = new THREE.Group()
  root.userData.stir = 0
  root.add(prototype('dairy' + pattern, b => { flank(b, pattern); legs(b) }))
  const neck = prototype('stockNeck', b => {
    b.put(contours([
      [-.175,-.05,.24,.274], [-.02,-.034,.314,.379], [.11,-.028,.316,.37],
      [.265,-.015,.267,.319], [.377,-.01,.232,.262], [.48,-.003,.194,.229],
      [.579,.008,.178,.207], [.681,0,.165,.157],
    ]), COAL, LOOK.matte)
    b.cyl(.241,.212,.085,0,-.005,.41,0xb53323,LOOK.paint,20,{rx:-Math.PI/2,s:[1,1,1.154]})
    for (const e of SIDES) {
      b.cyl(.018,.018,.023,.223 * e,-.018,.407,BRASS,LOOK.metal,8,{rz:Math.PI/2})
    }
  })
  neck.position.set(0, SHOULDER, WITHERS)
  root.add(neck)
  const head = prototype('stockFace', face)
  head.position.z = LENGTH
  const collar = bell()
  collar.position.set(.019, -.25, .406)
  const clapper = prototype('stockClapper', b => {
    b.cyl(.011,.011,.141,0,-.066,0,0x8c5724,LOOK.metal,7)
    b.ball(.039,0,-.137,0,0xb67b41,LOOK.metal)
  })
  clapper.position.y = -.093
  collar.add(clapper)
  neck.add(head, collar)
  const eyes = prototype('stockEyes', b => {
    for (const side of SIDES) {
      b.ball(.06,.192 * side,0,.166,IVORY,LOOK.gloss,{ s:[1,1.04,1] })
      b.ball(.048,.212 * side,0,.186,0x37212a,LOOK.gloss)
      b.ball(.036,.221 * side,.004,.197,0x1e1b27,LOOK.gloss)
      b.ball(.013,.231 * side,.023,.223,0xfffff2,LOOK.glow)
    }
  })
  eyes.position.y = .071
  const jaw = prototype('stockJaw', b => {
    b.ball(.149,0,-.167,.308,COAL,LOOK.matte,{ s:[.92,.409,1.39] })
    b.ball(.131,0,-.187,.437,0xd98582,LOOK.matte,{s:[1.04,.334,.876]})
  })
  const mouthful = prototype('mouthful', b => {
    for (const side of SIDES) for (let i = 0; i < 3; i++) {
      const tip = side * (.212 + .039 * i)
      b.pipe([[0,0,0],[tip * .746, .013 * i, .029 * i],[tip, -.043 * (i + 1), .012 * i]],
        .009, i ? 0x8caf41 : 0xc0bf56, LOOK.matte, 5)
    }
  })
  mouthful.position.set(0,-.137,.513)
  jaw.add(mouthful)
  const ears = SIDES.map(ear)
  head.add(...ears, eyes, jaw)
  const tail = prototype('swatter', b => {
    b.pipe([[0,-.012,.073],[0,-.09,-.092],[.013,-.436,-.117],[0,-.881,-.042]],.028,IVORY,LOOK.matte,10)
    b.spin([[.002,-1.084],[.054,-1.018],[.06,-.952],[.032,-.843],[0,-.819]],0,0,-.049,COAL,LOOK.matte,10)
  })
  tail.position.set(0,.469,-.785)
  root.add(tail)
  return { root, neck, head, eyes, ears, tail, collar, clapper, jaw, mouthful }
}
