import * as THREE from 'three'
import { gild, type Trade } from './emblems.ts'

export interface SignStyle {
  bg: string
  ink: string
  trade?: Trade
  font?: 'display' | 'form'
  border?: string
  /** Texture pixels per metre. */
  res?: number
  /** An enamel light box with the same lettering at night. */
  backlit?: boolean
}

interface Roll { next: readonly string[]; progress: number }
export type WriteSign = (lines: readonly string[], roll?: Roll) => void

/** Every board in town is painted on the same few sheets, so that they can all be drawn in one go. */
const LONG = 2048, HIGH = 512, GAP = 8
interface Sheet {
  data: Uint8Array
  map: THREE.DataTexture
  sent: boolean
  dirty: Set<THREE.Box2>
  material: THREE.MeshStandardMaterial
  lit?: THREE.MeshStandardMaterial
  /** Rows of boards, how high and how far along they are filled. */
  rows: { y: number; h: number; x: number }[]
}
const sheets: Sheet[] = []

// Share one work surface. A station board flipping one letter used to read
// a whole atlas back from the graphics card, then send it straight back.
let brush: CanvasRenderingContext2D | null = null
function drawing(): CanvasRenderingContext2D {
  if (brush) return brush
  const c = Object.assign(document.createElement('canvas'), { width: LONG, height: HIGH })
  brush = c.getContext('2d', { willReadFrequently: true })
  if (!brush) throw new Error('2D canvas is unavailable')
  return brush
}
function sheet(): Sheet {
  const data = new Uint8Array(LONG * HIGH * 4), map = new THREE.DataTexture(data, LONG, HIGH)
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const made: Sheet = { data, map, sent: false, dirty: new Set(), material: new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), rows: [] }
  map.onUpdate = () => { made.sent = true; made.dirty.clear() }
  // Three sends a DataTexture update range one scanline at a time.
  // A CPU-only source sharing the same bytes lets it copy a rectangle
  // directly, then rebuild the mipmaps once for the whole sheet.
  const ink = new THREE.DataTexture(data, LONG, HIGH)
  made.material.onBeforeRender = renderer => {
    const { dirty } = made
    if (!dirty.size) return
    let left = dirty.size
    try {
      for (const region of dirty) {
        map.mipmapsAutoUpdate = --left === 0
        renderer.copyTextureToTexture(ink, map, region, region.min)
      }
      dirty.clear()
    } finally { map.mipmapsAutoUpdate = true }
  }
  return made
}
interface Place { on: Sheet; x: number; y: number }
/** Somewhere for a board of this size. */
function room(w: number, h: number): Place {
  const W = w + GAP * 2, H = h + GAP * 2
  for (const on of sheets) {
    const row = on.rows.find((r) => r.h >= H && r.h <= H * 1.5 && r.x + W <= LONG), last = on.rows.at(-1), y = last ? last.y + last.h : 0
    if (!row && y + H > HIGH) continue
    const r = row ?? { y, h: H, x: 0 }
    if (!row) on.rows.push(r)
    r.x += W
    return { on, x: r.x - W + GAP, y: r.y + GAP }
  }
  sheets.push(sheet())
  return room(w, h)
}

/** A painted board. Text shrinks to fit, one line per array entry. */
export function sign(lines: readonly string[], w: number, h: number, style: SignStyle): THREE.Mesh {
  // telephone boxes all say the same
  const key = JSON.stringify([lines, w, h, style]), one = copies.get(key) ?? notice(lines, w, h, style)
  copies.set(key, one)
  return one.face()
}
const copies = new Map<string, ReturnType<typeof notice>>()

/** The same, but it can be painted over, and `face` can be asked for only part of it, from left to right. */
export function notice(lines: readonly string[], w: number, h: number, style: SignStyle): { face: (from?: number, to?: number) => THREE.Mesh; write: WriteSign } {
  const res = style.res ?? 96, wide = Math.min(LONG - GAP * 2, Math.round(w * res)), high = Math.min(HIGH - GAP * 2, Math.round(h * res)), { on, x, y } = room(wide, high), { map, material } = on
  const width = wide + 2 * GAP, height = high + 2 * GAP
  const region = new THREE.Box2(new THREE.Vector2(x - GAP, HIGH - y - high - GAP), new THREE.Vector2(x + wide + GAP, HIGH - y + GAP))
  const write: WriteSign = (text, roll) => {
    const g = drawing()
    g.save()
    // its own colour goes a little over the edge, or from far away the neighbours show
    g.fillStyle = style.border ?? style.bg
    g.fillRect(0, 0, width, height)
    g.translate(GAP, GAP)
    paint(g, wide, high, text, style, roll)
    g.restore()
    const ink = g.getImageData(0, 0, width, height).data
    // There may be several changes before a sheet is next visible.
    if (on.sent) on.dirty.add(region)
    else map.needsUpdate = true
    for (let row = 0; row < height; row++) {
      const start = ((HIGH - 1 - y + GAP - row) * LONG + x - GAP) * 4
      on.data.set(ink.subarray(row * width * 4, (row + 1) * width * 4), start)
    }
  }
  write(lines)
  if (style.backlit && !on.lit) {
    on.lit = on.material.clone()
    on.lit.emissiveMap = on.map
    on.lit.emissive.setHex(0xffc975)
    on.lit.emissiveIntensity = .56
    on.lit.onBeforeRender = on.material.onBeforeRender
  }
  const face = (from = 0, to = 1): THREE.Mesh => {
    const plane = new THREE.PlaneGeometry(w * (to - from), h), uv = plane.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + (from + uv.getX(i) * (to - from)) * wide) / LONG, 1 - (y + (1 - uv.getY(i)) * high) / HIGH)
    const m = new THREE.Mesh(plane, style.backlit ? on.lit : material)
    m.receiveShadow = true
    return m
  }
  return { face, write }
}

function paint(g: CanvasRenderingContext2D, wide: number, high: number, lines: readonly string[], style: SignStyle, roll?: Roll): void {
  g.fillStyle = style.bg
  g.fillRect(0, 0, wide, high)
  if (style.border) {
    const t = Math.min(wide, high) * 0.06
    g.strokeStyle = style.border
    g.lineWidth = t
    g.strokeRect(t, t, wide - t * 2, high - t * 2)
  }
  if (!roll) return lettering(g, wide, high, lines, style)
  // A pair of printed faces turn together inside a fixed frame. Keep
  // words intact even in the middle of a slow-motion replay.
  const t = THREE.MathUtils.smoothstep(roll.progress, 0, 1)
  const inset = style.border ? high * .09 : 0
  const edge = inset + (high - 2 * inset) * t
  const face = (text: readonly string[], top: number, scale: number, shade: number) => {
    g.save()
    g.translate(0, top - inset * scale)
    g.scale(1, scale)
    lettering(g, wide, high, text, style)
    g.restore()
    g.fillStyle = `rgba(24,16,38,${shade})`
    g.fillRect(inset, top, wide - 2 * inset, (high - 2 * inset) * scale)
  }
  face(roll.next, inset, t, .32 * (1 - t))
  face(lines, edge, 1 - t, .52 * t)
  g.fillStyle = '#1c1a33aa'
  g.fillRect(inset, edge, wide - 2 * inset, Math.max(1, high * .012))
  g.fillStyle = '#fff6da99'
  g.fillRect(inset, edge - high * .007, wide - 2 * inset, high * .007)
}

function lettering(g: CanvasRenderingContext2D, wide: number, high: number, lines: readonly string[], style: SignStyle): void {
  g.fillStyle = style.ink
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  // the same as in style.css, for when the font never came
  const family = style.font === 'form' ? '"Courier Prime", "Courier New", monospace' : '"Bowlby One", "Arial Black", sans-serif'
  const row = (high * 0.78) / lines.length
  const shop = lines.length === 1 && style.trade
  if (shop) g.letterSpacing = `${Math.round(high * .042)}px`
  lines.forEach((line, i) => {
    let size = row * (shop ? .94 : .82)
    g.font = `${size}px ${family}`
    const long = g.measureText(line).width
    const limit = shop ? wide - high * 3.42 : wide * .86
    if (long > limit) size *= limit / long
    g.font = `${size}px ${family}`
    let baseline = high * .11 + row * (i + .54)
    if (shop) {
      gild(g, shop, wide, high, g.measureText(line).width)
      g.shadowColor = '#130b20ab'
      g.shadowOffsetY = Math.ceil(high * .037)
      const cap = g.measureText('H')
      baseline = (high + cap.actualBoundingBoxAscent - cap.actualBoundingBoxDescent) / 2
    }
    g.fillText(line, wide / 2, baseline)
  })
}
