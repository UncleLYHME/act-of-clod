import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const { PI, sin, cos, sqrt } = Math, TAU = PI * 2
const GREEN = 0x2e9f63, HEAD = 0x47c46e, STRIPE = 0xffe066, FOOT = 0x1c6e52
const WHITE = 0xfbf8e6, PUPIL = 0x16261f, GOLD = 0xffc857, MOUTH = 0x17553c
const CHEEK = 0xff8d7a, SPOT = 0x248f54
const PINK = 0xff5f8f, CORAL = 0xff8a4c, YELLOW = 0xffe066, BOSS = 0xffa52e
const STEM = 0x2ea45e, LEAF = 0x52c96f, HOLE = 0x183f3a
const X = .83, UNDER = 2.67, PETAL = .69, PLEN = .57, PMID = PETAL - PLEN / 2

/**
 * Pine Park frog arch: a green walk-through hoop facing +/-Z, with a frog face
 * on top. Nozzle anchors (downward jets): x = -1, 0, 1 at z = 0,
 * y = .89 + sqrt(1.86^2 - x^2) - .155.
 */
export function frogArch(b: Batch, draft: boolean): void {
  const R = 1.86, CY = .89, TUBE = .115
  // One continuous tube: vertical legs, tangent semicircle, vertical legs.
  const path: [number, number, number][] = [[-R, 0, 0], [-R, .46, 0]]
  for (let i = 0; i <= 24; i++) {
    const a = PI - i * PI / 24
    path.push([R * cos(a), CY + R * sin(a), 0])
  }
  path.push([R, .46, 0], [R, 0, 0])
  b.pipe(path, TUBE, GREEN, LOOK.gloss, 32)

  for (const s of [-1, 1]) {
    // Wide flared foot, radius .235 at the ground.
    b.spin([[.235, 0], [.235, .065], [.205, .115], [.145, .145], [.115, .17]], s * R, 0, 0, FOOT, LOOK.paint, 18)
    if (!draft) for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + PI / 4
      b.cyl(.036, .044, .055, s * R + cos(a) * .17, .135, sin(a) * .17, GOLD, LOOK.metal, 6)
    }
    // Raised stripe bands around the legs.
    for (const y of draft ? [.46] : [.34, .58]) b.cyl(TUBE + .035, TUBE + .035, .085, s * R, y, 0, STRIPE, LOOK.gloss, 16)
  }
  if (!draft) for (const s of [-1, 1]) b.ring(.155, .04, s * R, CY, 0, GOLD, LOOK.metal, { rx: PI / 2 }, 16)

  // Three downward-facing nozzle ports on the arch centreline.
  for (const x of [-1, 0, 1]) {
    const y = CY + sqrt(R * R - x * x) - .155
    b.cyl(.08, .055, .13, x, y + .065, 0, GOLD, LOOK.metal, 12)
    if (!draft) b.cyl(.05, .05, .015, x, y + .0075, 0, HOLE, LOOK.matte, 12)
  }

  // Frog head sitting over the crown, face toward +Z.
  b.ball(.5, 0, 3.1, .02, HEAD, LOOK.gloss, { s: [1.38, .8, .94] })
  if (!draft) for (const [x, y, z, r] of [[-.34, 3.48, -.18, .1], [.16, 3.52, -.08, .07]] as const) b.ball(r, x, y, z, SPOT, LOOK.gloss)
  for (const s of [-1, 1]) {
    // White eye domes, with dark eyeshine dots on the +Z front.
    b.ball(.5, s * .4, 3.42, .22, WHITE, LOOK.gloss, { s: [.38, .34, .34] })
    b.ball(.5, s * .4, 3.42, .385, PUPIL, LOOK.gloss, { s: [.12, .14, .1] })
    if (!draft) {
      b.ball(.5, s * .44, 3.12, .385, CHEEK, LOOK.gloss, { s: [.18, .11, .05], ry: s * .25 })
      b.ball(.5, s * .11, 3.17, .475, MOUTH, LOOK.gloss, { s: [.055, .045, .04] })
    }
  }
  // Wide, friendly smile.
  b.pipe([[-.44, 3.07, .37], [-.25, 2.96, .44], [0, 2.92, .46], [.25, 2.96, .44], [.44, 3.07, .37]], .03, MOUTH, LOOK.gloss, 10)
}

/**
 * Pine Park daisy shower: curved green pipe from the origin up to a giant
 * flower head centred at x = .83, z = 0. Petal tip radius .69; straight-down
 * nozzle anchor (x, y, z) = (.83, 2.67, 0).
 */
export function daisyShower(b: Batch, draft: boolean): void {
  // Rounded bolted-look base at the origin, then the curved stem pipe.
  b.spin([[.2, 0], [.2, .06], [.16, .1], [.12, .135], [.085, .17]], 0, 0, 0, FOOT, LOOK.metal, 16)
  b.pipe([[0, 0, 0], [0, .45, 0], [.03, .95, 0], [.12, 1.5, 0], [.28, 2.05, 0], [.46, 2.45, 0], [.63, 2.76, 0]], .085, STEM, LOOK.gloss, 18)

  const leaf = (x: number, y: number, z: number, ry: number, rz: number, w: number) =>
    b.ball(.5, x, y, z, LEAF, LOOK.gloss, { s: [w, .065, w * .55], ry, rz })
  leaf(.01, .78, .11, .5, .35, .32)
  if (!draft) {
    leaf(.11, 1.47, -.1, -.6, .55, .29)
    leaf(.3, 2.02, .1, .5, .45, .25)
  }

  // Golden flower heart, underside at 2.72, and the downward nozzle collar.
  b.spin([[0, 2.72], [.15, 2.72], [.21, 2.75], [.24, 2.82], [.24, 2.88], [.2, 2.94], [.1, 2.97], [0, 2.97]], X, 0, 0, BOSS, LOOK.gloss, 20)
  b.cyl(.16, .11, .13, X, UNDER + .065, 0, GOLD, LOOK.metal, 16)
  b.cyl(.075, .075, .014, X, UNDER + .007, 0, HOLE, LOOK.matte, 16)

  // Eight big outer petals, tips at radius .69 from the flower centre.
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4
    b.at(X, 2.87, 0, a, () =>
      b.ball(.5, 0, 0, PMID, i % 2 ? CORAL : PINK, LOOK.gloss, { s: [.4, .12, PLEN] }))
  }
  // Smaller yellow inner petals in the full-detail version.
  if (!draft) for (let i = 0; i < 8; i++) {
    const a = i * PI / 4 + PI / 8
    b.at(X, 2.9, 0, a, () =>
      b.ball(.5, 0, 0, .25, YELLOW, LOOK.gloss, { s: [.28, .1, .42] }))
  }
}
