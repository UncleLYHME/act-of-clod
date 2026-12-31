import { LOOP, STUDIO, STUNT, WASH, SPURS, YARD, BORDER, APPLES, GLASSHOUSE, GLASSWORKS, TRAMPOLINE, PETROL, REPAIRS, CUSTOMS } from '../world/layout.ts'
import { NORTH, SOUTH, EAST, LIGHT, WHARF } from '../world/harbour/chart.ts'
import { RAIL, WEST } from '../world/rail/line.ts'
import { COURT } from '../world/park/balance.ts'
import { DISC } from '../world/park/spin.ts'
import { FIELD } from '../world/football.ts'
import type { Address, Destination, Guide } from '../game/guide.ts'
import type { Trail } from '../game/directions.ts'
import type { Landmark, Symbol } from '../game/places.ts'
import { cityBase, localStops } from './city-base.ts'
import { outEast } from '../game/city-stops.ts'
import { railInk } from './route-ink.ts'
import { ink, mark } from './pictograms.ts'

const INK = '#1c2444', PAPER = '#fff4d7', STAMP = '#ce382c', GOLD = '#ffd447', GREEN = '#177359'
export type Area = 'street' | 'places'
export const projection = {
  street: { width: 132, height: 208, centre: -13 },
  places: { width: 288, height: 454, centre: STUDIO.z },
}
const bounds = ({ building: { spec } }: Address): [number, number] =>
  [spec.x - Math.sin(spec.ry) * spec.d / 2, spec.z - Math.cos(spec.ry) * spec.d / 2]

// Pull crowded symbols apart on the small-scale drawing. Each has a
// short leader back to the approach used by the pin and the pocket map.
const keyPoints: Record<Symbol, [number, number]> = {
  ramp: [STUNT.x, STUNT.start], wash: [WASH.x, WASH.start], fuel: [PETROL.x, PETROL.z],
  spin: [-90, 91], duck: [-33, 91], mower: [-65, 60], repairs: [REPAIRS.x, 61], customs: [-62, 103],
  train: [33, RAIL.stop + 9], wheel: [0, 159], hammer: [-31, 132], tins: [31, 132],
  clock: [-11, -91], castle: [22, -82], ball: [0, FIELD.z],
  apple: [-59, -63], garden: [45, 34], trampoline: [-42, 34], light: [-26, -188],
  ferry: [9, -165], fish: [7, -214], launch: [54, -176],
  mill: [-69, -131], press: [-98, -78], post: [92, -96], ices: [85, -149], taxi: [6, 9],
}

// Lay out the moving services once, in order. Later symbols must clear
// the earlier ones as well as the fixed stops, even at a shared kerb.
const services: readonly Symbol[] = ['post', 'ices', 'taxi']

function symbols(g: Guide): Record<Symbol, [number, number]> {
  const points = { ...keyPoints }
  const fixed = g.stops.filter(a => !services.includes(a.symbol))
  const lawn = fixed.find(a => a.symbol === 'mower')
  if (lawn) {
    const { x, z } = g.door(lawn), [u, v] = points.mower
    if (Math.hypot(x, z - 94) < Math.hypot(x - u, z - v)) points.mower = [0, 94]
  }
  for (const id of services) {
    const a = g.stops.find(place => place.symbol === id)
    if (!a) continue
    const { x, z } = g.door(a)
    if (outEast({ x, z })) { points[id] = [x, z]; continue }
    near: for (const r of [0, 31, 51, 76]) for (let i = 0; i < (r ? 12 : 1); i++) {
      const u = Math.max(-127, Math.min(127, x + r * Math.cos(i * Math.PI / 6)))
      const v = Math.max(-230, Math.min(190, z + r * Math.sin(i * Math.PI / 6)))
      if (fixed.every(stop => {
        const [cx, cz] = points[stop.symbol]
        return Math.hypot(cx - u, cz - v) > 29
      })) {
        points[id] = [u, v]
        break near
      }
    }
    fixed.push(a)
  }
  return points
}

export function downtown(x: number, z: number): boolean {
  const { width, height, centre } = projection.street
  return Math.abs(x) < width / 2 - 5 && Math.abs(z - centre) < height / 2 - 5
}

export function hit(canvas: HTMLCanvasElement, e: MouseEvent, g: Guide, area: Area): Destination | null {
  const b = canvas.getBoundingClientRect(), { width, height, centre } = projection[area]
  // The map has a physical border, and the whole menu may be scaled.
  const u = ((e.clientX - b.left) * canvas.offsetWidth / b.width - canvas.clientLeft) / canvas.clientWidth
  const v = ((e.clientY - b.top) * canvas.offsetHeight / b.height - canvas.clientTop) / canvas.clientHeight
  const x = (u - .5) * width, z = (v - .5) * height + centre
  if (area === 'places') {
    const spots = symbols(g)
    let nearest: Landmark | null = null, distance = Math.min(24, Math.max(14, 14 * width / b.width))
    for (const sight of g.stops) {
      const [a, b] = spots[sight.symbol], p = g.door(sight)
      const d = Math.min(Math.hypot(x - a, z - b), Math.hypot(x - p.x, z - p.z) * 2.2)
      if (d < distance) { nearest = sight; distance = d }
    }
    return nearest
  }
  if (Math.hypot(x - g.lookout.front.x, z - g.lookout.front.z + 3.2) < 6) return g.lookout
  if (g.showGarage && Math.hypot(x - REPAIRS.x, z - REPAIRS.z) < 6) return g.garage
  if (Math.hypot(x - PETROL.x, z - PETROL.z) < 6) return g.fuel
  for (const a of g.addresses) {
    const [u, v] = bounds(a), { ry, w, d } = a.building.spec, side = Math.abs(Math.sin(ry)) > 0.5
    if (Math.abs(x - u) < (side ? d : w) / 2 && Math.abs(z - v) < (side ? w : d) / 2) return a
  }
  return null
}

/** The ink outline keeps a yellow route visible on both asphalt and paper.
 * Draw each leg in one stroke so the dots stay spaced around corners. */
export function directions(c: CanvasRenderingContext2D, g: Guide, pen: number, trail: Trail | null): void {
  if (!trail) return
  c.save()
  c.lineCap = c.lineJoin = 'round'
  const { legs } = trail
  let last = g.at as { x: number; z: number }
  for (let i = 0; i < legs.length;) {
    const by = legs[i]!.by
    c.beginPath()
    c.moveTo(last.x, last.z)
    while (legs[i]?.by === by) {
      last = legs[i++]!
      c.lineTo(last.x, last.z)
    }
    c.setLineDash(by === 'drive' ? [] : [by === 'ferry' ? 2.5 * pen : .01, 3.3 * pen])
    c.strokeStyle = INK
    c.lineWidth = 2.62 * pen
    c.stroke()
    c.strokeStyle = by === 'ferry' ? '#71e4ff' : GOLD
    c.lineWidth = 1.48 * pen
    c.stroke()
  }
  c.restore()
}

function pens(c: CanvasRenderingContext2D) {
  const path = (d: string, fill: string, line: string, width: number): void => {
    const p = new Path2D(d)
    if (fill) { c.fillStyle = fill; c.fill(p) }
    if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(p) }
  }
  const dot = (a: number, b: number, r: number, fill: string, line = '', stroke = 0.5): void => {
    c.beginPath()
    c.arc(a, b, r, 0, Math.PI * 2)
    c.fillStyle = fill
    c.fill()
    if (line) { c.lineWidth = stroke; c.strokeStyle = line; c.stroke() }
  }
  const label = (s: string, a: number, b: number, size: number, colour = INK): void => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = colour
    c.font = `900 ${size}px "Nunito Variable", sans-serif`
    c.fillText(s, a, b)
  }

  return { path, dot, label }
}

/** The original west bank keeps its live ferries, demolished roofs and
 * inspection colours on both sheets. Only the pocket map rotates. */
export function townInk(c: CanvasRenderingContext2D, g: Guide, area: Area | 'local' | 'city') {
  const { x, z } = g.at
  const local = area === 'local', wide = area === 'places'
  const { path, dot, label } = pens(c)
  c.fillStyle = '#ede0bd'
  if (area !== 'city') c.fillRect(-300, -480, 600, 960)
  if (wide) {
    c.fillStyle = '#ddcda4'
    for (let i = -140; i < 150; i += 14) for (let j = -244; j < 210; j += 14) c.fillRect(i, j, 1.5, 1.5)
  }
  c.beginPath()
  c.ellipse(0, STUDIO.z, STUDIO.rx, STUDIO.rz, 0, 0, Math.PI * 2)
  c.fillStyle = '#bed799'
  c.fill()
  c.lineWidth = 3
  c.strokeStyle = '#719568'
  c.stroke()
  if (!local || z < -85) {
    // Tide line, slipways, walking piers, ferry and the two banks.
    path('M-21 -210H21V-201H-21Z M-45 -160H45V-151H-45Z', '#efcb92', '#cba677', .6)
    c.fillStyle = '#72c7d4'
    c.fillRect(-EAST, NORTH, EAST * 2, SOUTH - NORTH)
    path('M46 -180h6v12h-6Z', '#c4b5a0', '#93857e', .46)
    path('M34 -179h17v8H34', '', '#126279', .93)
    path('M49 -173v5', '', '#996535', 1.7)
    for (let j = 0; j < 5; j++) for (let k = 0; k < 6; k++) {
      const a = 13 * k - 38 + j % 2 * 4, b = NORTH + 6 + j * 7
      path(`M${a} ${b}q2 -1.5 4 0t4 0`, '', '#afe4df', .88)
    }
    for (const s of [-1, 1]) {
      const x = s * WHARF
      path(`M${x} ${SOUTH}V-190`, '', '#b5875d', 4.6)
      path(`M${x} ${SOUTH}V-190`, '', '#ffde99', 3.4)
      for (const h of [-169, -179]) path(`M${x-10} ${h}h20`, '', '#ffde99', 2)
      path(`M${34 * s} -159v-6m0 -31v-6`, '', '#b3adb4', 5.8)
    }
    dot(LIGHT.x, LIGHT.z, LIGHT.base, '#ffe7af', '#b5875d')
    c.setLineDash([1.4, 2])
    path('M0 -201V-160', '', '#235979', .94)
    c.setLineDash([])
    const ferry = g.town.harbour.ferry.boat
    if (ferry.state === 'home') {
      const p = ferry.body.translation()
      path(`M${p.x-1.55} ${p.z-2.7}h3.1v5.4h-3.1Z`, PAPER, INK, .7)
    }
    const { length: l, width: w, z: b } = FIELD
    path(`M${-l} ${b-w}H${l}v${2*w}H${-l}Z`, '#71b578', PAPER, .97)
    dot(0, b, 2.9, '#71b578', PAPER, .65)
    path(`M0 ${b-w}v${w*2} M${-l} ${b-4}h4v8h-4 M${l} ${b-4}h-4v8h4`, '', PAPER, .65)
  }
  if (!local || z > 81) {
    path('M-24 115H24L21 151H-21Z', '#e6c889', '#a87962', .8)
    path('M0 113V148M-34 130H34', '', PAPER, 5.3)
    path('M-15 152H15', '', '#c24840', 5)
    for (const a of [-11.7, 11.7]) path(`M${a-3} 134h6v4h-6Z`, '#db6752', '#924644', .64)
    path('M-6 118H6', '', '#a93739', 1.4)
  }
  for (const s of [-1, 1]) {
    if (!local || z < 0) {
      for (const [a, b] of APPLES) {
        dot(a * s, b, 2.4, '#73a469', '#5d9055', .64)
        dot(a * s - .6, b - .46, 1.19, '#9dc672')
      }
    }
    if (!local || z > -31) {
      dot(TRAMPOLINE.x * s, TRAMPOLINE.z, 1.87, '#413948', '#1b8188', .44)
      for (const [a, b] of [[29, 41], [50, 16], [GLASSHOUSE.x, GLASSHOUSE.z]] as const) {
        c.fillStyle = a === GLASSHOUSE.x ? '#5caaa4' : '#aa8054'
        c.fillRect(a * s - 2.3, b - 1.7, 4.6, 3.4)
      }
    }
  }
  c.fillStyle = PAPER
  c.fillRect(-36, -98, 72, 58)
  c.fillRect(-24, -40, 48, 87)
  c.fillRect(-75, -40, 150, 40)
  c.fillRect(-26, 47, 52, 25)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const { x: side, north, south, bend } = LOOP
  const run = side - bend
  const lanes = `M0 47V-40 M${-BORDER.portal} -8H${BORDER.portal} M${-side} ${YARD}H${side}
    M${STUNT.x} -8V${STUNT.end}
    M${WASH.x} -8V${WASH.exit + WASH.bend}Q${WASH.x} ${WASH.exit} ${WASH.x - WASH.bend} ${WASH.exit}H${side}
    M${-SPURS.south} ${YARD}V${south} M${SPURS.south} ${YARD}V${south}
    M${-SPURS.north} ${north}V${SPURS.top}H${SPURS.north}V${north}
    M${-run} ${north}H${run}Q${side} ${north} ${side} ${north + bend}V${south - bend}
    Q${side} ${south} ${run} ${south}H${-run}Q${-side} ${south} ${-side} ${south - bend}
    V${north + bend}Q${-side} ${north} ${-run} ${north}Z`
  path(lanes, '', '#b59d81', 10)
  path(lanes, '', '#e1ceb2', 9)
  c.setLineDash([2, 2])
  path(lanes, '', PAPER, 0.62)
  c.setLineDash([])
  const driveway = `M${REPAIRS.x} ${YARD + 4} V${REPAIRS.z + REPAIRS.turn - 2.31} q0 2.31 -2.28 2.31 H${4 - SPURS.south}`
  path(driveway, '', '#b59d81', 4.85)
  path(driveway, '', '#e1ceb2', 4.05)
  path(`M${CUSTOMS.x} ${REPAIRS.z + REPAIRS.turn}V${LOOP.south - LOOP.half}`, '', '#e1ceb2', 4.05)
  dot(CUSTOMS.x, CUSTOMS.z, 3.14, INK, GOLD, .6)
  for (const side of [-1, 1]) {
    const edge = 94.57 * side
    path(`M${edge} -128V-13M${edge} -3V93`, '', '#d1b782', 2.9)
  }
  for (const e of [-1, 1]) path(`M${WASH.x - 3.75} ${WASH.z + e * WASH.gate}h7.5`, '', '#116380', 2.35)
  for (let j = 0; j < 2; j++) path(`M${STUNT.x - 3} ${STUNT.lip + 4 * j}l3 -2 3 2`, '', STAMP, 1.7)
  if (!local || x < -1 && z > 23 && z < 151) {
    // Leave gaps at both entrances and on the two side paths.
    path('M-62 73H-74V85M-74 88V93L-66 100H-62 M-60 100H-47V88M-47 85V73H-60', '', GREEN, .84)
    path('M-61 70V103M-69 76H-48M-69 96H-48', '', PAPER, 1.44)
    dot(DISC.x, DISC.z, 5.4, '#2f8684', PAPER, .62)
    dot(DISC.x, DISC.z, DISC.line, STAMP, GOLD, .53)
    const { x: cx, z: cz } = COURT
    path(`M${cx - 5} ${cz - 8.6}h10v16h-10Z`, '#2f8684', PAPER, .58)
    path(`M${cx} ${cz - 6}v9`, '', INK, 1.09)
    dot(cx, cz + COURT.seat, 1.3, STAMP, PAPER)
  }
  if (!local || x > WEST - 51 && z > RAIL.north - RAIL.radius - 51 && z < RAIL.south + RAIL.radius + 51) {
    const { north: n, south: s, radius: r } = RAIL
    const track = `M${WEST} ${s}V${n}a${r} ${r} 0 0 1 ${2 * r} 0V${s}a${r} ${r} 0 0 1 ${-2 * r} 0Z`
    path(track, '', '#685463', 2.3)
    c.setLineDash([1.33, 1.76])
    path(track, '', PAPER, 1.09)
    c.setLineDash([])
    c.fillStyle = GREEN
    c.fillRect(WEST - 4.39, RAIL.stop - 5.45, 3.6, 10.9)
    if (local) {
      const { loco, van, coach } = g.town.railway
      for (const { body: car } of [loco, van, coach]) if (car.state === 'home') {
        const p = car.body.translation()
        dot(p.x, p.z, 1.33, car === van.body ? GOLD : STAMP, INK, .44)
      }
    }
  }
  dot(0, -62, 10.9, '#eac89f')
  dot(0, -62, 4.9, '#55bfc6', INK)
  dot(0, -62, 1.6, PAPER)
  if (wide) {
    label('HARBOUR', -98, -220, 9.7, '#235979')
    label('FOLLY FAIR', 0, 181.4, 8.6, '#762a32')
    label('CENTRE', -58.5, 8.4, 6.8, '#38513e')
    label('N', 111, -213, 12)
    path('M111 -205l-7 21 7 -5 7 5Z', INK, '', 0)
    path('M111 -205v16l7 5Z', STAMP, '', 0)
  } else if (area === 'street') {
    label('PREMIUM PLAZA', 0, -76.5, 3.97)
    label('N', 58, -110, 5.8)
    path('M58 -106l-3.3 8.7 3.3 -2.3 3.3 2.3Z', INK, '', 0)
  }

  for (const a of g.addresses) {
    const { w, d, ry } = a.building.spec
    c.save()
    c.translate(...bounds(a))
    c.rotate(-ry)
    c.fillStyle = !a.building.structure.standing ? '#b2a186' : a.visited ? '#79c4ab' : '#dfa47b'
    c.strokeStyle = INK
    c.lineWidth = 0.52
    c.fillRect(-w / 2, -d / 2, w, d)
    c.strokeRect(-w / 2, -d / 2, w, d)
    if (local && a.building.structure.standing) {
      const [cx, cz] = bounds(a)
      const offset = (a.front.x - cx) * Math.cos(ry) - (a.front.z - cz) * Math.sin(ry)
      c.translate(offset, 0)
      for (const s of [-1, 1]) {
        c.fillStyle = INK
        c.fillRect(-2, s * d / 2 - 0.85, 4, 1.7)
        c.fillStyle = a.visited ? '#a1fadd' : '#ffef70'
        c.fillRect(-1.35, s * d / 2 - 0.44, 2.7, 0.88)
      }
    }
    c.restore()
  }
  if (g.town.glassworks.standing) {
    const { x, z, halfWidth: w, halfDepth: d, aisle, door } = GLASSWORKS
    c.fillStyle = '#7fcac7'
    c.fillRect(x - w, z - d, w * 2, d * 2)
    c.strokeStyle = INK
    c.lineWidth = .52
    c.strokeRect(x - w, z - d, w * 2, d * 2)
    c.fillStyle = GOLD
    for (const side of [-1, 1]) c.fillRect(x + side * aisle - door, z + d - .44, door * 2, .88)
  }
}

/** One survey drawing. The small copy turns with the camera, the fold-out keeps north at the top. */
export function drawMap(canvas: HTMLCanvasElement, g: Guide, area: Area | 'local', lit?: Destination, trail = g.trail): void {
  // Keep alpha even though the paper is opaque. With an opaque overlay some
  // Chromium compositors also punch out a map-sized rectangle above the game.
  const c = canvas.getContext('2d')
  if (!c) return
  const { width: w, height: h } = canvas, { x, z } = g.at
  const local = area === 'local', wide = area === 'places'
  const { width, height, centre } = projection[wide ? 'places' : 'street']
  const scale = local ? w / (g.gear ? 70 : 54) : w / width
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.lineJoin = c.lineCap = 'round'
  c.fillStyle = '#c0d5a2'
  c.fillRect(0, 0, w, h)
  c.translate(w / 2, h / 2)
  c.scale(scale, scale)
  if (local) c.rotate(-g.heading)
  c.translate(local ? -x : 0, local ? -z : -centre)
  const { path, dot, label } = pens(c)
  if (!local || x < 165) townInk(c, g, area)
  if (local && x > 32) {
    cityBase(c)
    railInk(c, scale * .58, true, g.town.east.transit.trains, trail?.rail)
  }
  directions(c, g, wide ? 2.4 : local ? g.gear ? 1.2 : 1 : 1.39, trail)
  const clock = g.lookout.front
  if (!local && !wide && g.town.tower.standing) {
    const cx = clock.x, cy = clock.z - 3.2, r = 5.3
    if (lit === g.lookout) dot(cx, cy, 6.9, STAMP, INK, .84)
    dot(cx, cy, r, g.target === g.lookout ? GOLD : PAPER, INK, 0.92)
    path(`M${cx - r * 0.49} ${cy - r * 0.39}L${cx} ${cy}l${r * 0.43} ${-r * 0.58}`, '', INK, r * 0.247)
  }
  if (!local && !wide) for (const a of [g.fuel, g.garage]) {
    if (a === g.garage && !g.showGarage) continue
    const { x, z } = a.front, selected = g.target === a
    if (lit === a) dot(x, z, 7, STAMP, INK, .84)
    dot(x, z, 5.45, selected ? GOLD : g.available(a) ? ink(a.symbol) : '#696965', selected ? INK : PAPER, .84)
    mark(c, a.symbol, x, z, 4.2, selected ? INK : PAPER)
  }
  if (!wide) for (const t of g.town.parked) {
    if (t.state !== 'home') continue
    const p = t.body.translation()
    c.save()
    c.translate(p.x, p.z)
    c.fillStyle = '#335a97'
    c.fillRect(-1.35, -1.8, 2.7, 3.6)
    c.fillStyle = PAPER
    c.fillRect(-0.8, -0.65, 1.6, 1.3)
    c.restore()
  }

  if (!wide) g.addresses.forEach((a, i) => {
    const [u, v] = bounds(a)
    if (local) {
      if (a.visited) path(`M${u-2} ${v}l1.4 1.6 2.8 -3.5`, '', GREEN, 1.1)
      return
    }
    if (a === lit) dot(u, v, 6.3, STAMP, INK, .84)
    dot(u, v, 5, a === g.target ? GOLD : a.visited ? GREEN : INK, PAPER, 0.48)
    label(String(i + 1), u, v + 0.27, 6.03, a === g.target ? INK : PAPER)
  })
  if (local || wide) {
    const spots = wide ? symbols(g) : null
    const spot = (a: Landmark): [number, number] => spots ? spots[a.symbol] : [g.door(a).x, g.door(a).z]
    if (wide) {
      for (const a of g.stops) {
        const p = g.door(a), [u, v] = spot(a)
        if (outEast(p)) continue
        path(`M${p.x} ${p.z}L${u} ${v}`, '', INK, .95)
        dot(p.x, p.z, 2.1, PAPER, INK, 1)
      }
    }
    for (const a of g.stops) {
      const [u, v] = spot(a)
      if (local && (Math.hypot(u - x, v - z) > 47 || !g.available(a))) continue
      const colour = g.available(a) ? ink(a.symbol) : '#696965', r = wide ? 12.5 : 3.38
      const selected = a === g.target
      if (lit === a) dot(u, v, r * 1.23, STAMP, INK, 1)
      dot(u, v + r * .1, r * 1.05, INK)
      dot(u, v, r, selected ? GOLD : colour, selected ? INK : PAPER, r * .12)
      if (local) {
        c.save()
        c.translate(u, v)
        c.rotate(g.heading)
        mark(c, a.symbol, 0, 0, r * .74, selected ? INK : PAPER)
        c.restore()
      } else mark(c, a.symbol, u, v, r * .78, selected ? INK : PAPER)
      if (wide && g.stamped(a)) {
        dot(u + 9, v + 9, 6.6, GREEN, PAPER, 1.3)
        path(`M${u+5.4} ${v+9}l2.6 3 4.8 -5.6`, '', PAPER, 2.1)
      }
    }
  }
  if (local && x > 32) localStops(c, g)
  const stop = lit ?? g.target
  if (stop && (local || stop.building || !wide && stop === g.lookout)) {
    const p = g.door(stop), k = local ? Math.min(1, (w / scale * 0.41) / Math.max(1, g.metres(stop))) : 1
    const a = x + k * (p.x - x), b = z + k * (p.z - z)
    if (!local || k === 1 && stop.building || k < 1 && !trail) {
      dot(a, b, local ? 2.5 : wide ? 6.8 : 3, stop === g.target ? GOLD : PAPER, INK, local ? .7 : 1.2)
      dot(a, b, wide ? 2 : 1, INK)
    }
  }
  const edge = !local && (wide ? outEast(g.at) : !downtown(x, z))
  if (edge) {
    const k = Math.min((width / 2 - 6) / Math.abs(x), (height / 2 - 6) / Math.abs(z - centre))
    c.translate(x * k, centre + (z - centre) * k)
    c.rotate(Math.atan2(x, centre - z))
  } else {
    c.translate(x, z)
    c.rotate(g.heading)
  }
  if (wide) c.scale(2.08, 2.08)
  path('M0 -4.1L3 3 0 1.8 -3 3Z', STAMP, INK, 1.64)
  path('M0 -4.1L3 3 0 1.8 -3 3Z', STAMP, PAPER, 0.73)
}
