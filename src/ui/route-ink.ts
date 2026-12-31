import type { RailPlan } from '../game/rail-guide.ts'
import type { Electric } from '../world/transit/electric.ts'
import { lines, stationAt, type Line, type Stop } from '../world/transit/lines.ts'

const INK = '#1c2444', PAPER = '#fff4d7', TAU = Math.PI * 2
type Pt = { x: number; z: number }
type Pair = [Pt, Pt, string]

const colour = (line: Line): string => '#' + line.colour.toString(16).padStart(6, '0')

/** Centre of a stop marker, in the street map's world coordinates. */
export function railPoint(line: Line, stop: Stop): Pt {
  const { x, z } = stationAt(line, stop, 0)
  return { x, z }
}

// A change names the joining line, so keep only one alphabetical half of each
// interchange pair and find the matching stop by name.
const pairs: Pair[] = []
for (const line of lines) for (const stop of line.stops) {
  if (!stop.change || line.name >= stop.change) continue
  const other = lines.find(l => l.name === stop.change)
  const mate = other?.stops.find(s => s.name === stop.name)
  if (other && mate) pairs.push([railPoint(line, stop), railPoint(other, mate), stop.name])
}

const GOLD = '#ffd447'

/** A little side view, with two paper windows and a pointed leading
 * cab. During a reversal, follow the car's motion until it stops. */
function carriage(c: CanvasRenderingContext2D, train: Electric, size: number) {
  const { at, run } = train
  const sign = Math.sign(run.speed) || run.direction
  c.save()
  c.translate(at.x, at.z)
  c.rotate((run.line.across ? 0 : Math.PI / 2) + (sign < 0 ? Math.PI : 0))
  c.scale(size, size)
  c.beginPath()
  c.moveTo(-8, -4.2)
  c.lineTo(5, -4.2)
  c.lineTo(9, 0)
  c.lineTo(5, 4.2)
  c.lineTo(-8, 4.2)
  c.closePath()
  c.lineWidth = 4.6
  c.strokeStyle = PAPER
  c.stroke()
  c.lineWidth = 2.1
  c.strokeStyle = INK
  c.stroke()
  c.fillStyle = colour(run.line)
  c.fill()
  c.fillStyle = PAPER
  for (const x of [-6, -1]) c.fillRect(x, -2.2, 3.4, 3.5)
  c.fillStyle = GOLD
  c.fillRect(4, -1.5, 2, 3)
  c.restore()
}

/** Ink runs exactly from the lift or moving car to the next change.
 * The arrows are spaced in screen pixels, even on a short phone. */
function rideInk(c: CanvasRenderingContext2D, px: number, rail: RailPlan) {
  for (const { line, from, to } of rail.tracks) {
    const length = Math.abs(to - from) / px
    if (length < 1) continue
    c.save()
    c.translate(line.across ? from : line.axis, line.across ? line.axis : from)
    c.rotate((line.across ? 0 : Math.PI / 2) + (to < from ? Math.PI : 0))
    c.scale(px, px)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(length, 0)
    c.lineWidth = 7
    c.strokeStyle = INK
    c.stroke()
    c.lineWidth = 4.5
    c.strokeStyle = GOLD
    c.stroke()
    const count = Math.max(1, Math.round(length / 54))
    c.lineWidth = 1.9
    c.strokeStyle = INK
    for (let i = 0; length > 22 && i < count; i++) {
      const x = length * (i + .5) / count
      c.beginPath()
      c.moveTo(x - 1.8, -2)
      c.lineTo(x + .7, 0)
      c.lineTo(x - 1.8, 2)
      c.stroke()
    }
    c.restore()
  }
}

/** Selected rail layer: three coloured services with paper-cut casings,
 * interchange capsules, stop rings and, when zoomed, guides to the lifts. */
export function railInk(c: CanvasRenderingContext2D, scale: number, local: boolean,
  trains: readonly Electric[], rail?: RailPlan, labels?: { except?: string }): void {
  const px = 1 / scale
  const core = local ? 1.8 : 3, halo = local ? 3.5 : 5.6
  const r = local ? 2.6 : 3.25
  const plate = r + 2.1, plateOuter = plate + .95
  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.setLineDash([])

  // Each casing goes down with its core, so a later service cuts a small paper
  // break through an earlier one at the two rail crossings.
  for (const line of lines) {
    const a = line.across ? { x: line.start, z: line.axis } : { x: line.axis, z: line.start }
    const b = line.across ? { x: line.end, z: line.axis } : { x: line.axis, z: line.end }
    c.beginPath()
    c.moveTo(a.x, a.z)
    c.lineTo(b.x, b.z)
    c.strokeStyle = PAPER
    c.lineWidth = halo * px
    c.stroke()
    c.strokeStyle = colour(line)
    c.lineWidth = core * px
    c.stroke()
  }

  if (rail) rideInk(c, local ? px * .56 : px, rail)

  // Walking-lift links stay hidden until the map is opened out.
  if (scale >= 1.5) for (const line of lines) {
    const lineColour = colour(line)
    for (const stop of line.stops) {
      const p = railPoint(line, stop), q = stop.lift
      c.beginPath()
      c.moveTo(p.x, p.z)
      c.lineTo(q.x, q.z)
      c.strokeStyle = PAPER
      c.lineWidth = 3.2 * px
      c.stroke()
      c.setLineDash([.01, 3 * px])
      c.strokeStyle = lineColour
      c.lineWidth = 1.6 * px
      c.stroke()
      c.setLineDash([])

      const half = 3.1 * px
      c.beginPath(); c.rect(q.x - half, q.z - half, half * 2, half * 2)
      c.fillStyle = PAPER; c.fill()
      c.strokeStyle = INK; c.lineWidth = 1.05 * px; c.stroke()
      c.beginPath()
      c.moveTo(q.x, q.z - 1.6 * px); c.lineTo(q.x, q.z + 1.6 * px)
      c.moveTo(q.x - .95 * px, q.z - .7 * px); c.lineTo(q.x, q.z - 1.7 * px); c.lineTo(q.x + .95 * px, q.z - .7 * px)
      c.moveTo(q.x - .95 * px, q.z + .7 * px); c.lineTo(q.x, q.z + 1.7 * px); c.lineTo(q.x + .95 * px, q.z + .7 * px)
      c.strokeStyle = lineColour; c.lineWidth = 1.05 * px; c.stroke()
    }
  }

  // One shared capsule encases both platform rings at each interchange.
  for (const [a, b, name] of pairs) {
    c.beginPath()
    c.moveTo(a.x, a.z)
    c.lineTo(b.x, b.z)
    c.strokeStyle = INK
    c.lineWidth = 2 * plateOuter * px
    c.stroke()
    c.strokeStyle = rail?.changes.includes(name) ? GOLD : PAPER
    c.lineWidth = 2 * plate * px
    c.stroke()
  }

  // Clear station rings on the line axis, above route and capsule.
  for (const line of lines) {
    const lineColour = colour(line)
    for (const stop of line.stops) {
      const p = railPoint(line, stop)
      c.beginPath(); c.arc(p.x, p.z, r * px, 0, TAU)
      c.fillStyle = PAPER; c.fill()
      c.strokeStyle = lineColour; c.lineWidth = r * .6 * px; c.stroke()
    }
  }
  for (const train of trains) carriage(c, train, (local ? .38 : scale < .4 ? .68 : 1) * px)
  if (!labels || scale < .28) { c.restore(); return }

  // Labels sit opposite their lift side so dotted walks stay clear. The two
  // interchanges get hand-set positions outside their capsules.
  c.font = `900 ${Math.min(14, 10 + scale * 1.15) * px}px "Nunito Variable", sans-serif`
  c.lineWidth = 3.2 * px
  c.strokeStyle = PAPER
  c.fillStyle = INK
  const seen = new Set<string>()
  for (const line of lines) for (const stop of line.stops) {
    if (seen.has(stop.name) || stop.name === labels.except) continue
    // Label the changes first. The ends appear when their destination
    // boards fit, then the local stops as the player zooms in.
    if (scale < .62 && !stop.change && (scale < .4 || stop !== line.stops[0] && stop !== line.stops.at(-1))) continue
    seen.add(stop.name)
    let x: number, z: number, align: CanvasTextAlign, baseline: CanvasTextBaseline
    const pair = pairs.find(p => p[2] === stop.name)
    if (pair) {
      const xs = [pair[0].x, pair[1].x], zs = [pair[0].z, pair[1].z]
      if (stop.name === 'Grand Square') {
        x = Math.max(...xs) + (plateOuter + 3.6) * px
        z = Math.min(...zs) - (halo / 2 + 3.1) * px
        align = 'left'; baseline = 'bottom'
      } else {
        x = Math.min(...xs) - (plateOuter + 3.6) * px
        z = Math.max(...zs) + (plateOuter + 3.4) * px
        align = 'right'; baseline = 'top'
      }
    } else {
      const p = railPoint(line, stop)
      // Keep East Woods below the line, clear of Splash Gardens.
      const side = stop.name === 'East Woods' ? 1 : -stop.side
      const gap = (r + 4.6) * px
      if (line.across) {
        x = p.x; z = p.z + (side > 0 ? gap : -gap)
        align = 'center'; baseline = side > 0 ? 'top' : 'bottom'
      } else {
        x = p.x + (side > 0 ? gap : -gap); z = p.z
        align = side > 0 ? 'left' : 'right'; baseline = 'middle'
      }
    }
    c.textAlign = align; c.textBaseline = baseline
    c.strokeText(stop.name, x, z)
    c.fillText(stop.name, x, z)
  }
  c.restore()
}
