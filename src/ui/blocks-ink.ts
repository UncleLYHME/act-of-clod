import { GARDEN, kerb, STREETS, WALK } from '../world/city/avenues.ts'
import { lots } from '../world/city/blocks.ts'
import { venues } from '../world/city/venues.ts'
import { depots } from '../world/fuel/locations.ts'
import { workshops } from '../world/garage/locations.ts'

const CREAM = '#f5e5c3', LIGHT = '#fbf0d8', EDGE = '#b99d79', ROAD = '#cfb58b'
const INK = '#5e4839', TERRA = '#cd7f5f', OCHRE = '#d7a650', TEAL = '#4d9690', CLAY = '#bd8d69'
const APRON = '#e9d4ad', DRIVE = '#d5bc93'
const TINT = { house: TERRA, shop: OCHRE, office: TEAL, shed: CLAY } as const
const VENUE = { library: OCHRE, school: TERRA, police: TEAL, council: TERRA, gallery: TEAL } as const
const RING = STREETS.find(s => s.name === 'Rose Circle')
const ROADS = STREETS.filter(s => s.name !== 'Rose Circle' && (s.x >= 232 || s.name.endsWith(' Bridge')))
const SPANS = ROADS.filter(s => s.x < 232)

function rect(c: CanvasRenderingContext2D, x: number, z: number, w: number, d: number, fill: string, line = '', lw = .34): void {
  if (fill) { c.fillStyle = fill; c.fillRect(x - w / 2, z - d / 2, w, d) }
  if (line) { c.strokeStyle = line; c.lineWidth = lw; c.strokeRect(x - w / 2, z - d / 2, w, d) }
}
function dot(c: CanvasRenderingContext2D, x: number, z: number, r: number, fill: string, line = '', lw = .28): void {
  c.beginPath(); c.arc(x, z, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill()
  if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke() }
}
function seg(c: CanvasRenderingContext2D, x1: number, z1: number, x2: number, z2: number, colour: string, lw: number): void {
  c.strokeStyle = colour; c.lineWidth = lw; c.beginPath(); c.moveTo(x1, z1); c.lineTo(x2, z2); c.stroke()
}

// Cache the thousands of short road markings separately. A close-up
// can then draw its own crisp rooflines without surveying the roads again.
let centres: Path2D | undefined
function dashes() {
  if (centres) return centres
  const path = new Path2D()
  for (const s of ROADS) {
    const sx = s.x < 232 ? 81 : s.x, len = Math.hypot(s.u - sx, s.v - s.z)
    for (let t = 1.8; t < len - 1.8; t += 4.2) {
      const x = sx + s.dx * t, z = s.z + s.dz * t
      if (kerb(x, z, s) > .3) {
        path.moveTo(x, z)
        path.lineTo(x + s.dx * 1.7, z + s.dz * 1.7)
      }
    }
  }
  centres = path
  return path
}

export function blocksInk(c: CanvasRenderingContext2D, area?: { x: number; z: number; w: number; h: number }): void {
  c.save()
  // Service yards first so their drives pass cleanly under the street casing.
  const yard = (x: number, z: number, w: number, d: number, drive: number): void => {
    rect(c, x, z, w, d, APRON, INK, .3)
    c.fillStyle = DRIVE; c.fillRect(x - 2.5, z - drive, 5, 2 * drive)
  }
  for (const p of depots) yard(p.x, p.z, p.compact ? 15 : 19.1, p.compact ? 16.5 : 19.4, p.drive ?? 18)
  for (const p of workshops) yard(p.x, p.z, 13.76, 11.6, p.drive ?? 18)

  c.lineCap = 'butt'; c.lineJoin = 'round'
  const paint = (colour: string, grow: number, walk: boolean): void => {
    c.strokeStyle = colour
    for (const s of ROADS) {
      c.beginPath(); c.moveTo(s.x < 232 ? 81 : s.x, s.z); c.lineTo(s.u, s.v)
      c.lineWidth = 2 * (s.half + (walk ? WALK : 0) + grow); c.stroke()
    }
    if (RING) {
      c.beginPath(); c.arc(GARDEN.x, GARDEN.z, GARDEN.radius, 0, Math.PI * 2)
      c.lineWidth = 2 * (RING.half + (walk ? WALK : 0) + grow); c.stroke()
    }
  }
  paint(EDGE, .16, true); paint(CREAM, 0, true); paint(ROAD, 0, false)

  // Three bridge spans reach back to the loop at x=81; parapets stop at the kerb.
  c.strokeStyle = TERRA; c.lineWidth = .34; c.beginPath()
  for (const s of SPANS) for (let k = -1; k <= 1; k += 2) {
    c.moveTo(81, s.z + k * s.half); c.lineTo(s.u - 6, s.z + k * s.half)
  }
  c.stroke()

  // Quiet centre dashes stay clear of junctions and sweep the whole roundabout.
  c.strokeStyle = LIGHT; c.lineWidth = .26; c.stroke(dashes())
  if (RING) {
    c.setLineDash([1.7, 2.5]); c.beginPath()
    c.arc(GARDEN.x, GARDEN.z, GARDEN.radius, 0, Math.PI * 2); c.stroke(); c.setLineDash([])
  }

  // Real rotated plots, each with a small roof plan in its use palette.
  for (const l of lots) {
    if (area && (Math.abs(l.x - area.x) > area.w + 11 || Math.abs(l.z - area.z) > area.h + 11)) continue
    c.save(); c.translate(l.x, l.z); c.rotate(-l.ry)
    rect(c, 0, 0, l.w, l.d, TINT[l.use], INK, .36)
    if (l.use === 'house') {
      rect(c, 0, 0, l.w - 2.2, l.d - 2.2, '', CREAM, .34); seg(c, -l.w / 2 + 1.8, 0, l.w / 2 - 1.8, 0, CREAM, .34)
      rect(c, 0, l.d / 2 - .65, 1.8, .8, CREAM, INK, .22)
    } else if (l.use === 'shop') {
      rect(c, 0, -1.1, l.w - 2.4, l.d - 3.4, '', CREAM, .32)
      rect(c, 0, l.d / 2 - 1.5, l.w - 2.4, 1.4, CREAM, INK, .26)
    } else if (l.use === 'office') {
      rect(c, 0, 0, l.w - 2.4, l.d - 2.4, '', CREAM, .32)
      seg(c, -l.w / 2 + 1.2, -l.d / 4, l.w / 2 - 1.2, -l.d / 4, CREAM, .32)
      seg(c, -l.w / 2 + 1.2, l.d / 4, l.w / 2 - 1.2, l.d / 4, CREAM, .32)
    } else {
      for (let i = -1; i <= 1; i++) seg(c, i * 4.2 - 1.3, l.d / 2 - 2, i * 4.2 + 1.3, -l.d / 2 + 2, CREAM, .42)
      rect(c, 0, l.d / 2 - 1.2, l.w * .5, 1.4, CREAM, INK, .24)
    }
    c.restore()
  }

  // Civic roofs: dome, long hall, hipped block, cupola and sawtooth gallery.
  for (const v of venues) {
    c.save(); c.translate(v.x, v.z); c.rotate(-v.ry)
    const w = v.w, d = v.d
    rect(c, 0, 0, w, d, VENUE[v.use], INK, .5)
    if (v.use === 'library') {
      rect(c, 0, 0, w - 3, d - 3, '', CREAM, .4); dot(c, 0, 0, 3.2, CREAM, INK, .4); dot(c, 0, 0, 1.4, TEAL)
      rect(c, 0, d / 2 - 1, 3.4, 1.4, CREAM, INK, .28)
    } else if (v.use === 'school') {
      rect(c, 0, 0, w - 2.8, d - 2.8, '', CREAM, .38); seg(c, -w / 2 + 2.2, 0, w / 2 - 2.2, 0, CREAM, .55)
      rect(c, -w * .25, -3.4, 4.6, 2.7, TEAL, INK, .26); rect(c, w * .25, -3.4, 4.6, 2.7, TEAL, INK, .26)
      rect(c, 0, d / 2 - 1.7, 13.4, 2, CREAM, INK, .3)
    } else if (v.use === 'police') {
      const ix = w / 2 - 1.4, iz = d / 2 - 1.4
      rect(c, 0, 0, w - 2.8, d - 2.8, '', CREAM, .38); rect(c, 0, 0, 6.4, 4.8, '', CREAM, .34)
      c.strokeStyle = CREAM; c.lineWidth = .36; c.beginPath()
      c.moveTo(-ix, -iz); c.lineTo(-3.2, -2.4); c.moveTo(ix, -iz); c.lineTo(3.2, -2.4)
      c.moveTo(-ix, iz); c.lineTo(-3.2, 2.4); c.moveTo(ix, iz); c.lineTo(3.2, 2.4)
      c.stroke(); rect(c, 0, d / 2 - 1.1, 9.6, 1.5, CREAM, INK, .28)
    } else if (v.use === 'council') {
      rect(c, 0, 0, w - 3, d - 3, '', CREAM, .4); rect(c, 0, -.4, 5.2, 3.8, CREAM, INK, .38)
      rect(c, 0, -.4, 2.6, 1.7, OCHRE); rect(c, 0, d / 2 - 1.1, 9.6, 1.6, CREAM, INK, .3)
    } else for (let i = -2; i <= 2; i++) rect(c, i * 3.45, 0, 2.4, d - 3, CREAM, INK, .22)
    c.restore()
  }

  // Petrol canopies and garage bays sit over their aprons and drives.
  for (const p of depots) {
    rect(c, p.x, p.z, 14.3, 7.8, TERRA, INK, .4)
    rect(c, p.x - 3.55, p.z, 6.3, 6.3, CREAM); rect(c, p.x + 3.55, p.z, 6.3, 6.3, CREAM)
    for (let e = -1; e <= 1; e += 2) for (let k = -1; k <= 1; k += 2)
      dot(c, p.x + e * 3.6, p.z + k * 2.2, .78, TEAL, INK, .24)
  }
  for (const p of workshops) {
    rect(c, p.x, p.z, 10.8, 8.4, TEAL, INK, .38); rect(c, p.x, p.z - 2.5, 6.4, 1.2, OCHRE, INK, .24)
    rect(c, p.x - 2.7, p.z + 1.7, 3.6, 2.2, CREAM, INK, .24); rect(c, p.x + 2.7, p.z + 1.7, 3.6, 2.2, CREAM, INK, .24)
  }
  c.restore()
}
