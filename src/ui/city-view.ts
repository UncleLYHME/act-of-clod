import { clamp } from '../core/math.ts'
import type { Section } from '../game/city-index.ts'
import type { Trail } from '../game/directions.ts'
import type { Destination, Guide } from '../game/guide.ts'
import type { Point } from '../game/survey.ts'
import { rim, SIDES } from '../world/city/extent.ts'
import { directions, townInk } from './atlas.ts'
import { blocksInk } from './blocks-ink.ts'
import { cityBase } from './city-base.ts'
import { lettering } from './street-names.ts'
import { caption, drawPins, hitPin, jobDots, pins, player, project, type View } from './city-pins.ts'
import { railInk } from './route-ink.ts'

const INK = '#1c2444', PAPER = '#fff4d7'
const labels = [
  [0, -128, 'OLD TOWN'], [319, -219, 'PORT EXCESS'], [534, -134, 'SANDY EXCHANGE'],
  [851, -252, 'FLANDERS HEIGHTS'], [431, 70, 'GRAND AVENUE'],
  [679, 134, 'LADD’S GARDENS'], [952, 46, 'PINE PARK'], [1173, 169, 'EAST WOODS'],
] as const

function districts(c: CanvasRenderingContext2D, f: View, marks: ReturnType<typeof pins>) {
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 ' + (f.w > 550 ? 11 : 9) + 'px "Nunito Variable", sans-serif'
  c.lineWidth = 3
  c.strokeStyle = PAPER
  c.fillStyle = '#255148'
  for (const [a, b, text] of labels) {
    const { x, y } = project(f, { x: a, z: b }), r = c.measureText(text).width / 2 + 3
    if (x - r < 0 || x + r > f.w || y < 8 || y + 8 > f.h) continue
    if (marks.some(m => Math.abs(m.x - x) < r + m.size && Math.abs(m.y - y) < 8 + m.size)) continue
    c.strokeText(text, x, y)
    c.fillText(text, x, y)
  }
  c.restore()
}

function scaleBar(c: CanvasRenderingContext2D, f: View) {
  c.save()
  c.translate(f.w - 12, 12)
  c.font = '900 11px "Nunito Variable", sans-serif'
  c.textAlign = 'right'
  c.textBaseline = 'middle'
  c.strokeStyle = PAPER
  c.lineWidth = 3.3
  c.fillStyle = INK
  const m = [500, 200, 100, 50, 25, 10, 5].find(n => n * f.scale < 96) ?? 5
  c.strokeText(m + ' m', 0, 3)
  c.fillText(m + ' m', 0, 3)
  const d = f.scale * m
  c.beginPath()
  c.moveTo(-d, 9); c.lineTo(-d, 13); c.lineTo(0, 13); c.lineTo(0, 9)
  c.lineWidth = 4.5; c.stroke()
  c.strokeStyle = INK; c.lineWidth = 2; c.stroke()
  c.restore()
}

/** CSS pixels keep a train button and its hit area the same size across
 * device pixel ratios. A second finger or a mouse wheel zooms at the cursor. */
export class CityView {
  readonly canvas: HTMLCanvasElement
  private readonly g: Guide
  private readonly f: View = { w: 1, h: 1, scale: 1, x: 600, z: -20 }
  private factor = 1
  private close = false
  private marks: ReturnType<typeof pins> = []
  private tab: Section = 'Explore'
  private searching = false
  private rows: Destination[] = []
  private lit?: Destination
  private trail: Trail | null = null
  private readonly hands = new Map<number, { x: number; y: number }>()
  private moved = false

  constructor(canvas: HTMLCanvasElement, g: Guide, light: (a?: Destination) => void, set: (a: Destination) => void) {
    this.canvas = canvas
    this.g = g
    const relative = (e: MouseEvent) => {
      const b = canvas.getBoundingClientRect()
      return { x: (e.clientX - b.left) * canvas.offsetWidth / b.width - canvas.clientLeft,
        y: (e.clientY - b.top) * canvas.offsetHeight / b.height - canvas.clientTop }
    }
    const hit = (e: PointerEvent) => {
      const p = relative(e)
      return hitPin(this.marks, this.f, p.x, p.y)
    }
    const span = () => {
      const [a, b] = this.hands.values()
      return a && b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 0
    }
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0 || this.hands.size >= 2) return
      this.moved = this.hands.size > 0
      this.hands.set(e.pointerId, relative(e))
      canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove', e => {
      const old = this.hands.get(e.pointerId)
      if (!old) {
        if (e.pointerType === 'mouse' && !this.hands.size) {
          const over = hit(e)
          canvas.style.cursor = over ? 'pointer' : 'grab'
          light(over)
        }
        return
      }
      const p = relative(e), before = span()
      if (!this.moved && Math.hypot(p.x - old.x, p.y - old.y) < 5) return
      if (!this.moved) light()
      this.moved = true
      this.hands.set(e.pointerId, p)
      if (before) {
        const [a, b] = [...this.hands.values()]
        this.zoom(span() / before, (a!.x + b!.x) / 2, (a!.y + b!.y) / 2)
      } else {
        this.f.x -= (p.x - old.x) / this.f.scale
        this.f.z -= (p.y - old.y) / this.f.scale
        this.draw()
      }
    })
    canvas.addEventListener('pointerup', e => {
      if (!this.hands.delete(e.pointerId) || this.moved) return
      const over = hit(e)
      if (over) set(over)
      else {
        const p = relative(e)
        this.zoom(1.8, p.x, p.y)
      }
    })
    canvas.addEventListener('lostpointercapture', e => this.hands.delete(e.pointerId))
    canvas.addEventListener('pointerleave', () => { if (!this.hands.size) light() })
    canvas.addEventListener('wheel', e => {
      e.preventDefault()
      const p = relative(e)
      this.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -140, 140) * .0035), p.x, p.y)
    }, { passive: false })
    new ResizeObserver((_, o) => {
      if (!canvas.isConnected) return o.disconnect()
      const { f } = this
      f.w = canvas.clientWidth
      f.h = canvas.clientHeight
      const dpr = Math.min(3, Math.max(1.5, devicePixelRatio * canvas.getBoundingClientRect().width / canvas.offsetWidth))
      canvas.width = Math.round(f.w * dpr)
      canvas.height = Math.round(f.h * dpr)
      if (this.close) this.factor = this.detail
      this.draw()
    }).observe(canvas)
  }

  show(tab: Section, rows: Destination[], searching: boolean) {
    this.rows = rows
    this.tab = tab
    this.searching = searching
    const chosen = this.g.target
    const nearest = chosen && rows.includes(chosen) ? chosen : rows[0]
    if (nearest && (searching && rows.length <= 4 || tab === 'Buildings' && !searching)) {
      this.centre(this.g.door(nearest), this.detail, true)
    } else this.home()
  }

  private get fit() { return Math.min(this.f.w / 1535, this.f.h / 982) }
  private get detail() { return Math.max(6, 2.65 / this.fit) }

  private centre(p: Point, zoom: number, close = false) {
    this.close = close
    this.factor = zoom
    this.f.x = p.x
    this.f.z = p.z
    this.draw()
  }

  home() {
    const train = !this.searching && this.tab === 'Trains'
    this.centre(train ? { x: 568, z: -14 } : { x: 600, z: -20 }, train ? 1.37 : 1)
  }

  here() { this.centre(this.g.at, this.detail, true) }

  zoom(r: number, x = this.f.w / 2, y = this.f.h / 2) {
    const { f, factor } = this
    this.close = false
    this.factor = clamp(factor * r, 1, Math.max(24, 8 / this.fit))
    if (this.factor === 1) { this.centre({ x: 600, z: -20 }, 1); return }
    const k = (1 - factor / this.factor) / f.scale
    f.x += (x - f.w / 2) * k
    f.z += (y - f.h / 2) * k
    this.draw()
  }

  preview(lit: Destination | undefined, trail: Trail | null, reveal: boolean) {
    this.lit = lit
    this.trail = trail
    if (lit && reveal && this.f.w > 1) {
      const end = this.g.door(lit)
      const p = project(this.f, end)
      if (p.x < 6 || p.x > this.f.w - 6 || p.y < 6 || p.y > this.f.h - 6) {
        this.f.x = end.x; this.f.z = end.z
      }
    }
    this.draw()
  }

  private draw() {
    const { canvas, f, g, lit, tab, searching } = this
    if (f.w < 2 || f.h < 2) return
    const c = canvas.getContext('2d')
    if (!c) return
    f.scale = this.fit * this.factor
    const dx = Math.max(0, 754 - f.w / (2 * f.scale)), dz = Math.max(0, 492 - f.h / (2 * f.scale))
    f.x = clamp(f.x, 600 - dx, 600 + dx)
    f.z = clamp(f.z, -20 - dz, -20 + dz)
    c.setTransform(canvas.width / f.w, 0, 0, canvas.height / f.h, 0, 0)
    c.lineJoin = c.lineCap = 'round'
    c.fillStyle = '#ede0bd'
    c.fillRect(0, 0, f.w, f.h)
    c.fillStyle = '#dcccaa'
    for (let x = 5; x < f.w; x += 14) for (let y = 5; y < f.h; y += 14) c.fillRect(x, y, 1.4, 1.4)
    c.save()
    c.translate(f.w / 2, f.h / 2)
    c.scale(f.scale, f.scale)
    c.translate(-f.x, -f.z)
    c.beginPath()
    for (let i = 0; i < SIDES; ++i) {
      const p = rim(i, 1)
      c.lineTo(p.x, p.z)
    }
    c.closePath()
    c.fillStyle = '#c0d5a2'
    c.fill()
    c.strokeStyle = '#678359'
    c.lineWidth = 3 / f.scale
    c.stroke()
    c.clip()
    if (f.x - f.w / (2 * f.scale) < 145) townInk(c, g, 'city')
    cityBase(c)
    if (f.scale >= 1.4) blocksInk(c, { x: f.x, z: f.z, w: f.w / (2 * f.scale), h: f.h / (2 * f.scale) })
    const focus = lit ?? g.target
    const rail = this.trail?.rail
    const transit = tab === 'Trains' && !searching
    if (transit || rail) railInk(c, f.scale, false, g.town.east.transit.trains, rail,
      transit ? { except: focus?.name } : undefined)
    directions(c, g, 1.78 / f.scale, this.trail)
    c.restore()
    this.marks = pins(f, g, this.rows, tab, searching)
    if (!transit) lettering(c, f, this.marks, searching)
    if (!searching && tab === 'Jobs') jobDots(c, g, f)
    if (!searching && !transit && tab !== 'Buildings' && this.factor < 4.5) districts(c, f, this.marks)
    drawPins(c, this.marks, g, lit)
    player(c, f, g)
    if (focus) caption(c, f, this.marks, g, focus)
    if (f.w >= 305 && f.h >= 200 && !this.marks.some(m => m.size && m.x > f.w - 120 && m.y < 36))
      scaleBar(c, f)
  }
}
