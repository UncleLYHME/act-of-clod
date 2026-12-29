import * as THREE from 'three'
import { clamp, makeRng } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const FRUIT = [0xf24b21, 0xc61d13, 0xde3821, 0xf48420] as const
const OAK = 0x965334, ASH = 0xd69450, IRON = 0x393143

function apple(b: Batch, x: number, y: number, z: number, i: number): void {
  b.ball(.101, x, y, z, FRUIT[i % 4]!, LOOK.gloss, { s: [1, .926, 1] })
    .cyl(.008, .011, .053, x + .008, y + .105, z, 0x552b16, LOOK.wood, 5, { rz: -.29 })
  if (i % 2) b.gem(.051, 0, x + .034, y + .12, z, 0x759322, LOOK.paint, { s: [1.08, .29, .673], rz: .273 })
}

/** The tray is at the back of the press. Its low lip lines up with
 * the basket rim when the screw is wound all the way up. */
export function hopper(b: Batch): void {
  for (const e of [-1, 1]) {
    b.box(.083, 1.414, .096, .414 * e, .707, -1.216, OAK, LOOK.wood, 0)
      .box(.046, .31, .979, .434 * e, 1.452, -.926, ASH, LOOK.wood, .01, { rx: .164 })
      .box(.057, .107, .811, .418 * e, .849, -.898, OAK, LOOK.wood, 0, { rx: .782 })
    b.box(.99, .471, .06, 0, 1.719, -1.194 + .339 * e, OAK, LOOK.wood, .013)
      .box(.076, .468, .719, .483 * e, 1.718, -1.183, ASH, LOOK.wood, .012)
  }
  b.box(.89, .049, 1.057, 0, 1.331, -.974, IRON, LOOK.metal, .009, { rx: .164 })
    .box(.974, .314, .692, 0, 1.745, -1.192, 0x844224, LOOK.wood, 0)
  for (let j = -2; j <= 2; j++) for (let k = -1; k <= 1; k++) {
    apple(b, j * .178, 1.899 + .019 * ((j + k + 4) % 3), -1.19 + k * .177, 5 + j + k)
  }
}

export function loadBasket() {
  const rows: THREE.Mesh[] = [], r = makeRng(671)
  const basket = new THREE.Group()
  // The front row travels furthest and must be released first.
  for (let j = 0; j < 5; ++j) {
    const b = new Batch(), count = [2, 4, 5, 4, 2][j]!
    for (let i = 0; i < count; ++i) {
      const x = (i + .5 - count * .5) * .185
      apple(b, x, r.range(-.008, .026), 0, j + i)
    }
    const row = b.mesh()
    rows.push(row)
    basket.add(row)
  }

  function update(down: number, time: number): void {
    const left = clamp((1.561 - .528 * down - 1.063) / .356)
    for (const [j, row] of rows.entries()) {
      const z = (2 - j) * .171
      const feeding = time >= 2.08, start = 4.285 + j * .094
      const travel = 1.019 + z, t = clamp((time - start) * 2.272 / travel)
      const tip = feeding ? clamp((time - start - .527 / 2.272) / .202) : 1
      const height = 1.354 - Math.abs(2 - j) * .032
      row.visible = feeding ? time >= start : left > .08
      row.scale.y = feeding ? 1 : Math.max(.021, left)
      if (feeding) {
        row.position.set(0, 1.436 - .077 * t - (.077 * (1 - t) + 1.359 - height) * tip * tip,
          -1.019 + travel * t)
        row.rotation.x = (t - 1) * travel / .104
      } else {
        row.position.set(0, 1.063 + (height - 1.063) * left, z)
        row.rotation.x = 0
      }
    }
  }
  return { basket, update }
}

/** A brighter edge and the tiny bubbles where the stream meets
 * the surface make the fill level legible even at arm's length. */
export function froth(): THREE.Mesh {
  const b = new Batch(), r = makeRng(9414)
  for (let j = 0; j < 47; j++) {
    const a = r() * Math.PI * 2, radius = j < 19 ? .055 + r() * .149 : .728 + r() * .183
    b.gem(.009 + r() * .021, 0, radius * Math.sin(a), 0, radius * Math.cos(a),
      j % 3 ? 0xffea89 : 0xffe0a3, LOOK.gloss, { s: [2, .483, 2] })
  }
  return b.mesh()
}
