import { clamp } from '../core/math.ts'
import { STREETS } from '../world/city/avenues.ts'
import { project, type Pin, type View } from './city-pins.ts'

type Canvas = CanvasRenderingContext2D
type Rect = { x: number; y: number; w: number; h: number }
const paper = '#fff4d7', ink = '#372b2c'
const roads = STREETS.filter(s => s.length >= 20)
const face = 'px "Nunito Variable", sans-serif'

/** A numbered plaque on each selectable roof. At city scale only the
 * buildings matching a search get a dot. Streets remain clear for routes. */
function addresses(c: Canvas, f: View, marks: Pin[], searching: boolean) {
  const size = clamp(f.scale * 3.6, 9, 13)
  c.font = '900 ' + size + face
  c.fillStyle = paper
  c.strokeStyle = '#614530'
  c.lineWidth = 1
  for (const { x, y, size: r, stop } of marks) {
    if (r || !('icon' in stop) || !stop.listing) continue
    const { address, room } = stop.listing
    const n = address.split(' ')[0]!
    const w = c.measureText(n).width + 5
    if (f.scale * Math.min(room.w, room.d) < Math.max(size + 2, w - 3)) {
      if (searching) {
        c.fillStyle = '#433776'
        c.fillRect(x - 2, y - 2, 4, 4)
        c.fillStyle = paper
      }
      continue
    }
    c.beginPath()
    c.roundRect(x - w / 2, y - size * .65, w, size * 1.3, 3)
    c.fill()
    c.stroke()
    c.fillStyle = ink
    c.fillText(n, x, y + .5)
    c.fillStyle = paper
  }
}

/** Label visible street segments near the centre of the current window.
 * Alternate the position along a street to avoid pins and other names. */
export function lettering(c: Canvas, f: View, marks: Pin[], searching: boolean) {
  if (f.scale < 1.4 && !searching) return
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  addresses(c, f, marks, searching)
  if (f.scale < 1.4) { c.restore(); return }
  const size = clamp(f.scale * 4, 10, 14)
  const occupied: Rect[] = marks.filter(m => !!m.size).map(m => ({ ...m, w: m.size + 2, h: m.size + 2 }))
  if (f.w >= 305 && f.h >= 200) occupied.push({ x: f.w - 55, y: 15, w: 55, h: 15 })
  const seen = new Set<string>()
  c.font = '900 ' + size + face
  c.lineWidth = 2.6
  c.fillStyle = '#59432c'
  c.strokeStyle = '#f7e7c8'
  for (const s of roads) {
    if (seen.has(s.name)) continue
    const dx = Math.abs(s.dx), dz = Math.abs(s.dz)
    const w = c.measureText(s.name).width / 2 + 4
    const u = w * dx + size * .64 * dz, v = w * dz + size * .64 * dx
    const lower = w / f.scale + 1, upper = s.length - lower
    if (upper < lower) continue
    const offset = (f.x - s.x) * s.dx + (f.z - s.z) * s.dz
    const centre = clamp(offset, lower, upper)
    for (const shift of [0, 1, -1, 2, -2]) {
      const d = centre + shift * (w + 12) / f.scale
      if (d < lower || d > upper) continue
      const { x, y } = project(f, { x: s.x + s.dx * d, z: s.z + s.dz * d })
      if (x < u || x > f.w - u || y < v || y > f.h - v ||
        occupied.some(r => Math.abs(x - r.x) < u + r.w && Math.abs(y - r.y) < v + r.h)) continue
      occupied.push({ x, y, w: u, h: v })
      seen.add(s.name)
      c.save()
      c.translate(x, y)
      c.rotate(dx ? Math.atan(s.dz / s.dx) : -Math.PI / 2)
      c.strokeText(s.name, 0, .5)
      c.fillText(s.name, 0, .5)
      c.restore()
      break
    }
  }
  c.restore()
}
