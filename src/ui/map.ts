import { LOOP, STUDIO, SPURS, YARD, BORDER } from '../world/layout.ts'
import { floorName, roomName, type Address, type Destination, type Guide, type Inside } from '../game/guide.ts'
import type { Suite } from '../world/shell.ts'
import { button, h } from './dom.ts'
import { drawFloor } from './floor-map.ts'
import { routesPage } from './routes.ts'

const INK = '#1c2444', PAPER = '#fff4d7', STAMP = '#ce382c', GOLD = '#ffd447', GREEN = '#177359'
const WIDTH = 300, HEIGHT = 440, CENTRE = STUDIO.z
const direction = (angle: number): number => angle * 180 / Math.PI
const bounds = ({ building: { spec } }: Address): [number, number] =>
  [spec.x - Math.sin(spec.ry) * spec.d / 2, spec.z - Math.cos(spec.ry) * spec.d / 2]

/** One survey drawing. The small copy turns with the camera, the fold-out keeps north at the top. */
export function drawMap(canvas: HTMLCanvasElement, g: Guide, local: boolean): void {
  // Keep alpha even though the paper is opaque. With an opaque overlay some
  // Chromium compositors also punch out a map-sized rectangle above the game.
  const c = canvas.getContext('2d')
  if (!c) return
  const { width: w, height: h } = canvas, { x, z } = g.at
  const scale = local ? w / (g.gear ? 70 : 54) : w / WIDTH
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.fillStyle = '#c0d5a2'
  c.fillRect(0, 0, w, h)
  c.translate(w / 2, h / 2)
  c.scale(scale, scale)
  if (local) c.rotate(-g.heading)
  c.translate(local ? -x : 0, local ? -z : -CENTRE)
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

  c.fillStyle = '#88a77b'
  c.fillRect(-300, -480, 600, 960)
  c.beginPath()
  c.ellipse(0, STUDIO.z, STUDIO.rx, STUDIO.rz, 0, 0, Math.PI * 2)
  c.fillStyle = '#c0d5a2'
  c.fill()
  c.strokeStyle = '#728958'
  c.lineWidth = 1.3
  c.stroke()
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
  dot(0, -62, 10.9, '#eac89f')
  dot(0, -62, 4.9, '#55bfc6', INK)
  dot(0, -62, 1.6, PAPER)
  if (!local) {
    label('PREMIUM PLAZA', 0, -79, 3.8)
    label('N', 112, -197, 11)
    path('M112 -190l-6 16 6 -3.6 6 3.6Z', INK, '', 0)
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
  const clock = g.lookout.front
  if (g.town.tower.standing) {
    const cx = clock.x, cy = clock.z - 3.2, r = local ? 3.4 : 4.6
    dot(cx, cy, r, g.target === g.lookout ? GOLD : PAPER, INK, 0.92)
    path(`M${cx - r * 0.49} ${cy - r * 0.39}L${cx} ${cy}l${r * 0.43} ${-r * 0.58}`, '', INK, r * 0.247)
  }
  for (const t of g.town.parked) {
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

  g.addresses.forEach((a, i) => {
    const [u, v] = bounds(a)
    if (local) {
      if (a.visited) path(`M${u-2} ${v}l1.4 1.6 2.8 -3.5`, '', GREEN, 1.1)
      return
    }
    dot(u, v, 5, a === g.target ? GOLD : a.visited ? GREEN : INK, PAPER, 0.48)
    label(String(i + 1), u, v + 0.3, 5.3, a === g.target ? INK : PAPER)
  })
  if (g.target) {
    const p = g.door(g.target), k = local ? Math.min(1, (w / scale * 0.41) / Math.max(1, g.metres(g.target))) : 1
    const a = x + k * (p.x - x), b = z + k * (p.z - z)
    if (local) {
      c.setLineDash([1.4, 1.5])
      c.beginPath()
      c.moveTo(x, z)
      c.lineTo(a, b)
      c.lineWidth = 0.7
      c.strokeStyle = INK
      c.stroke()
      c.setLineDash([])
    }
    dot(a, b, local ? 2.5 : 3, GOLD, INK, 0.7)
    dot(a, b, 1, INK)
  }
  c.translate(x, z)
  c.rotate(g.heading)
  if (!local) c.scale(1.32, 1.32)
  path('M0 -4.1L3 3 0 1.8 -3 3Z', STAMP, INK, 1.45)
  path('M0 -4.1L3 3 0 1.8 -3 3Z', STAMP, PAPER, 0.65)
}

/** Only scroll the index. The floor buttons and the way back stay in view. */
export function revealPin(list: HTMLOListElement): void {
  queueMicrotask(() => {
    const row = list.querySelector<HTMLElement>('button:focus') ?? list.querySelector<HTMLElement>('[aria-pressed="true"]') ?? list.querySelector<HTMLElement>('.nearest')
    if (!row) return
    const a = list.getBoundingClientRect(), b = row.getBoundingClientRect()
    list.scrollTop += (b.top + b.bottom - a.top - a.bottom) / 2
  })
}

function routeNote(g: Guide): string {
  const next = g.room && !g.room.through ? roomName(g.room) : g.target?.name
  return `${g.trial?.course.route.name} · ${g.progress} → ${next}`
}

/** A pin in the index also works with the controller, without pointing at a canvas. */
export function mapPage(g: Guide, back: HTMLButtonElement, resume: () => void, view: 'here' | 'street' | 'routes' = 'here'): HTMLElement {
  const change = (to: typeof view): void => {
    const page = back.closest('.sheet')
    if (!page) return
    page.replaceChildren(mapPage(g, back, resume, to))
    back.focus({ preventScroll: true })
  }
  const inside = !!g.here && !!g.inside && !g.gear
  if (view === 'routes') return routesPage(g, back, resume, () => change('street'))
  if (view === 'here' && !g.gear && g.here && g.inside) return floorPage(g, g.here, g.inside, back, resume, () => change('street'))
  const canvas = h('canvas', { width: WIDTH * 3, height: HEIGHT * 3, 'aria-label': 'Street map. Your red arrow points the way you are looking.' })
  const set = (a: Destination | null): void => {
    if (a && (g.trial || !(a.building ? a.building.structure.standing : g.town.tower.standing))) return
    g.pin(a)
    resume()
  }
  const list = h('ol', { class: 'directory', 'aria-label': g.trial ? 'Finish or end the route to move the pin.' : 'Pick an address to pin' })
  const progress = g.inspections
  const hint = progress.count === progress.total ? `All ${progress.total} rooms inspected!`
    : progress.count ? `${progress.count}/${progress.total} rooms · Visit a whole floor for a bonus.` : 'Pin a stop. Walk through its door to earn a stamp.'
  const caption = h('p', { class: 'byline' }, g.trial ? routeNote(g) : hint)
  const heading = h('h2', {}, 'Field visits')
  const clear = h('button', { type: 'button', class: 'btn quiet', hidden: !g.target }, g.trial ? 'End route' : 'Clear pin')
  clear.addEventListener('click', () => set(null))
  // Keep the numbers in street order. Open the directory at the closest missing stamp.
  const nearby = g.target ? [] : g.addresses.filter(a => !a.visited && a.building.structure.standing)
    .sort((a, b) => g.metres(a) - g.metres(b)).slice(0, 3)
  g.addresses.forEach((a, i) => {
    const selected = g.target === a, distance = g.metres(a)
    const rooms = progress.progress(a)
    const status = !a.building.structure.standing ? 'Closed' : selected ? g.trial ? 'Next' : 'Pinned' : rooms || (a.visited ? 'Filed' : `${distance} m`)
    const label = `${i + 1}. ${a.name}, ${a.visited ? 'visited' : 'unvisited'}, ${distance} metres` + (rooms === '✓' ? ', all rooms' : rooms ? ', rooms ' + rooms : '') + (nearby[0] === a ? ', nearest unvisited' : '')
    const b = h('button', { type: 'button', 'aria-pressed': String(selected), class: a.visited ? 'checked' : '', 'aria-label': selected || status === 'Closed' ? label + ', ' + status : label },
      h('b', {}, String(i + 1)), h('span', {}, a.name), h('small', { class: status === '✓' ? 'tick' : '' }, status))
    b.disabled = !a.building.structure.standing
    if (nearby.includes(a)) b.classList.add(nearby[0] === a ? 'nearest' : 'nearby')
    if (g.trial) b.setAttribute('aria-disabled', 'true')
    b.addEventListener('click', () => set(a))
    b.addEventListener('focus', () => b.scrollIntoView({ block: 'nearest' }))
    list.append(h('li', {}, b))
  })
  const clock = h('button', { type: 'button', disabled: !g.town.tower.standing, 'aria-pressed': String(g.target === g.lookout),
    'aria-disabled': g.trial ? 'true' : undefined, 'aria-label': 'Clock tower. Climb six flights and ring the bell.' },
  h('b', {}, '★'), h('span', {}, 'Clock tower'), h('small', {}, !g.town.tower.standing ? 'Closed' : g.target === g.lookout ? 'Pinned' : 'Bell'))
  clock.addEventListener('click', () => set(g.lookout))
  clock.addEventListener('focus', () => clock.scrollIntoView({ block: 'nearest' }))
  list.append(h('li', {}, clock))
  revealPin(list)
  canvas.addEventListener('click', (e) => {
    const box = canvas.getBoundingClientRect()
    const x = (e.clientX - box.left) / box.width * WIDTH - WIDTH / 2, z = (e.clientY - box.top) / box.height * HEIGHT - HEIGHT / 2 + CENTRE
    if (Math.hypot(x - g.lookout.front.x, z - g.lookout.front.z + 3.2) < 5.3) return set(g.lookout)
    for (const a of g.addresses) {
      const [u, v] = bounds(a), { ry, w, d } = a.building.spec, side = Math.abs(Math.sin(ry)) > 0.5
      if (Math.abs(x - u) < (side ? d : w) / 2 && Math.abs(z - v) < (side ? w : d) / 2) return set(a)
    }
  })
  drawMap(canvas, g, false)
  return h('section', { class: g.trial ? 'atlas on-route' : 'atlas' }, h('header', {}, heading, h('b', {}, `${g.count} / ${g.addresses.length}`)),
    caption, h('div', { class: 'fold' }, canvas, list),
    h('footer', { class: 'row' }, back, inside && button('Rooms', () => change('here')),
      !g.trial && button('Routes', () => change('routes'), { class: 'routes-button' }), clear,
      !inside && h('span', {}, g.trial ? 'Finish the route to move the pin.' : 'The red arrow shows where you are.')))
}

/** A directory that uses the same floor plans, doors and visit records as the pocket map. */
function floorPage(g: Guide, address: Address, at: Inside, back: HTMLButtonElement, resume: () => void, street: () => void): HTMLElement {
  const floors = address.floors.filter(f => !f.rooms.length || f.rooms.some(r => !r.lost))
  let index = Math.max(0, floors.findIndex(f => f.level === at.level))
  const canvas = h('canvas', { width: 832, height: 832 })
  const list = h('ol', { class: 'directory', 'aria-label': g.trial ? 'Rooms along the route. Finish or end the route to move the pin.' : 'Pick a room to pin' })
  const heading = h('h2', { 'aria-live': 'polite' })
  const note = h('p', { class: 'byline', 'aria-live': 'polite' })
  const pin = (room: Suite | null): void => {
    if (room && g.trial) return
    g.pin(room ? address : null, room)
    resume()
  }
  const below = button('Down', () => turn(-1)), above = button('Up', () => turn(1))
  function turn(step: number): void {
    const floor = floors[index + step]
    if (!floor) return
    index += step
    const count = drawFloor(canvas, g, at, floor, pin)
    below.disabled = index === 0
    above.disabled = index + 1 >= floors.length
    heading.textContent = floorName(floor.level)
    note.textContent = g.trial ? routeNote(g) : `${address.name} · ${count}`
    list.replaceChildren()
    if (!floor.rooms.length) list.append(h('li', { class: 'byline' }, 'Open boardroom. The stairs continue on the far side of the rail.'))
    for (const room of floor.rooms) {
      if (room.lost) continue
      const checked = g.inspections.has(room)
      const title = !checked && room.room.secret ? 'Private room' : room.room.name
      const label = room.through ? roomName(room) : title
      const mark = room === g.room ? g.trial ? 'Next' : 'Pinned' : room === at.suite ? 'Here' : checked ? '✓' : ''
      const row = h('button', { type: 'button', class: checked ? 'checked' : '', 'aria-pressed': String(room === g.room),
        'aria-label': `${g.trial ? '' : 'Pin '}${roomName(room)}, ${title}, ${room === at.suite ? 'you are here' : checked ? 'visited' : 'unvisited'}${room === g.room ? ', ' + mark : ''}` },
      h('b', {}, room.through ? '↗' : String(room.number)), h('span', {}, label), h('small', {}, mark))
      if (g.trial) row.setAttribute('aria-disabled', 'true')
      row.addEventListener('click', () => pin(room))
      row.addEventListener('focus', () => row.scrollIntoView({ block: 'nearest' }))
      list.append(h('li', {}, row))
    }
    list.scrollTop = 0
    revealPin(list)
    if (step && (above.disabled || below.disabled)) (above.disabled ? below : above).focus()
  }
  turn(0)
  return h('section', { class: g.trial ? 'atlas floor-plan on-route' : 'atlas floor-plan' },
    h('header', {}, heading, below, above), note,
    h('div', { class: 'fold' }, canvas, list),
    h('footer', { class: 'row' }, back, button('Street', street),
      g.target ? button(g.trial ? 'End route' : 'Clear pin', () => pin(null), { class: 'quiet' }) : h('span', {}, 'Pick a room to pin it.')))
}

export function bearing(g: Guide): number {
  if (!g.target) return 0
  const p = g.door(g.target)
  return direction(Math.atan2(p.x - g.at.x, g.at.z - p.z) - g.heading)
}
