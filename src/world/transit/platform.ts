import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { bench } from '../props.ts'
import { Machine } from '../city/machine.ts'
import { awning } from './awning.ts'
import { Elevator } from './elevator.ts'
import { Gate } from './gate.ts'
import type { Headway } from './headway.ts'
import { BACK, CALL_OFFSET, EDGE, OFFSET, SPAN, face, sideOf, stationAt, type Line, type Side, type Stop } from './lines.ts'

const ink = 0x193b45, teal = 0x237575, amber = 0xffb726, paper = 0xfcf0d9
const tag = (l: Line) => '#' + l.colour.toString(16).padStart(6, '0')

function panel(s: Site, title: string[], x: number, y: number, z: number, turn: number, w: number, h: number, bg: string) {
  const name = sign(title, w, h, { bg, ink: '#fffae5', border: '#ffc343', res: 99, backlit: true })
  name.position.set(x, y, z)
  name.rotation.y = turn
  s.scene.add(name)
}

/** Pick the departure direction from the two posts bracketing the
 * boarding gate. There is only one outbound service at a terminus. */
function request(s: Site, run: Headway, i: number, d: Side) {
  const line = run.line, stop = line.stops[i]!
  const to = line.stops.at(d === 1 ? -1 : 0)!
  if (to === stop) return
  const { x, z } = stationAt(line, stop, EDGE + .39, CALL_OFFSET * d)
  const turn = face(line, stop) + Math.PI
  const y = line.floor, at = [x, y, z] as const
  s.goods.of('train post', b => {
    b.box(.226, 1.37, .214, 0, .685, 0, teal, LOOK.enamel, .024)
    b.box(.336, .49, .28, 0, 1.14, .069, paper, LOOK.paint, .03)
    b.cyl(.113, .113, .073, 0, 1.145, .226, amber, LOOK.lamp, 12, { rx: Math.PI / 2 })
    b.box(1.31, .418, .097, 0, 1.588, 0, ink, LOOK.metal, .024)
  }, at, turn)
  panel(s, [to.name], x + Math.sin(turn) * .052, y + 1.588, z + Math.cos(turn) * .052, turn, 1.296, .402, tag(line))
  const post = s.add({ name: 'Platform button', at, ry: turn, nature: 'fixed', value: 0, cover: 'street',
    shapes: [{ kind: 'box', half: [.156, .723, .164], at: [0, .723, .03] },
      { kind: 'box', half: [.65, .2, .05], at: [0, 1.586, 0] }] })
  const button = new Machine(s, post, 'Train to ' + to.name, 'Call', [0, y + 1.145, .258])
  button.use = customer => {
    run.call(i, d)
    button.play('ding')
    customer.say('Next train to ' + to.name)
  }
}

function platform(s: Site, line: Line, stop: Stop) {
  const { floor, across } = line
  const centre = stationAt(line, stop, 0), turn = face(line, stop), flip = sideOf(line, stop)
  // In plan view +Z points from the street to the train. The short
  // bridge over the pavement stops at the sill of the lift car.
  const lx = ((across ? stop.lift.x : stop.lift.z) - stop.at) * flip
  const shapes: Shape[] = [], b = s.scenery
  const box = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2], at: [x, y, z] })
  function slab(x: number, start: number, end: number, w: number) {
    const z = -(start + end) / 2, d = end - start
    b.box(w, .34, d, x, -.17, z, 0xb4aaa0, LOOK.paving, 0)
    b.box(w, .26, d, x, -.47, z, line.colour, LOOK.enamel, 0)
    box(x, -.3, z, w, .6, d)
  }
  function rail(x: number, z: number, length: number, vertical = false) {
    if (length <= .071) return
    box(x, .543, z, vertical ? .089 : length, 1.086, vertical ? length : .089)
    b.at(x, 0, z, vertical ? Math.PI / 2 : 0, () => {
      for (const h of [.23, .63, 1.055]) b.box(length, .071, .081, 0, h, 0, h > 1 ? amber : ink, LOOK.metal, 0)
      const n = Math.ceil(length / 1.49)
      for (let i = 0; i <= n; i++) b.box(.083, 1.08, .086, length * (i / n - .5), .54, 0, teal, LOOK.metal, 0)
    })
  }
  const approach = OFFSET - 1.017
  const stairSide = !stop.change ? 0 : stop.at > 14 ? -1 : 1
  // Keep the interchange end completely open. The stairs ascend on
  // the west edge of the high line to a gap in its end rail.
  const shelter = stop.change && !across ? -stairSide * flip * 4.34 : -flip * 4.34
  b.at(centre.x, floor, centre.z, turn, () => {
    slab(0, EDGE, BACK, SPAN * 2)
    slab(lx, BACK, approach, 2.38)
    b.box(SPAN * 2, .016, .246, 0, .008, -EDGE - .142, amber, LOOK.enamel, 0)
    for (const e of [-1, 1]) {
      const jamb = e * 1.127
      b.box(.126, 3.44, .138, jamb, 1.72, -EDGE - .065, teal, LOOK.enamel, 0)
      b.box(.056, 3.32, .082, e * 1.061, 1.66, -EDGE - .052, ink, LOOK.metal, 0)
      b.box(.155, .149, .162, jamb, 3.49, -EDGE - .065, amber, LOOK.lamp, 0)
      box(jamb, 1.711, -EDGE - .065, .164, 3.422, .138)
      rail(e * (SPAN + 1.117) / 2, -EDGE - .066, SPAN - 1.117)
      const change = stop.change && !across && e === stairSide * flip
      const end = change ? 2.31 : BACK
      rail(e * (SPAN - .04), -(EDGE + end) / 2, end - EDGE, true)
      const cut = stop.change && across && e === flip ? 5.59 : SPAN
      rail((lx + e * (cut + 1.19)) / 2, -BACK + .042, cut - 1.19 - e * lx)
      rail(lx + e * 1.15, -(BACK + approach) / 2, approach - BACK, true)
    }
    b.box(2.24, .015, .124, lx, .007, -approach + .128, amber, LOOK.enamel, 0)
    if (lx) b.box(Math.abs(lx) + .135, .014, .146, lx / 2, .007, -3.427, paper, LOOK.paint, 0)
    b.box(.148, .016, approach - 3.44, lx, .008, -(approach + 3.44) / 2, paper, LOOK.paint, 0)
    for (const r of [-1, 1]) b.box(.71, .014, .12, .26 * r, .007, -2.57, paper, LOOK.paint, 0, { ry: r * .72 })
  })

  const { x, z } = stationAt(line, stop, 3, shelter * flip)
  s.goods.of('station-awning', b => awning(b), [x, floor, z], turn, b => awning(b, true))
  box(shelter, 2.763, -3, 5.72, .535, 2.218)
  for (const e of [-1, 1])
    shapes.push({ kind: 'post', r: .108, h: 2.79, at: [shelter + 2.25 * e, 1.395, -3.98] })
  panel(s, [stop.name.toUpperCase()], x + 1.139 * Math.sin(turn), floor + 2.42, z + 1.139 * Math.cos(turn), turn, 4.224, .441, tag(line))
  const seat = stationAt(line, stop, 3.774, shelter * flip)
  bench(s, [seat.x, seat.z, turn], floor)
  if (stop.change) {
    const info = stationAt(line, stop, 4.131, shelter * flip)
    const word = across ? 'Up' : 'Down'
    panel(s, [word + ' the stairs', stop.change + ' line'], info.x, floor + 1.75, info.z, turn, 3.11, .65, '#183952')
  }
  s.add({ name: stop.name + ' platform', nature: 'fixed', cover: 'street', at: [centre.x, floor, centre.z],
    ry: turn, shapes, value: 80 })
}

export class Platform {
  readonly lift: Elevator
  readonly stop: Stop
  readonly gate: Gate

  constructor(s: Site, run: Headway, index: number) {
    const line = run.line
    const stop = this.stop = line.stops[index]!
    platform(s, line, stop)
    this.lift = new Elevator(s, line, stop)
    const { x, z } = stationAt(line, stop, EDGE + .05)
    this.gate = new Gate(s, x, line.floor, z, face(line, stop))
    for (const d of [-1, 1] as const) request(s, run, index, d)
  }
}
