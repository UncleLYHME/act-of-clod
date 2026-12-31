import { gap, type Point } from '../world/city/blocks.ts'
import { STANDS } from '../world/ices/bays.ts'
import { PICKUPS } from '../world/taxi/ranks.ts'
import { names, type Section } from '../game/city-index.ts'
import type { Destination, Guide } from '../game/guide.ts'
import { colour } from './city-base.ts'
import { ink, mark } from './pictograms.ts'
import { railPoint } from './route-ink.ts'

const INK = '#1c2444', PAPER = '#fff4d7', GOLD = '#ffd447'
type Canvas = CanvasRenderingContext2D
export interface Pin { stop: Destination; x: number; y: number; size: number; u: number; v: number }

export interface View extends Point {
  w: number; h: number; scale: number
}

export function project(f: View, p: Point) {
  return { x: f.w / 2 + (p.x - f.x) * f.scale, y: f.h / 2 + (p.z - f.z) * f.scale }
}

const circular = (c: Canvas, x: number, y: number, radius: number, fill: string, edge: string, w: number) => {
  c.beginPath()
  c.arc(x, y, radius, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
  c.lineWidth = w
  c.strokeStyle = edge
  c.stroke()
}

/** The same measured pin positions drive the mouse and the drawing.
 * Spread tight groups around their true positions with short leaders. */
export function pins(f: View, g: Guide, rows: Destination[], tab: Section, searching: boolean): Pin[] {
  const marks: Pin[] = [], here = project(f, g.at)
  const r = f.w < 260 || f.h < 180 ? 7.45 : f.w < 420 || f.h < 260 ? 9.1 : 11.4
  const train = tab === 'Trains' && !searching
  for (const stop of rows) {
    const platform = 'platform' in stop ? stop.platform : undefined
    const room = 'listing' in stop ? stop.listing?.room : undefined
    const building = room && (tab === 'Buildings' || searching)
    const point = platform && train ? railPoint(platform.line, platform.stop) : building ? room : g.door(stop)
    const { x: u, y: v } = project(f, point)
    if (u < -r || v < -r || u > f.w + r || v > f.h + r) continue
    const size = train ? 5 : building && rows.length > 20 ? 0 : r
    let x = u, y = v
    if (size && !train) {
      place: for (let t = 0; t <= 3; ++t) for (let k = 0; k < (t ? 12 : 1); ++k) {
        const a = u + Math.sin(k * Math.PI / 6) * t * (r * 2 + 3)
        const b = v - Math.cos(k * Math.PI / 6) * t * (r * 2 + 3)
        if (a < r + 1 || b < r + 1 || a > f.w - r - 1 || b > f.h - r - 1) continue
        if (Math.hypot(a - here.x, b - here.y) < r + 12) continue
        if (marks.every(p => !p.size || Math.hypot(p.x - a, p.y - b) >= r * 2 + 2)) {
          x = a; y = b; break place
        }
      }
    }
    marks.push({ stop, x, y, size, u, v })
  }
  return marks
}

export function hitPin(marks: Pin[], f: View, x: number, y: number) {
  let winner: Destination | undefined, nearest = Infinity
  for (const m of marks) {
    const at = Math.hypot(m.x - x, m.y - y)
    if (m.size && at <= Math.max(12, m.size + 2) && at < nearest) {
      winner = m.stop
      nearest = at
    }
  }
  // Pins take priority wherever we put them. At street scale a visible
  // roof or its doorway works too, including a single search result.
  if (winner || f.scale < .9) return winner
  const a = f.x + (x - f.w / 2) / f.scale, b = f.z + (y - f.h / 2) / f.scale
  for (const { stop } of marks) {
    if (!('listing' in stop) || !stop.listing) continue
    const room = stop.listing.room
    const d = Math.min(gap(room, a, b), Math.hypot(a - stop.front.x, b - stop.front.z) - .7)
    if (d * f.scale < 2 && d < nearest) { winner = stop; nearest = d }
  }
  return winner
}

/** Small coloured stops give the extent of a round. Only its job pin
 * starts the trip, so a red postbox can't change the collection order. */
export function jobDots(c: Canvas, g: Guide, f: View) {
  const { post } = g.town.districts
  for (const [symbol, stops] of [['post', post.boxes], ['ices', STANDS], ['taxi', PICKUPS]] as const) {
    for (const stop of stops) {
      const { x, y } = project(f, stop.aim)
      circular(c, x, y, 3.35, ink(symbol), PAPER, 1.35)
    }
  }
}

export function drawPins(c: Canvas, marks: Pin[], g: Guide, lit?: Destination) {
  for (const { x, y, u, v } of marks) {
    if (x === u && y === v) continue
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.lineWidth = 2.3
    c.strokeStyle = PAPER
    c.stroke()
    c.lineWidth = 1.2
    c.strokeStyle = INK
    c.stroke()
    circular(c, u, v, 2.1, PAPER, INK, 1)
  }
  for (const { stop: a, x, y, size: r } of marks) {
    if (r <= 5) continue
    const selected = g.target === a
    const shade = !g.available(a) ? '#696965' : 'icon' in a ? colour(a) : ink(names(a))
    if (a === lit) circular(c, x, y, r + 3, '#d33636', INK, 1.2)
    else circular(c, x, y + .8, r + 1.1, INK, INK, 1)
    circular(c, x, y, r, selected ? GOLD : shade, selected ? INK : PAPER, 1.25)
    mark(c, names(a), x, y, r * .78, selected ? INK : PAPER)
  }
}

export function caption(c: Canvas, f: View, marks: Pin[], g: Guide, lit: Destination) {
  const gpos = project(f, g.door(lit)), selected = marks.find(m => m.stop === lit)
  const { x, y } = selected ?? gpos
  if (x < -8 || y < -8 || x > f.w + 8 || y > f.h + 8) return
  const r = selected?.size ?? 0
  if (r <= 5) circular(c, x, y, 6.1, GOLD, INK, 2.1)
  const label = lit.name
  c.font = '900 13px "Nunito Variable", sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const w = Math.min(c.measureText(label).width + 18, f.w - 12)
  const u = Math.max(5 + w / 2, Math.min(f.w - 5 - w / 2, x))
  const v = y < 35 + r ? y + Math.max(r, 6) + 18 : y - Math.max(r, 6) - 18
  c.fillStyle = INK
  c.strokeStyle = PAPER
  c.lineWidth = 1.6
  c.beginPath()
  c.roundRect(u - w / 2, v - 12, w, 24, 6)
  c.fill()
  c.stroke()
  c.fillStyle = PAPER
  c.fillText(label, u, v + .5, w - 12)
}

export function player(c: Canvas, f: View, g: Guide) {
  const { x, y } = project(f, g.at)
  c.save()
  c.translate(x, y)
  c.rotate(g.heading)
  const arrow = new Path2D('M0 -10L7 7 0 4 -7 7Z')
  c.strokeStyle = INK
  c.lineWidth = 5
  c.stroke(arrow)
  c.fillStyle = '#ce382c'
  c.fill(arrow)
  c.lineWidth = 2
  c.strokeStyle = PAPER
  c.stroke(arrow)
  c.restore()
}
