import * as THREE from 'three'
import type { Rng } from '../core/math.ts'
import type { Batch } from '../gfx/batch.ts'
import { LOOK, type Look } from '../gfx/surface.ts'
import type { Hole } from './facade.ts'
import type { Shop } from './specs.ts'

const GOLD = 0xe3ad58, INK = 0x28243a, IVORY = 0xffebc4, OAK = 0x914b2e, RED = 0xbf3839
const CRUST = [0xd77b36, 0xf6ae4a, 0xde9341, 0xb65729] as const
const FANCY = [0x417aa4, 0xbf434d, 0xfbba3e, 0x24846c, 0xd780a8, 0x704c96] as const
// A little of the downlight still reaches the stock after the shop closes.
const FABRIC: Look = [0.85, 0, 0.13, 0], GLAZE: Look = [0.23, 0, 0.095, 0]
const SIDE = [-1, 1] as const
const facing = { rx: Math.PI / 2 }
const tint = (color: number, k: number) => new THREE.Color(color).multiplyScalar(k)

export interface Dressing {
  piece: number
  colors: readonly number[]
}

/** The joinery stays attached to the wall. Local origin at the bottom of the glass. */
export function windowFrame(b: Batch, { w, h }: Hole, shop: Shop): void {
  const dark = tint(shop.color, 0.4), panel = tint(shop.color, 1.23)
  b.box(w + 0.2, 0.14, 0.875, 0, 0, -0.1775, OAK, LOOK.wood, 0.02)
  b.box(w + 0.21, 0.028, 0.09, 0, 0.028, 0.227, GOLD, LOOK.metal, 0)
  b.box(w + 0.12, 0.14, 0.72, 0, h + 0.05, -0.27, dark, LOOK.wood, 0)
  for (const e of SIDE) {
    b.box(0.11, h + 0.12, 0.32, e * (w / 2 + 0.024), h / 2, -0.06, dark, LOOK.wood, 0)
    b.box(0.062, h, 0.06, e * (w / 2 + 0.024), h / 2, 0.098, panel, LOOK.paint, 0)
    const x = e * w / 4
    b.box(w / 2 - 0.085, 0.48, 0.08, x, -0.37, 0, dark, LOOK.wood, 0)
    b.box(w / 2 - 0.18, 0.38, 0.08, x, -0.37, 0.025, panel, LOOK.paint, 0)
    b.cyl(0.08, 0.16, 0.19, x, h - 0.1, -0.44, GOLD, LOOK.metal, 10)
    b.cyl(0.14, 0.14, 0.034, x, h - 0.2, -0.44, 0xffdd88, LOOK.lamp, 10)
  }
}

/** Each window has one pane of breakable glass. Its contents and glazing bars go with it. */
export function display(b: Batch, { w, h }: Hole, shop: Shop, r: Rng, bay: number, room: number, colors: number[]): void {
  const dark = tint(shop.color, 0.54), rail = h - 0.42
  b.box(0.084, h, 0.19, 0, h / 2, -0.065, dark, LOOK.wood, 0)
  b.box(w, 0.085, 0.14, 0, rail, -0.064, dark, LOOK.wood, 0)
  b.box(w, 0.021, 0.04, 0, rail - 0.024, 0.01, GOLD, LOOK.metal, 0)
  for (const e of SIDE) {
    const x = e * w / 4
    for (const t of SIDE) b.box(0.033, 0.42, 0.072, x + t * w / 12, h - 0.21, -0.083, dark, LOOK.metal, 0)
    b.box(0.16, 0.16, 0.038, x, h - 0.21, -0.092, IVORY, LOOK.glow, 0, { rz: Math.PI / 4 })
    b.box(0.11, 0.11, 0.05, x, h - 0.21, -0.075, shop.color, LOOK.paint, 0, { rz: Math.PI / 4 })
    const i = bay * 2 + Number(e > 0)
    b.at(x, 0.07, -0.452, -e * 0.07, () => b.inside(room, () => stock(b, shop.goods, i, r, colors)))
  }
}

/** A turned mahogany stand with a brass post. */
function stand(b: Batch, height: number, w: number): void {
  b.cyl(0.165, 0.21, 0.06, 0, 0.03, 0, OAK, LOOK.wood, 12)
  b.cyl(0.031, 0.042, height, 0, height / 2, 0, GOLD, LOOK.metal, 7)
  b.box(w, 0.055, 0.37, 0, height - 0.027, 0, OAK, LOOK.wood, 0)
  b.box(w + 0.006, 0.014, 0.38, 0, height - 0.042, 0, GOLD, LOOK.metal, 0)
}

const cloth = (points: [number, number][]) => new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))))
const shirt = cloth([[-0.125, 0.686], [0, 0.365], [0.125, 0.686]])
const lapels = SIDE.map(e => cloth([[0, 0.35], [0.175 * e, 0.59], [0.13 * e, 0.603], [e * 0.172, 0.637], [e * 0.106, 0.702]]))
const tie = cloth([[-0.023, 0.643], [-0.038, 0.458], [0, 0.413], [0.038, 0.458], [0.023, 0.643]])

function jacket(b: Batch, i: number, color: number): void {
  const silk = i % 2 ? 0xf6a934 : 0xe44c58, dark = tint(color, 0.45), h = i % 2 ? 0.44 : 0.23
  stand(b, h, 0.56)
  b.at(0, h, 0, i % 2 ? -0.22 : 0.16, () => {
    b.spin([[0, 0], [0.225, 0.01], [0.188, 0.27], [0.245, 0.596], [0.22, 0.655], [0.1, 0.704]], 0, 0, 0, color, FABRIC, 10, { s: [1, 1, 0.62] })
    b.cyl(0.083, 0.096, 0.125, 0, 0.741, 0, 0xd88c4f, LOOK.wood, 10)
    b.cyl(0.101, 0.102, 0.048, 0, 0.703, 0, IVORY, LOOK.paint, 10)
    b.cyl(0.067, 0.088, 0.035, 0, 0.812, 0, GOLD, LOOK.metal, 10)
    b.put(shirt, IVORY, FABRIC, 0, 0, 0.108, { rx: 0.088 })
    b.put(tie, silk, GLAZE, 0, 0, 0.114, { rx: 0.09 })
    b.box(0.051, 0.051, 0.022, 0, 0.646, 0.174, silk, GLAZE, 0, { rz: 0.785 })
    for (const lapel of lapels) b.put(lapel, dark, GLAZE, 0, 0, 0.122, { rx: 0.08 })
    for (const e of SIDE) {
      b.cyl(0.09, 0.062, 0.57, e * 0.253, 0.347, 0, tint(color, 0.72), FABRIC, 8, { rz: 0.158 * e })
      b.cyl(0.057, 0.057, 0.033, e * 0.297, 0.049, 0, IVORY, LOOK.paint, 7)
      b.box(0.12, 0.028, 0.018, e * 0.113, 0.2, 0.096, dark, FABRIC, 0)
      b.cyl(0.016, 0.016, 0.022, 0, 0.24 + e * 0.049, 0.127, GOLD, LOOK.metal, 7, facing)
    }
    b.box(0.084, 0.045, 0.018, 0.153, 0.486, 0.118, IVORY, FABRIC, 0, { rz: 0.25 })
    b.box(0.099, 0.023, 0.028, 0.152, 0.466, 0.12, dark, LOOK.paint, 0)
  })
}

function pizza(b: Batch, i: number): void {
  const pole = i % 2 ? 0.35 : 0.18, h = pole + 0.347
  stand(b, pole, 0.48)
  b.cyl(0.35, 0.35, 0.063, 0, h, 0, CRUST[1], FABRIC, 17, facing)
  b.cyl(0.308, 0.313, 0.028, 0, h, 0.035, 0xffdc79, GLAZE, 17, facing)
  for (let n = 0; n < 9; n++) {
    const a = n * 2.4 + i, r = 0.246 * Math.sqrt(n / 9)
    b.cyl(0.053, 0.051, 0.023, Math.cos(a) * r, h + Math.sin(a) * r, 0.058, (n + i) % 4 ? RED : 0x598633, LOOK.paint, 7, facing)
  }
}

function fish(b: Batch, x: number, h: number, color: number, dir: number): void {
  b.at(x, h, 0, dir > 0 ? 0 : Math.PI, () => {
    b.gem(0.19, 1, 0, 0, 0, color, GLAZE, { s: [1.05, 0.54, 0.49] })
    b.cyl(0.098, 0.013, 0.115, -0.21, 0, 0, color, GLAZE, 5, { rz: 1.57, s: [1, 1, 0.34] })
    for (const e of SIDE) b.gem(0.024, 0, 0.118, 0.019, e * 0.077, INK, GLAZE)
  })
}

function bouquet(b: Batch, x: number, h: number, i: number, leaf: number): void {
  b.cyl(0.15, 0.106, h, x, h / 2, 0, OAK, FABRIC, 9)
  b.cyl(0.167, 0.162, 0.062, x, h, 0, 0xe38353, FABRIC, 9)
  for (let n = 0; n < 6; n++) {
    const a = n * 2.4, dx = Math.sin(a), dz = Math.cos(a), tall = 0.29 + (i + n) % 3 * 0.091
    b.gem(0.136, 0, x + dx * 0.112, h + 0.123, dz * 0.082, leaf, FABRIC, { rz: -dx, s: [0.49, 1.39, 0.6] })
    b.cyl(0.009, 0.013, tall, x + dx * 0.079, h + tall / 2, dz * 0.084, leaf, FABRIC, 5, { rz: -dx * 0.37 })
    b.gem(0.089, 0, x + dx * 0.151, h + tall, dz * 0.084, (n + i) % 2 ? 0xff7384 : 0xffcb39, LOOK.paint)
  }
}

/** Keep each shop's original number of draws from the town seed. Alternate the rest by bay. */
function stock(b: Batch, goods: Shop['goods'], i: number, r: Rng, colors: number[]): void {
  const h = i % 2 ? 0.37 : 0.155
  const color = (c: number): number => { colors.push(c); return c }
  switch (goods) {
    case 'suits':
      jacket(b, i, color(i % 2 ? r.pick([0x2a5986, 0x388472, 0x593675]) : r.pick([0x8c303c, 0xae643a, 0x4a5175])))
      break
    case 'pizza':
      pizza(b, i)
      colors.push(CRUST[1], RED)
      break
    case 'bread':
      stand(b, h, 1.08)
      for (let n = 0; n < 4; n++) {
        const x = (n - 1.5) * 0.255, y = h + 0.343
        b.gem(0.11, 1, x, y, 0, color(r.pick(CRUST)), FABRIC, { s: [1, 3.33, 1], rz: 0.18 })
        for (const k of [-1, 0, 1]) b.box(0.133, 0.031, 0.022, x - k * 0.022, y + k * 0.129, 0.095, IVORY, FABRIC, 0, { rz: -0.52 })
      }
      b.box(1.19, 0.11, 0.05, 0, h + 0.092, 0.11, OAK, LOOK.wood, 0)
      break
    case 'books':
      stand(b, h, 1.16)
      for (let n = 0; n < 8; n++) {
        const tall = r.range(0.35, 0.595), x = (n - 3.5) * 0.136
        b.box(0.133, tall, 0.275, x, h + tall / 2, 0, color(r.pick(FANCY)), FABRIC, 0)
        for (const y of [0.05, tall - 0.085]) b.box(0.13, 0.019, 0.016, x, h + y, 0.138, GOLD, LOOK.metal, 0)
      }
      break
    case 'fish':
      stand(b, h, 1.14)
      for (let n = 0; n < 4; n++) {
        const y = h + Math.floor(n / 2) * 0.32
        if (n < 2) b.box(0.048, 0.36, 0.31, n ? 0.56 : -0.56, h + 0.16, 0, OAK, LOOK.wood, 0)
        if (n % 2 === 0) b.box(1.1, 0.075, 0.34, 0, y + 0.034, 0, 0xb4e6f7, GLAZE, 0)
        fish(b, n % 2 ? 0.26 : -0.26, y + 0.174, color(r.pick([0x59a2ba, 0xe47b73, 0x7594ca])), n < 2 ? -1 : 1)
      }
      break
    case 'plants':
      for (const e of SIDE) bouquet(b, e * 0.31, 0.32 + h * (e > 0 ? 1 : 0.45), i, color(r.pick([0x4f8a45, 0x78b748, 0x246c50])))
      break
    case 'shoes': {
      const c = color(r.pick(FANCY))
      stand(b, h, 1.1)
      for (const e of SIDE) b.at(e * 0.264, h, 0, e * 0.14, () => {
        b.box(0.453, 0.063, 0.227, 0, 0.029, 0, IVORY, LOOK.rubber, 0.03)
        b.gem(0.204, 1, 0, 0.12, 0, c, LOOK.paint, { s: [1.1, 0.5, 0.52] })
        b.cyl(0.093, 0.129, 0.215, -0.09, 0.222, 0, c, LOOK.paint, 10)
        b.cyl(0.065, 0.067, 0.015, -0.09, 0.332, 0, INK, FABRIC, 9)
        for (let j = 0; j < 3; j++) b.box(0.022, 0.027, 0.181, 0.023 + j * 0.041, 0.214 - j * 0.012, 0, IVORY, FABRIC, 0)
      })
      break
    }
    case 'bags': {
      const c = color(r.pick(FANCY))
      stand(b, h, 0.8)
      b.box(0.635, 0.442, 0.235, 0, h + 0.222, 0, c, GLAZE, 0.046)
      b.ring(0.163, 0.025, 0, h + 0.466, 0, INK, GLAZE, {}, 13)
      b.box(0.61, 0.185, 0.051, 0, h + 0.329, 0.103, tint(c, 0.66), GLAZE, 0)
      b.box(0.105, 0.082, 0.034, 0, h + 0.236, 0.146, GOLD, LOOK.metal, 0)
      break
    }
    case 'doughnuts':
      stand(b, h, 1.034)
      for (let n = 0; n < 4; n++) {
        const x = n === 3 ? 0 : (n - 1) * 0.32, y = h + (n === 3 ? 0.46 : 0.15)
        b.ring(0.103, 0.057, x, y, 0, color(r.pick([0xeb669a, 0x8d4937, 0x67c7ee, 0xf0a854])), GLAZE, {}, 12)
        for (let j = 0; j < 7; j++) b.box(0.037, 0.016, 0.014, x + 0.1 * Math.sin(j * 2.7), y + 0.1 * Math.cos(j * 2.7), 0.056, j % 2 ? IVORY : 0xffc834, LOOK.paint, 0, { rz: j })
      }
      break
    case 'tyres':
      stand(b, h, 0.9)
      b.cyl(0.39, 0.39, 0.23, 0, h + 0.39, 0, color(INK), LOOK.rubber, 21, facing)
      b.cyl(0.244, 0.244, 0.25, 0, h + 0.39, 0, 0xc6c2b9, LOOK.metal, 16, facing)
      for (let n = 0; n < 8; n++) {
        const a = n * Math.PI / 4
        b.cyl(0.044, 0.044, 0.27, Math.sin(a) * 0.166, h + 0.39 + Math.cos(a) * 0.166, 0, INK, FABRIC, 7, facing)
        for (const e of SIDE) b.box(0.114, 0.048, 0.24, Math.sin(a + e * 0.191) * 0.375, h + 0.39 + Math.cos(a + e * 0.191) * 0.375, 0, r.pick([0x372f38, 0x262639]), LOOK.rubber, 0, { rz: -a - e * 0.191 })
      }
      break
    case 'antiques':
      stand(b, h, 0.54)
      b.spin([[0, 0], [0.18, 0], [0.12, 0.064], [0.21, 0.185], [0.231, 0.32], [0.074, 0.517], [0.082, 0.622], [0.148, 0.71], [0.08, 0.69], [0, 0.53]], 0, h, 0, color(r.pick(FANCY)), GLAZE, 14)
      for (const [y, radius] of [[0.28, 0.234], [0.7, 0.145]] as const) b.cyl(radius, radius, 0.036, 0, h + y, 0, GOLD, LOOK.metal, 14)
      break
    case 'coffee':
    case 'pub':
    case 'dinner':
      stand(b, h, 1.06)
      for (const e of SIDE) {
        const x = e * 0.253
        if (goods === 'coffee') {
          b.cyl(0.216, 0.168, 0.043, x, h + 0.021, 0, color(r.pick(FANCY)), GLAZE, 12)
          b.cyl(0.155, 0.099, 0.258, x, h + 0.163, 0, color(r.pick([IVORY, RED, 0x64a5a2])), GLAZE, 12)
          b.cyl(0.127, 0.12, 0.02, x, h + 0.291, 0, OAK, GLAZE, 12)
          b.ring(0.086, 0.023, x + e * 0.134, h + 0.175, 0, IVORY, GLAZE, {}, 10)
        } else {
          const c = goods === 'pub' ? 0x29634b : 0x681d34
          b.spin([[0, 0], [0.11, 0], [0.115, 0.425], [0.096, 0.51], [0.043, 0.577], [0.046, 0.745]], x, h, 0, color(c), GLAZE, 10)
          b.cyl(0.118, 0.118, 0.209, x, h + 0.263, 0, IVORY, LOOK.paint, 10)
          b.cyl(0.06, 0.06, 0.056, x, h + 0.741, 0, GOLD, LOOK.metal, 9)
          b.box(0.1, 0.1, 0.026, x, h + 0.266, 0.111, RED, LOOK.paint, 0, { rz: 0.785 })
        }
      }
      break
    default: {
      const unknown: never = goods
      throw new Error(String(unknown))
    }
  }
}
