import { GARDEN, RIVER } from '../world/city/avenues.ts'
import { promenades } from '../world/city/paths.ts'
import { EAST, NORTH, SOUTH, WEST, ascent, summit, terrain } from '../world/city/terrain.ts'

const INK = '#1c2444', PAPER = '#fff4d7', LAND = '#c0d5a2', WATER = '#72c7d4', BANK = '#efcb92'
const PINE = { x: 813, z: -42.8, w: 182, d: 51.6, r: 10 }
const PITCH = { x: 872, z: -114, w: 64, d: 34, r: 6 }
const POND = { x: 847, z: -17, w: 18, d: 10 }
const TAU = Math.PI * 2

function rrect(c: CanvasRenderingContext2D, x: number, z: number, w: number, d: number, r: number): void {
  c.beginPath(); c.moveTo(x + r, z)
  c.arcTo(x + w, z, x + w, z + d, r); c.arcTo(x + w, z + d, x, z + d, r)
  c.arcTo(x, z + d, x, z, r); c.arcTo(x, z, x + w, z, r); c.closePath()
}

/** East-bank lowland, river, parks and the Cascade foothills, in atlas ink. */
export function watershed(c: CanvasRenderingContext2D): void {
  c.save()
  const pen = (color: string, w: number, path?: Path2D, dash?: number[]): void => {
    c.strokeStyle = color; c.lineWidth = w
    if (dash) c.setLineDash(dash)
    if (path) c.stroke(path); else c.stroke()
    if (dash) c.setLineDash([])
  }
  const paint = (fill?: string, edge?: string, w = 1): void => {
    if (fill) { c.fillStyle = fill; c.fill() }
    if (edge) pen(edge, w)
  }
  c.beginPath(); c.rect(109, NORTH, EAST - 109, SOUTH - NORTH); c.clip()
  c.lineCap = c.lineJoin = 'round'
  c.fillStyle = LAND; c.fillRect(109, NORTH, EAST - 109, SOUTH - NORTH)
  // Warm paper washes and little grass tufts over the East Bank plain.
  c.fillStyle = 'rgba(237,224,189,.28)'
  for (const [x, z, rx, rz] of [[430, 42, 150, 54], [690, -180, 180, 48], [920, 170, 120, 46], [610, 360, 160, 40]] as const) {
    c.beginPath(); c.ellipse(x, z, rx, rz, 0, 0, TAU); c.fill()
  }
  c.beginPath()
  for (let i = 0; i < 120; i++) {
    const x = 118 + (i * 197.3) % 1190, z = NORTH + 16 + (i * 311.7) % (SOUTH - NORTH - 32), s = .75 + (i % 5) * .14
    if (Math.abs(x - RIVER.x) < RIVER.half + 11) continue
    c.moveTo(x, z); c.quadraticCurveTo(x - 1.2 * s, z - 3 * s, x - 3.4 * s, z - 4.2 * s)
    c.moveTo(x + .8 * s, z); c.quadraticCurveTo(x + s, z - 2.8 * s, x + 3.2 * s, z - 4.4 * s)
  }
  pen('rgba(52,87,61,.32)', 1.4)
  // River channel, sandy towpath banks, shallows and scalloped current marks.
  c.fillStyle = BANK
  c.fillRect(RIVER.x - RIVER.half - 6, NORTH, 6, SOUTH - NORTH)
  c.fillRect(RIVER.x + RIVER.half, NORTH, 6, SOUTH - NORTH)
  c.beginPath()
  for (const e of [-1, 1]) { const x = RIVER.x + e * (RIVER.half + 6); c.moveTo(x, NORTH); c.lineTo(x, SOUTH) }
  pen('#9b7c5b', 1.8)
  c.fillStyle = WATER; c.fillRect(RIVER.x - RIVER.half, NORTH, RIVER.half * 2, SOUTH - NORTH)
  c.fillStyle = 'rgba(199,239,234,.38)'
  c.fillRect(RIVER.x - RIVER.half, NORTH, 3.2, SOUTH - NORTH)
  c.fillRect(RIVER.x + RIVER.half - 3.2, NORTH, 3.2, SOUTH - NORTH)
  c.fillStyle = 'rgba(42,147,166,.18)'; c.fillRect(RIVER.x - 9, NORTH, 18, SOUTH - NORTH)
  c.beginPath()
  for (const x of [RIVER.x - RIVER.half, RIVER.x + RIVER.half]) { c.moveTo(x, NORTH); c.lineTo(x, SOUTH) }
  pen('#1e5f73', 2.8)
  c.beginPath()
  for (let j = 0; j < 52; j++) for (let k = 0; k < 4; k++) {
    const x = RIVER.x - 21 + k * 11 + ((j * 7 + k * 5) % 5) - 2, z = NORTH + 12 + j * 17.8, w = 4.2 + (j + k) % 3
    c.moveTo(x, z); c.quadraticCurveTo(x + w * .5, z - 2.2, x + w, z)
    c.quadraticCurveTo(x + w * 1.5, z - 2.2, x + w * 2, z)
  }
  pen('#b9eae4', 1.8)
  // Pine Park: mown lawn, ornamental pond and Heron Island.
  rrect(c, PINE.x, PINE.z, PINE.w, PINE.d, PINE.r); paint('#a8c986', '#57815c', 3.4)
  rrect(c, PINE.x + 6, PINE.z + 6, PINE.w - 12, PINE.d - 12, 7); pen('rgba(229,241,199,.55)', 2)
  c.beginPath(); c.ellipse(POND.x, POND.z, POND.w + 2, POND.d + 2, 0, 0, TAU); paint(BANK)
  c.beginPath(); c.ellipse(POND.x, POND.z, POND.w, POND.d, 0, 0, TAU); paint('#58b9c6', '#1e5f73', 2.6)
  c.beginPath(); c.ellipse(POND.x - 1, POND.z, 4.85, 2.6, 0, 0, TAU); paint('#79aa6d', '#376c53', 1.6)
  c.beginPath(); c.moveTo(852, -22); c.quadraticCurveTo(855, -24, 858, -22)
  c.moveTo(855, -13); c.quadraticCurveTo(858, -15, 861, -13); pen('#b9eae4', 1.5)
  // School playing field and the formal Rose Circle lawn.
  rrect(c, PITCH.x + 2, PITCH.z + 2, PITCH.w - 4, PITCH.d - 4, PITCH.r); paint('#b0ce8c', '#6c9469', 2.6)
  c.beginPath()
  for (let x = PITCH.x + 10; x < PITCH.x + PITCH.w - 6; x += 10) { c.moveTo(x, PITCH.z + 5); c.lineTo(x, PITCH.z + PITCH.d - 5) }
  pen('rgba(232,242,205,.45)', 4.5)
  c.beginPath(); c.arc(GARDEN.x, GARDEN.z, GARDEN.radius - 4, 0, TAU); paint('#a8c986', '#57815c', 3.4)
  c.beginPath(); c.arc(GARDEN.x, GARDEN.z, 7.49, 0, TAU); paint('#e7d2aa', '#9b825f', 1.8)
  const spokes = new Path2D()
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, u = Math.sin(a), v = Math.cos(a)
    spokes.moveTo(GARDEN.x + u * 6.4, GARDEN.z + v * 6.4); spokes.lineTo(GARDEN.x + u * 17.2, GARDEN.z + v * 17.2)
  }
  pen('rgba(28,36,68,.28)', 4.2, spokes); pen('#f4e1ba', 2.4, spokes)
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + Math.PI / 8, x = GARDEN.x + Math.sin(a) * 11.5, z = GARDEN.z + Math.cos(a) * 11.5
    c.moveTo(x + 1.7, z); c.arc(x, z, 1.7, 0, TAU)
  }
  c.fillStyle = '#c85f78'; c.fill()
  c.beginPath(); c.arc(GARDEN.x, GARDEN.z, 1.6, 0, TAU); paint(WATER, PAPER, 1.3)
  // The Cascade Range: sample the real terrain into paper-atlas height bands.
  const S = 13, cols = Math.ceil((EAST - WEST) / S) + 1, rows = Math.ceil((SOUTH - NORTH) / S) + 1
  const heights = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++)
    heights[j * cols + i] = terrain(Math.min(EAST - .01, WEST + i * S), Math.min(SOUTH - .01, NORTH + j * S))
  const tones = ['#b8cc99', '#abc48f', '#9cb986', '#8fa98b', '#879c95', '#9aa3a9', '#f6f2e7']
  const bands = tones.map(() => new Path2D())
  const tri = (ax: number, az: number, av: number, bx: number, bz: number, bv: number, cx: number, cz: number, cv: number): void => {
    if (Math.max(av, bv, cv) < .7) return
    const h = (av + bv + cv) / 3, slope = (Math.max(av, bv, cv) - Math.min(av, bv, cv)) / S
    const p = bands[h > 43 + 2.2 * slope ? 6 : h > 37 ? 5 : h > 29 ? 4 : h > 21 ? 3 : h > 13 ? 2 : h > 6 ? 1 : 0]!
    p.moveTo(ax, az); p.lineTo(bx, bz); p.lineTo(cx, cz); p.closePath()
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const x = WEST + i * S, z = NORTH + j * S, x2 = Math.min(EAST, x + S), z2 = Math.min(SOUTH, z + S), k = j * cols + i
    const a = heights[k]!, b = heights[k + 1]!, d = heights[k + cols]!, e = heights[k + cols + 1]!
    tri(x, z, a, x2, z, b, x, z2, d); tri(x2, z, b, x2, z2, e, x, z2, d)
  }
  for (let k = 0; k < tones.length; k++) { c.fillStyle = tones[k]!; c.fill(bands[k]!) }
  for (const lev of [10, 20, 30, 38, 46]) {
    c.beginPath()
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const k = j * cols + i, a = heights[k]!, b = heights[k + 1]!, d = heights[k + cols]!, e = heights[k + cols + 1]!
      if (Math.min(a, b, d, e) >= lev || Math.max(a, b, d, e) < lev) continue
      const x = WEST + i * S, z = NORTH + j * S, w = Math.min(S, EAST - x), h = Math.min(S, SOUTH - z), pts: [number, number][] = []
      if ((a < lev) !== (b < lev)) pts.push([x + (lev - a) / (b - a) * w, z])
      if ((b < lev) !== (e < lev)) pts.push([x + w, z + (lev - b) / (e - b) * h])
      if ((d < lev) !== (e < lev)) pts.push([x + (lev - d) / (e - d) * w, z + h])
      if ((a < lev) !== (d < lev)) pts.push([x, z + (lev - a) / (d - a) * h])
      if (pts.length > 1) { c.moveTo(pts[0]![0], pts[0]![1]); c.lineTo(pts[1]![0], pts[1]![1]) }
      if (pts.length === 4) { c.moveTo(pts[2]![0], pts[2]![1]); c.lineTo(pts[3]![0], pts[3]![1]) }
    }
    pen('rgba(28,36,68,.36)', 1.5)
  }
  // Exposed crag ribs and snow shoulders on Clod Peak.
  c.beginPath()
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9 + .2, r = 7 + (i % 3) * 2.4, ex = summit.x + Math.cos(a + .08) * r, ez = summit.z + Math.sin(a + .08) * r
    if (terrain(ex, ez) < 36) continue
    c.moveTo(summit.x + Math.cos(a) * 3.4, summit.z + Math.sin(a) * 3.4)
    c.quadraticCurveTo(summit.x + Math.cos(a + .22) * r * .65, summit.z + Math.sin(a + .22) * r * .65, ex, ez)
  }
  pen('rgba(28,36,68,.5)', 1.9)
  // A handful of inked fir groves frame the north, south and eastern foothills.
  const fir = (x: number, z: number, s: number): void => {
    const w = 5.6 * s, h = 18 * s
    c.beginPath(); c.moveTo(x, z - h * .62)
    c.lineTo(x + w * .52, z - h * .05); c.lineTo(x + w * .2, z - h * .09); c.lineTo(x + w * .76, z + h * .26)
    c.lineTo(x + w * .25, z + h * .22); c.lineTo(x + w * .9, z + h * .58); c.lineTo(x - w * .9, z + h * .58)
    c.lineTo(x - w * .25, z + h * .22); c.lineTo(x - w * .76, z + h * .26); c.lineTo(x - w * .2, z - h * .09)
    c.lineTo(x - w * .52, z - h * .05); c.closePath(); paint('#2f7056', INK, 1.9)
    c.beginPath(); c.moveTo(x - .2 * s, z - h * .4); c.lineTo(x - w * .34, z - h * .1)
    c.lineTo(x - w * .04, z - h * .16); c.closePath(); c.fillStyle = '#69a078'; c.fill()
  }
  const groves = [[404, -350, 1], [806, -356, .95], [466, 330, .98], [872, 326, 1.04], [1138, -184, 1.02], [1136, 184, .97]] as const
  for (const [gx, gz, k] of groves) for (const [ox, oz, s] of [[-8, 3, .8], [.5, -5, 1.1], [9, 4, .88]] as const) fir(gx + ox * k, gz + oz * k, s * k)
  // The long woodland walk, its side paths and the switchback ascent.
  const walk = new Path2D(), climb = new Path2D()
  for (const route of promenades) {
    walk.moveTo(route[0]![0], route[0]![1])
    for (let i = 1; i < route.length; i++) { const p = route[i]!; walk.lineTo(p[0], p[1]) }
  }
  pen('rgba(28,36,68,.66)', 3.8, walk); pen('#f4dfb8', 2.3, walk)
  climb.moveTo(ascent[0][0], ascent[0][1])
  for (let i = 1; i < ascent.length; i++) { const p = ascent[i]!; climb.lineTo(p[0], p[1]) }
  pen('rgba(28,36,68,.88)', 4.7, climb); pen('#f7e5bd', 2.9, climb); pen('#d45b2b', 1.25, climb, [3, 4.4])
  c.restore()
}
