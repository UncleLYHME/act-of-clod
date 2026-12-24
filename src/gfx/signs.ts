import * as THREE from 'three'

export interface SignStyle {
  bg: string
  ink: string
  font?: 'display' | 'form'
  border?: string
  /** Texture pixels per metre. */
  res?: number
}

/** Every board in town is painted on the same few sheets, so that they can all be drawn in one go. */
const LONG = 2048, HIGH = 512, GAP = 8
interface Sheet { g: CanvasRenderingContext2D; map: THREE.CanvasTexture; material: THREE.MeshStandardMaterial; /** Rows of boards: how high, and how far along they are filled. */ rows: { y: number; h: number; x: number }[] }
const sheets: Sheet[] = []

function sheet(): Sheet {
  const c = Object.assign(document.createElement('canvas'), { width: LONG, height: HIGH }), g = c.getContext('2d')
  if (!g) throw new Error('2D canvas is unavailable')
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return { g, map, material: new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), rows: [] }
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
export function notice(lines: readonly string[], w: number, h: number, style: SignStyle): { face: (from?: number, to?: number) => THREE.Mesh; write: (lines: readonly string[]) => void } {
  const res = style.res ?? 96, wide = Math.min(LONG - GAP * 2, Math.round(w * res)), high = Math.min(HIGH - GAP * 2, Math.round(h * res)), { on, x, y } = room(wide, high), { g, map, material } = on
  const write = (text: readonly string[]): void => {
    g.save()
    // its own colour goes a little over the edge, or from far away the neighbours show
    g.beginPath()
    g.rect(x - GAP, y - GAP, wide + GAP * 2, high + GAP * 2)
    g.clip()
    g.fillStyle = style.border ?? style.bg
    g.fillRect(x - GAP, y - GAP, wide + GAP * 2, high + GAP * 2)
    g.translate(x, y)
    paint(g, wide, high, text, style)
    g.restore()
    map.needsUpdate = true
  }
  write(lines)
  const face = (from = 0, to = 1): THREE.Mesh => {
    const plane = new THREE.PlaneGeometry(w * (to - from), h), uv = plane.getAttribute('uv'), { width: W, height: H } = g.canvas
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + (from + uv.getX(i) * (to - from)) * wide) / W, 1 - (y + (1 - uv.getY(i)) * high) / H)
    const m = new THREE.Mesh(plane, material)
    m.receiveShadow = true
    return m
  }
  return { face, write }
}

function paint(g: CanvasRenderingContext2D, wide: number, high: number, lines: readonly string[], style: SignStyle): void {
  g.fillStyle = style.bg
  g.fillRect(0, 0, wide, high)
  if (style.border) {
    const t = Math.min(wide, high) * 0.06
    g.strokeStyle = style.border
    g.lineWidth = t
    g.strokeRect(t, t, wide - t * 2, high - t * 2)
  }
  g.fillStyle = style.ink
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  // the same as in style.css, for when the font never came
  const family = style.font === 'form' ? '"Courier Prime", "Courier New", monospace' : '"Bowlby One", "Arial Black", sans-serif'
  const row = (high * 0.78) / lines.length
  lines.forEach((line, i) => {
    let size = row * 0.82
    g.font = `${size}px ${family}`
    const long = g.measureText(line).width
    if (long > wide * 0.86) size *= (wide * 0.86) / long
    g.font = `${size}px ${family}`
    g.fillText(line, wide / 2, high * 0.11 + row * (i + 0.54))
  })
}
