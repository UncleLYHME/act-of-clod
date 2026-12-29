import { BufferGeometry, CircleGeometry, Float32BufferAttribute, PlaneGeometry } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import { letter } from '../plates.ts'
import { PLANS } from '../plans.ts'
import { BASIN_Z } from '../basin.ts'
import { CREAM, GOLD, INK, RED } from './item.ts'

const PAPER: Look = [0.89, 0, 0.39, 0]
const IVORY = 0xffefc9, OAK = 0x643a28
const RECT = new PlaneGeometry(), DISC = new CircleGeometry(1, 16)
const TRI = new BufferGeometry()
TRI.setAttribute('position', new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0, 0.5, 0], 3))
TRI.computeVertexNormals()

/** Each cut of paper sits just in front of the last. The picture can come
 * right up to the camera without a separate map for every room. */
function print(b: Batch, w: number, h: number, wood: number, paper: number) {
  b.box(w + 0.12, h + 0.12, 0.058, 0, 0, 0, wood, LOOK.wood, 0)
  const cut = (shape: BufferGeometry) =>
    (ink: number, layer: number, x: number, y: number, width: number, height: number, rz = 0): void => {
      b.put(shape, ink, PAPER, x, y, 0.032 + layer * 0.003, { s: [width, height, 1], rz })
    }
  const rect = cut(RECT)
  rect(IVORY, 0, 0, 0, w + 0.044, h + 0.044)
  rect(paper, 1, 0, 0, w, h)
  const text = (word: string, ink: number, size: number, x: number, y: number): void => {
    Array.from(word).forEach((ch, i) => {
      if (ch !== ' ') b.put(letter(ch), ink, PAPER, x + (i - (word.length - 1) / 2) * size * 0.9, y, 0.069, { s: size / 12 })
    })
  }
  return { rect, oval: cut(DISC), triangle: cut(TRI), text }
}

export function landscape(b: Batch, _c: number, _d: number, seed: number): void {
  const dusk = seed % 2, snow = seed % 3 === 1
  const { rect, oval, triangle } = print(b, 1, 0.62, OAK, dusk ? 0xec8464 : 0x7fc7da)
  oval(dusk ? IVORY : GOLD, 2, 0.25, 0.122, 0.134, 0.134)
  rect(IVORY, 3, -0.278, 0.231, 0.283, 0.015)
  rect(IVORY, 3, -0.126, 0.199, 0.209, 0.013)
  triangle(dusk ? 0x80566b : 0x5287a6, 4, -0.124, 0.013, 0.738, 0.324)
  triangle(IVORY, 5, -0.124, 0.139, 0.164, 0.072)
  triangle(dusk ? 0x49395a : 0x316577, 6, 0.132, -0.016, 0.728, 0.284)
  triangle(IVORY, 7, 0.132, 0.097, 0.149, 0.058)
  rect(dusk ? 0x3e506a : 0x458d98, 8, 0, -0.187, 1, 0.246)
  for (let i = 0; i < 4; i++) rect(IVORY, 9, 0.264 - i * 0.018, -0.098 - i * 0.046, 0.21 - i * 0.035, 0.01)
  oval(snow ? CREAM : 0x205547, 10, -0.2, -0.249, 0.296, 0.058)
  for (let i = 0; i < 3; i++) triangle(0x183b46, 11 + i, -0.419 + 0.066 * i, -0.04 - i * 0.036, 0.134 - 0.018 * i, 0.42 - i * 0.064)
  rect(IVORY, 11, -0.134, -0.153, 0.142, 0.108)
  triangle(RED, 12, -0.134, -0.07, 0.194, 0.098)
  rect(OAK, 13, -0.153, -0.168, 0.038, 0.08)
  rect(GOLD, 13, -0.092, -0.148, 0.026, 0.03)
}

/** Nautical prints replace the false windows on party walls. */
export function harbour(b: Batch, c: number, _d: number, seed: number): void {
  const { rect, oval, triangle } = print(b, 0.9, 0.9, INK, seed % 2 ? 0x455882 : 0x5eabb8)
  oval(IVORY, 2, -0.165, 0.188, 0.184, 0.184)
  rect(0x154267, 3, 0, -0.287, 0.9, 0.326)
  for (let i = 0; i < 3; i++) {
    rect(i % 2 ? 0x579bb5 : IVORY, 4, i % 2 ? -0.12 : 0.185, -0.296 - i * 0.051, 0.42, 0.021)
  }
  rect(INK, 5, -0.023, 0.049, 0.022, 0.459)
  triangle(IVORY, 6, 0.129, 0.059, 0.251, 0.385)
  triangle(GOLD, 6, -0.174, 0.011, 0.241, 0.284)
  oval(c, 7, 0, -0.174, 0.332, 0.062)
  rect(INK, 8, 0, -0.133, 0.669, 0.043)
  rect(RED, 8, 0.056, 0.276, 0.174, 0.061)
}

export function portrait(b: Batch, c: number, _d: number, seed: number): void {
  const { rect, oval, triangle } = print(b, 0.6, 0.76, 0xbc8239, seed % 2 ? 0x354761 : 0x3c7266)
  const skin = [0xbf6b40, 0xf2b78c, 0x975034, 0xf6c699][seed % 4]!
  const hair = [0x573120, 0xf1d6bb, 0x25182a][seed % 3]!
  oval(hair, 2, 0, 0.13, 0.195, 0.21)
  oval(skin, 3, 0, 0.071, 0.167, 0.197)
  oval(hair, 4, -0.051, 0.239, 0.144, 0.065, 0.25)
  for (const e of [-1, 1]) {
    oval(skin, 4, e * 0.177, 0.067, 0.03, 0.048)
    oval(INK, 5, e * 0.062, 0.089, 0.047, 0.04)
    oval(IVORY, 6, e * 0.062, 0.089, 0.035, 0.03)
    oval(INK, 7, e * 0.057, 0.089, 0.011, 0.016)
    if (seed % 2) oval(hair, 7, e * 0.041, -0.017, 0.049, 0.024, -e * 0.23)
    else oval(GOLD, 7, e * 0.182, 0.016, 0.018, 0.023)
  }
  rect(INK, 5, 0, 0.092, 0.035, 0.012)
  rect(INK, 6, 0, -0.044, 0.065, 0.013)
  rect(skin, 3, 0, -0.119, 0.094, 0.074)
  oval(c, 4, 0, -0.23, 0.256, 0.108)
  rect(c, 5, 0, -0.297, 0.256 * 2, 0.166)
  triangle(IVORY, 6, 0, -0.219, 0.2, 0.208, Math.PI)
  rect(RED, 7, 0, -0.23, 0.036, 0.142)
  rect(RED, 8, 0, -0.167, 0.056, 0.056, Math.PI / 4)
  rect(IVORY, 6, 0.166, -0.257, 0.068, 0.024)
}

export function clock(b: Batch, c: number, _d: number, seed: number): void {
  b.cyl(0.32, 0.32, 0.069, 0, 0, 0, c, LOOK.gloss, 28, { rx: Math.PI / 2 })
  b.put(DISC, 0xfff4d9, PAPER, 0, 0, 0.038, { s: 0.274 })
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    b.put(RECT, INK, PAPER, -0.236 * Math.sin(a), 0.236 * Math.cos(a), 0.041, { rz: a, s: [0.015, i % 3 ? 0.031 : 0.059, 1] })
  }
  const minutes = (seed * 17) % 60
  const hand = (a: number, l: number, w: number, z: number, ink: number): void => {
    b.put(RECT, ink, PAPER, Math.sin(a) * l / 2, Math.cos(a) * l / 2, z, { rz: -a, s: [w, l, 1] })
  }
  hand(((seed * 5) % 12 + minutes / 60) * Math.PI / 6, 0.144, 0.032, 0.047, INK)
  hand(minutes * Math.PI / 30, 0.202, 0.022, 0.05, INK)
  hand(seed * 2.27, 0.218, 0.008, 0.054, RED)
  b.put(DISC, RED, PAPER, 0, 0, 0.058, { s: 0.023 })
}

export function eyes(b: Batch): void {
  const { rect, text } = print(b, 0.56, 0.9, INK, 0xfffdf5)
  text('E', INK, 0.193, 0, 0.314)
  text('FL', INK, 0.135, 0, 0.096)
  text('CLOD', INK, 0.103, 0, -0.07)
  rect(RED, 2, 0, -0.164, 0.478, 0.014)
  text('FLING', INK, 0.083, 0, -0.241)
  rect(0x2b875b, 2, 0, -0.316, 0.478, 0.014)
  text('GET PAID', INK, 0.059, 0, -0.383)
}

export function wanted(b: Batch, _c: number, _d: number, seed: number): void {
  const { text, oval, rect } = print(b, 0.56, 0.79, OAK, 0xf9d295)
  text('WANTED', OAK, 0.094, 0, 0.303)
  rect(OAK, 2, 0, 0.225, 0.505, 0.014)
  // The duck's second job.
  oval(0xba7849, 2, 0, -0.003, 0.195, 0.202)
  oval(GOLD, 3, -0.014, -0.115, 0.127, 0.065)
  oval(0xffdc4d, 4, -0.026, 0.023, 0.135, 0.131)
  oval(0xe86727, 5, 0.108, -0.012, 0.105, 0.033)
  rect(INK, 6, -0.024, 0.056, 0.286, 0.058, 0.06)
  oval(IVORY, 7, 0.027, 0.06, 0.026, 0.021)
  oval(INK, 8, 0.034, 0.061, 0.009, 0.016)
  rect(RED, 6, -0.018, -0.108, 0.212, 0.044, 0.11)
  rect(RED, 7, -0.147, -0.142, 0.11, 0.043, 0.43)
  rect(RED, 2, 0, -0.29, 0.502, 0.124)
  text(seed % 2 ? '500' : '1000', IVORY, 0.082, 0, -0.29)
}

export function chalk(b: Batch, _c: number, _d: number, seed: number): void {
  const { text, oval, rect } = print(b, 1.2, 0.74, OAK, 0x203d33)
  text('FLING ' + (seed % 2 ? '101' : '201'), IVORY, 0.077, -0.19, 0.264)
  rect(IVORY, 2, -0.189, 0.195, 0.656, 0.012, -0.017)
  // Arc from the roof to a bullseye.
  rect(IVORY, 2, -0.463, -0.164, 0.144, 0.206)
  for (const x of [-0.494, -0.431]) {
    rect(0x203d33, 3, x, -0.16, 0.037, 0.058)
    rect(GOLD, 3, x, -0.026, 0.018, 0.088)
  }
  for (let i = 0; i < 11; i++) {
    const t = i / 11
    rect(IVORY, 4, -0.393 + 0.782 * t, 0.62 * t * (1 - t) - 0.157 * t, 0.045, 0.014, Math.atan(0.592 - 1.58 * t))
  }
  for (let i = 0; i < 3; i++) oval(i % 2 ? 0x203d33 : GOLD, 5 + i, 0.4, -0.158, 0.13 - i * 0.053, 0.13 - i * 0.053)
  rect(IVORY, 3, 0.032, -0.349, 0.177, 0.018)
}

/** Street plan with the actual footprints. North points along the long edge. */
export function map(b: Batch): void {
  const { rect, oval, text, triangle } = print(b, 1.1, 0.72, OAK, 0xf4dbab)
  const k = 0.0052
  rect(0xa4b77a, 2, -0.259, 0, 0.294, 0.33)
  rect(IVORY, 3, -0.083, 0, 0.786, 0.064)
  rect(IVORY, 4, 0.015, 0, 0.042, 0.661)
  for (const p of PLANS) {
    if (p.base) continue
    const x = (p.z + 14 - Math.cos(p.ry) * p.d / 2) * k, y = (p.x - Math.sin(p.ry) * p.d / 2) * k
    rect(p.shop ? 0xb25835 : 0x256473, 5, x, y, (p.d - 1.9) * k, (p.w - 1.9) * k, p.ry)
  }
  const pond = (BASIN_Z + 14) * k
  oval(0x317187, 6, pond, 0, 0.083, 0.083)
  oval(0x7bcadb, 7, pond, 0, 0.068, 0.068)
  for (const e of [-1, 1]) rect(RED, e + 9, pond, 0, 0.126, 0.023, e * Math.PI / 4)
  text('CLOD', INK, 0.056, 0.381, 0.264)
  text('N', INK, 0.053, 0.213, -0.269)
  triangle(RED, 6, 0.284, -0.27, 0.048, 0.091, Math.PI / 2)
  triangle(INK, 6, 0.375, -0.27, 0.048, 0.091, -Math.PI / 2)
}

export function papers(b: Batch, c: number, _d: number, seed: number): void {
  const { rect, oval } = print(b, 1.1, 0.717, OAK, 0xaa673b)
  for (let i = 0; i < 6; i++) {
    const x = (i % 3 - 1) * 0.336, y = i < 3 ? 0.164 : -0.152
    const a = 0.1 * Math.sin(i * 2.3 + seed)
    rect(i === seed % 6 ? 0xffda72 : IVORY, 2, x, y, 0.224, 0.272, a)
    oval(i % 2 ? RED : c, 3, x, y + 0.101, 0.017, 0.017)
    rect(i % 2 ? INK : c, 3, x, y + 0.047, 0.142, 0.023, a)
    for (let j = 0; j < 3; j++) rect(OAK, 3, x, y - 0.006 - j * 0.038, 0.127 + (i + j) % 3 * 0.019, 0.009, a)
  }
}

/** Handbills pinned to the half-landing. The lost cat is really in town. */
export function bulletin(b: Batch, seed: number, trim: number): void {
  const { rect, text, oval, triangle } = print(b, 1.22, .853, OAK, 0xb57443)
  const blue = 0x254965, pink = 0xff9695, green = 0x54c0a3, cream = 0xfff9dc
  const design = seed % 4, x = seed % 3 === 1 ? .253 : -.253, side = x > 0 ? -1 : 1
  const pin = (u: number, v: number, color = RED): void => {
    oval(0x673128, 10, u + .004, v - .009, .016, .017)
    oval(color, 11, u, v, .017, .017)
    oval(cream, 12, u - .004, v + .005, .005, .005)
  }
  rect(pink, 2, x + .028, .014, .557, .614, .122 * side)
  rect(0x78472e, 3, x + .005, .029, .531, .647)
  rect(cream, 4, x, .036, .536, .646)
  rect(design === 1 ? blue : RED, 5, x, .257, .494, .123)
  text(['LOST', 'WANTED', 'FOUND', 'FREE'][design]!, cream, .082, x, .255)
  pin(x, .338, blue)
  oval([green, 0xd9974f, blue, trim][design]!, 5, x, .028, .191, .147)
  if (design === 0) {
    for (const e of [-1, 1]) triangle(INK, 6, x + e * .084, .097, .102, .119, -e * .35)
    oval(INK, 7, x, .014, .134, .098)
    for (const e of [-1, 1]) {
      oval(0xcaf678, 8, x + e * .053, .037, .034, .032)
      oval(INK, 9, x + e * .05, .038, .011, .028)
      oval(cream, 8, x + e * .025, -.023, .027, .024)
      for (const k of [-1, 1]) rect(cream, 9, x + e * .115, -.017 + k * .012, .093, .006, k * e * .15)
    }
    triangle(pink, 9, x, 0, .031, .029, Math.PI)
  } else if (design === 1) {
    oval(GOLD, 6, x - .02, .015, .114, .11)
    oval(0xe2561c, 7, x + .09, -.018, .095, .034)
    rect(INK, 8, x - .016, .043, .245, .053, .083)
    oval(cream, 9, x + .022, .044, .015, .018)
  } else if (design === 2) {
    oval(RED, 6, x, .03, .162, .091)
    oval(INK, 7, x, .029, .151, .065)
    for (let i = -3; i <= 3; i++) for (const e of [-1, 1]) {
      rect(cream, 8, x + i * .039, .03 + e * (.03 - .001 * i * i), .035, .041 - .002 * i * i)
    }
  } else {
    triangle(GOLD, 6, x, .017, .237, .217, Math.PI + .263)
    rect(0xd07126, 7, x - .026, .119, .261, .044, .263)
    for (const [u, v] of [[-.078, .051], [.031, .075], [-.011, -.006]] as const) oval(RED, 8, x + u, v, .024, .024)
  }
  text(['CAT', '500', 'TEETH', 'PIE'][design]!, INK, .071, x, -.192)
  // A few of the telephone numbers have gone.
  for (let i = -3; i <= 3; i++) {
    if (i === seed % 5 - 2 || i === -3) continue
    rect(cream, 5, x + i * .071, -.336, .062, .111, i === 3 ? -.113 : 0)
    for (let j = -1; j <= 1; j++) rect(blue, 6, x + i * .071 + j * .013, -.329, .006, .068)
  }
  const ad = .333 * side
  rect(0xffc848, 2, ad + .014, -.163, .37, .386, side * .122)
  rect(blue, 3, ad, -.19, .341, .357, -.031)
  text(seed % 2 ? 'TEA' : 'FLING', cream, .066, ad, -.128)
  text(seed % 2 ? 'AT 4' : '101', GOLD, .062, ad, -.25)
  pin(ad, -.044, green)
  rect(green, 3, ad, .216, .371, .276, .096 * side)
  rect(cream, 4, ad - .018, .202, .387, .261, -.051 * side)
  text(design === 0 ? 'NO PETS' : 'RENT DUE', RED, .045, ad - .02, .231)
  for (let i = 0; i < 3; i++) rect(blue, 5, ad - .023 - .012 * i, .166 - .028 * i, .256 - .024 * i, .009)
  pin(ad - .023, .305, trim)
}
