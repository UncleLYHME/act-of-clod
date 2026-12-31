import * as THREE from 'three'
import { makeRng, type Rng } from '../core/math.ts'
import type { Batch } from '../gfx/batch.ts'
import { LOOK, looks, PATTERN } from '../gfx/surface.ts'
import { oval, STUDIO } from './layout.ts'
import { arcade, frontage, SHOP_HEIGHT, type Section } from './shopfronts.ts'
import type { Shape } from '../physics/thing.ts'

const COPING = 0xead2b0, SLATE = 0x525369, OXIDE = 0x477978, IRON = 0x424455, BRICK = 0x965543
const CITY = [0xa78883, 0xaca2a6, 0x998795, 0x89859c, 0xb6a193, 0x8c90a1, 0xb39d97, 0x9d807b] as const

/** The face knows its exact number of storeys. The window coordinates are
 * baked before the wall turns to follow the oval, and move with falling flats.
 * Use the three finish channels for coordinates and a lighting seed on that
 * face only. The other five faces are ordinary unpainted masonry. */
function wall(b: Batch, w: number, h: number, depth: number, x: number, y: number, front: number, color: number, seed: number, column = 2.12, start = 0): void {
  const box = new THREE.BoxGeometry(), uv = box.getAttribute('uv'), normal = box.getAttribute('normal')
  const columns = Math.max(1, Math.round(w / column)), rows = Math.max(1, Math.round(h / 3.12))
  const finish = new Float32Array(normal.count * 4)
  for (let i = 0; i < normal.count; i++) {
    if (normal.getZ(i) > 0) finish.set([columns * uv.getX(i), start + rows * uv.getY(i), Math.round(seed * 100) / 100, PATTERN.towers], i * 4)
    else finish.set(depth < 0.3 ? LOOK.wood : LOOK.plaster, i * 4)
  }
  box.setAttribute('aLook', looks(finish))
  b.put(box, color, LOOK.matte, x, y, front - depth / 2, { s: [w, h, depth] })
}

/** A saw-cut silhouette on the destructible set, complete with a timber back. */
export function paintedStreet(b: Batch, r: Rng, w: number, h: number, block: number, section: Section, props: { depth: number; spread: number }): Shape[] {
  const shapes: Shape[] = []
  const panel = (x: number, y: number, width: number, height: number): void => {
    shapes.push({ kind: 'box', half: [width / 2, height / 2, 0.104], at: [x, y - h / 2, 0] })
  }
  const tones = [0xc98f6f, 0xd9b48a, 0xb97a6a, 0xa99aa8, 0xc9a27a, 0x9f8fa0] as const, n = r.int(2, 3)
  let x = -w / 2
  for (let i = 0; i < n; i++) {
    const bw = i === n - 1 ? w / 2 - x : (w / n) * r.range(0.8, 1.2), bh = h * r.range(0.72, 1), c = r.pick(tones)
    const cx = x + bw / 2, seed = (bh * 2.34) % 60
    panel(cx, bh / 2 + 0.05, bw, bh)
    const upper = bh - SHOP_HEIGHT, rows = Math.round(upper / 3.12), storey = upper / rows
    const lower = frontage(section, block, i, cx, bw, storey, c, (width, height, depth, y, z) => {
      shapes.push({ kind: 'box', half: [width / 2, height / 2, depth / 2], at: [cx, y - h / 2, z], massless: true })
    })
    for (let k = 0; k < rows; k++) {
      const y = SHOP_HEIGHT + storey * (k + .5)
      section(cx, y, bw, storey, .22, b => {
        wall(b, bw, storey, .12, cx, y, .06, c, seed, 1.95, k)
        // Dull timber battens on the bare side. Their seams and grain
        // become visible as each storey turns over in a collapse.
        for (const e of [-1, 1]) b.box(.116, storey - .09, .064, cx + e * (bw / 2 - .143), y, -.085, 0x906545, LOOK.wood, 0)
        const bar = bw - .438, rise = storey - .441
        b.box(Math.hypot(bar, rise), .147, .053, cx, y, -.084, 0xa07a50, LOOK.wood, 0,
          { rz: (i % 2 ? 1 : -1) * Math.atan2(rise, bar) })
        if (!k) lower(b)
        if (k + 1 < rows) return
        const cap = i % 2 ? SLATE : COPING
        b.box(bw + 0.08, 0.34, 0.22, cx, bh - 0.14, 0, cap, LOOK.matte, 0)
        b.box(bw + 0.17, 0.135, 0.31, cx, bh + 0.045, 0.01, cap, LOOK.matte, 0)
        b.box(bw, 0.15, 0.212, cx, bh - storey, 0, COPING, LOOK.matte, 0)
        if (r.chance(0.5)) {
          const px = cx + bw * 0.26
          panel(px, bh + 0.94, 0.7, 1.76)
          b.box(0.72, 1.34, 0.12, px, bh + 0.7, 0, BRICK, LOOK.brick, 0)
          b.box(0.88, 0.16, 0.19, px, bh + 1.4, 0, COPING, LOOK.matte, 0)
          for (const e of [-1, 1]) b.box(0.19, 0.52, 0.13, px + e * 0.19, bh + 1.69, 0, BRICK, LOOK.matte, 0)
        } else if (bw > 4.8) {
          const width = bw * 0.57
          panel(cx, bh + 0.82, width, 1.55)
          b.box(width, 1.3, 0.12, cx, bh + 0.65, 0, SLATE, LOOK.tiles, 0)
          b.box(width - 0.54, 0.38, 0.12, cx, bh + 1.49, 0, SLATE, LOOK.matte, 0)
          b.box(width * 0.6, 0.84, 0.04, cx, bh + 0.69, 0.07, 0x363652, LOOK.paint, 0)
          for (const e of [-1, 1]) b.box(0.13, 1.3, 0.19, cx + e * width * 0.41, bh + 0.65, 0, COPING, LOOK.matte, 0)
        }
      })
    }
    x += bw
  }
  // Allow for the shop windows and stoops when the player approaches a
  // standing flat and when the whole assembly tumbles into the street.
  shapes.push({ kind: 'box', half: [w / 2 - .081, 1.52, .154], at: [0, 1.561 - h / 2, .258] })
  for (const y of [1, h * 0.35, h * 0.66]) b.box(w, 0.14, 0.1, 0, y, -0.12, 0xc79a62, LOOK.wood, 0)
  for (const e of [-1, 0, 1]) b.box(0.14, h * 0.7, 0.1, e * w * 0.42, h * 0.35, -0.12, 0xc79a62, LOOK.wood, 0)
  // Tie each raking prop to the middle rail and pin it into a steel
  // shoe. Use the same endpoints for the timber and its contact box.
  const top = h * .35, rise = top - .061, run = props.depth - .15
  const rx = Math.atan2(run, rise), length = Math.hypot(rise, run)
  const y = top - rise / 2, z = -.15 - run / 2
  for (const x of [-props.spread, props.spread]) {
    b.box(.14, length, .14, x, y, z, 0xc79a62, LOOK.wood, 0, { rx })
    b.box(.338, .076, .354, x, .046, -props.depth, IRON, LOOK.metal, 0)
    b.box(.181, .229, .194, x, .165, -props.depth + .104 * run / rise, IRON, LOOK.metal, 0, { rx })
    b.box(.28, .23, .094, x, top, -.176, IRON, LOOK.metal, 0)
    shapes.push({ kind: 'box', half: [.07, length / 2, .07], at: [x, y - h / 2, z], rx, massless: true })
  }
  return shapes
}

function tank(b: Batch, x: number, y: number): void {
  const z = -0.48
  for (const e of [-1, 1]) {
    b.box(0.18, 1.39, 0.7, x + e * 0.94, y + 0.76, z, IRON, LOOK.matte, 0)
    b.box(0.13, 2.19, 0.11, x, y + 0.78, z + 0.21, IRON, LOOK.matte, 0, { rz: e * 1.01 })
  }
  b.cyl(1.41, 1.41, 2.86, x, y + 2.83, z, 0xad6946, LOOK.wood, 12)
  for (const lift of [1.47, 2.28, 3.3, 4.17]) b.cyl(1.46, 1.46, 0.11, x, y + lift, z, IRON, LOOK.matte, 12)
  b.cyl(0.08, 1.63, 0.99, x, y + 4.73, z, OXIDE, LOOK.matte, 12)
}

/** Low relief on the painted wall. Solid backing all the way through the
 * studio shell, including the steps in the silhouette. */
export function mural(b: Batch, openEast = false): Shape[] {
  const r = makeRng(47), detail = makeRng(438), shapes: Shape[] = []
  for (let i = 0; i < 110; i++) {
    const t = (i / 110) * Math.PI * 2 + 0.03, offset = detail.range(0.979, 0.989)
    // Behind the fish counters the delivery lane brings the wooden
    // flats almost to the wall. Keep the arcade behind the shopfronts.
    const setback = Math.cos(t) < -.936 ? .994 : offset, p = oval(t, setback)
    // The normal distance to the tangent cannot exceed the radial
    // inset along the long axis. Take the backing past that tangent.
    if (openEast && p.x > 60) continue
    const depth = Math.max(3.2, STUDIO.rz * (1 - setback) + .4)
    // The spacing along the straight sides is wider than at the ends.
    // Overlap at the back so no strip of sky reaches the pavement.
    const spacing = Math.hypot(STUDIO.rx * Math.cos(t), STUDIO.rz * Math.sin(t)) * Math.PI * 2 / 110
    const w = Math.max(r.range(8, 13), spacing + .53), base = r.range(17, 32), c = r.pick(CITY), style = detail.int(0, 6)
    // Above 34 m the painted sky turns inward. Keep even the tip of a
    // steeple in front of the first sloping panel.
    const h = Math.min(base, style === 0 ? 24.6 : style === 1 ? 28.9 : style === 2 ? 30 : 31.6)
    // The tops are tucked back. At this distance a small overhang makes
    // a stronger shadow line than a whole row of tiny brackets.
    const point = (x: number, y: number, z: number): THREE.Vector3 =>
      new THREE.Vector3(p.x + Math.cos(p.ry) * x + Math.sin(p.ry) * z, y, p.z - Math.sin(p.ry) * x + Math.cos(p.ry) * z)
    const block = (x: number, base: number, width: number, height: number, front: number, color: number): void => {
      const y = base + height / 2, back = front - depth / 2
      wall(b, width, height, depth, x, y, front, color, detail.range(0.1, 62), style === 0 ? 1.72 : 2.21)
      b.box(width + 0.22, 0.26, depth + 0.3, x, base + height - 0.17, back, style === 1 ? SLATE : COPING, LOOK.matte, 0)
      b.box(width + 0.43, 0.115, depth + 0.5, x, base + height, back, style === 1 ? OXIDE : SLATE, LOOK.matte, 0)
      shapes.push({ kind: 'box', half: [width / 2 + 0.04, height / 2, depth / 2], at: point(x, y, back).toArray(), ry: p.ry })
    }
    b.at(p.x, 0, p.z, p.ry, () => {
      block(0, 0, w, h, 0.05, c)
      arcade(b, w, i)
      const tall = style <= 1, cap = tall ? COPING : SLATE
      if (tall || style === 5) {
        for (const e of [-1, 1]) b.box(0.29, h - 0.37, 0.23, e * (w / 2 - 0.16), (h - 0.37) / 2, 0.07, cap, LOOK.matte, 0)
      }
      if (tall) {
        const lift = h < (style === 0 ? 20.7 : 26) ? 6.07 : 3.18
        block(0, h, w * 0.73, lift, -0.17, c)
        block(0, h + lift, w * 0.42, 3.18, -0.34, c)
        if (!style) {
          const plinth = h + lift + 3.18
          const base = Array.from({ length: 6 }, (_, a) => point(1.28 * Math.sin(a * Math.PI / 3), plinth, 1.28 * Math.cos(a * Math.PI / 3) - 0.57))
          shapes.push({ kind: 'hull', points: [...base, point(0, plinth + 3.5, -0.57)] })
          b.cyl(0.33, 1.28, 2.72, 0, h + lift + 4.54, -0.57, OXIDE, LOOK.matte, 6)
          b.cyl(0.034, 0.15, 2.6, 0, h + lift + 7.1, -0.57, COPING, LOOK.metal, 6)
        }
      } else if (style === 2) {
        const x = w * detail.range(-0.21, 0.21)
        tank(b, x, h)
        shapes.push({ kind: 'post', r: 1.44, h: 3.36, at: point(x, h + 3.05, -0.48).toArray() })
      } else if (style === 3 || style === 4) {
        const roof = style === 3 ? OXIDE : SLATE
        const corners = (scale: number, y: number): THREE.Vector3[] => [-1, 1].flatMap(dx => [-1, 1].map(dz => point(dx * w * 0.49 * scale, y, dz * 1.38 * scale - 1.29)))
        shapes.push({ kind: 'hull', points: [...corners(1, h), ...corners(0.67, h + 2.54)] })
        shapes.push({ kind: 'box', half: [0.4, 0.85, 0.42], at: point(-w * 0.29, h + 3, -0.82).toArray(), ry: p.ry })
        b.put(new THREE.CylinderGeometry(0.67, 1, 1, 4, 1, false, Math.PI / 4), roof, LOOK.tiles, 0, h + 1.28, -1.29, { s: [w * 0.693, 2.54, 1.95] })
        for (const e of [-1, 0, 1]) {
          const x = e * w * 0.3
          b.box(1.46, 1.76, 0.72, x, h + 0.9, -0.247, COPING, LOOK.matte, 0)
          b.box(1.05, 1.34, 0.06, x, h + 0.84, 0.123, IRON, LOOK.paint, 0)
          b.box(1.68, 0.16, 0.84, x, h + 1.82, -0.237, roof, LOOK.matte, 0)
        }
        b.box(0.8, 3.82, 0.85, -w * 0.29, h + 1.92, -0.82, BRICK, LOOK.brick, 0)
        b.box(1.05, 0.18, 1.08, -w * 0.29, h + 3.78, -0.82, COPING, LOOK.matte, 0)
      } else if (style === 5) block(w * 0.136, h, w * 0.52, 3.44, -0.18, c)
    })
  }
  return shapes
}
