import { floorName, type Guide, type Inside, type Storey } from '../game/guide.ts'
import { REST } from '../launcher/sling.ts'
import type { Building } from '../world/building.ts'
import type { Suite } from '../world/shell.ts'
import { ROOM } from '../world/facade.ts'
import { boardroomAbove, FLIGHT, HALL_END, levelOf, openStair, PIER } from '../world/interiors.ts'

const INK = '#1c2444', PAPER = '#fff4d7', GOLD = '#ffd447', GREEN = '#177359'
const ARROW = new Path2D('M0 -21L15 14 0 9 -15 14Z')
const TICK = new Path2D('M-10 -1L-3 6 10 -8')
const STAIRS = new Path2D('M0 13V-13M-6 -5L0 -13 6 -5')
const TARGET = '#f39732', STAMP_RED = '#cf302d'

/** Match the orientation of the landings below. The player can see the
 * stair opening even when the pencils are facing the opposite way. */
export function drawRoof(canvas: HTMLCanvasElement, g: Guide, b: Building): void {
  const ctx = canvas.getContext('2d'), { well } = b.shell
  if (!ctx || !well) return
  const { w, d, ry } = b.spec, scale = Math.min(282 / w, 248 / d)
  const x = (a: number) => 160 + a * scale, y = (z: number) => 181 + (d / 2 + z) * scale
  const sling = b.local(REST), at = b.local(g.at)
  ctx.setTransform(canvas.width / 320, 0, 0, canvas.height / 320, 0, 0)
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, 320, 320)
  ctx.fillStyle = INK
  ctx.font = '900 34px "Nunito Variable", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('Sling roof', 160, 38)
  ctx.strokeStyle = INK
  ctx.lineWidth = 6
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.fillStyle = '#b5c6d9'
  ctx.fillRect(x(-w / 2), y(-d), w * scale, d * scale)
  ctx.strokeRect(x(-w / 2), y(-d), w * scale, d * scale)
  ctx.beginPath()
  ctx.arc(x(sling.x), y(sling.z), 3.4 * scale, 0, Math.PI * 2)
  ctx.fillStyle = '#dfa47b'
  ctx.fill()
  ctx.stroke()
  const left = x(well.x - FLIGHT), top = y(-well.end), width = 2 * FLIGHT * scale
  ctx.fillStyle = GOLD
  ctx.fillRect(left, top, width, y(-HALL_END) - top)
  ctx.strokeRect(left, top, width, y(-HALL_END) - top)
  for (let j = 1; j <= 4; j++) {
    ctx.fillStyle = INK
    ctx.fillRect(left, top + j * 18, width, 5)
  }
  ctx.fillStyle = GREEN
  ctx.fillText('EXIT', left + width + 53, top + 44)
  ctx.save()
  ctx.translate(x(well.x + FLIGHT / 2), y(-HALL_END + 1.59))
  ctx.strokeStyle = INK
  ctx.lineWidth = 13
  ctx.stroke(STAIRS)
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 7
  ctx.stroke(STAIRS)
  ctx.restore()
  cursor(ctx, x(at.x), y(at.z), g.heading + ry)
  const label = 'Sling roof. Follow the gold arrows to the stairs. Street at the bottom.'
  if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label)
}

function cursor(ctx: CanvasRenderingContext2D, x: number, y: number, yaw: number, small = false): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(yaw)
  if (small) ctx.scale(.56, .56)
  ctx.strokeStyle = INK
  ctx.lineWidth = 10
  ctx.stroke(ARROW)
  ctx.strokeStyle = PAPER
  ctx.lineWidth = 4
  ctx.stroke(ARROW)
  ctx.fillStyle = STAMP_RED
  ctx.fill(ARROW)
  ctx.restore()
}

/** Which door to make for on this floor. A different address needs an exit. */
function goal(g: Guide, storey: Storey): Suite | undefined {
  if (g.target === g.here && g.room) return g.room
  const street = g.streetExit ?? (!g.target || !g.here || g.here.front.distanceTo(g.door(g.target)) <= g.here.rear.distanceTo(g.door(g.target)))
  return storey.rooms.find(r => r.through && r.front === street)
}

/** Keep the frontage at the bottom, like a fire escape plan. Use the same door
 * centres as the collision shapes, including the offset doors beside a stair. */
export function drawFloor(canvas: HTMLCanvasElement, g: Guide, room: Inside, plan?: Storey, pick?: (room: Suite) => void): string {
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const storey = plan ?? g.here?.floors[room.level]
  if (!storey) return ''
  const { building: b, level } = storey, { shell, spec, structure } = b, { w, d } = spec
  const { well } = shell, width = 320, height = 320, { cols } = structure.grid
  const floor = level - levelOf(spec, 0), office = boardroomAbove(spec) && level === 2
  const title = floorName(level)
  const here = level === room.level
  const between = here && g.flight !== null ? g.flight : null
  const delta = g.target ? between === null ? g.goalFloor - level : g.goalFloor > between ? 1 : -1 : 0
  const end = g.target && !delta ? goal(g, storey) : null
  // Leave the top line for the storey. A wide plan can be slightly stretched
  // so that even the narrowest rear suites stay visible on a phone.
  const scale = Math.min((width - 32) / w, (height - 84) / d)
  const sx = Math.min(scale * 1.32, (width - 32) / w), sy = Math.min(scale * 1.32, (height - 84) / d)
  const x = (a: number): number => width / 2 + a * sx
  const y = (z: number): number => height / 2 + (plan ? 0 : 25) + (d / 2 - z) * sy
  const box = (a: number, z: number, wide: number, deep: number, colour: string, edge = false): void => {
    ctx.fillStyle = colour
    ctx.fillRect(x(a), y(z + deep), wide * sx, deep * sy)
    if (edge) {
      ctx.strokeStyle = INK
      ctx.lineWidth = 5
      ctx.strokeRect(x(a), y(z + deep), wide * sx, deep * sy)
    }
  }
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, width, height)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.fillStyle = INK
  ctx.font = `900 ${plan ? 21 : 34}px "Nunito Variable", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const roof = spec.roof === 'bare' && floor + 1 === structure.grid.floors
  const span = between === null ? title : `${between || 'G'} ↔ ${roof && between === level ? 'Roof' : between + 1}`
  ctx.fillText(plan ? (office ? 'Boardroom' : roof ? 'Yard · Stairs to roof' : 'Yard') : span, width / 2, plan ? 22 : 30)
  if (plan) ctx.fillText('Street', width / 2, height - 20)
  box(-w / 2, 0, w, d, office ? '#a6d9c7' : PAPER, true)
  let visited = 0, lost = 0
  const count = storey.rooms.length
  const hits: { left: number; top: number; right: number; bottom: number; s: Suite }[] = []
  if (!office) for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
    const cell = structure.index({ f: floor, c, r }), s = shell.rooms.get(cell)
    if (!s) continue
    const checked = g.inspections.has(s)
    if (checked) visited++
    const a = shell.bay(cell).x, z = r ? HALL_END : 0, door = a + s.doorX
    if (s.lost) {
      box(a - s.w / 2, z, s.w, s.deep, '#8c7a75', true)
      lost++
      continue
    }
    box(a - s.w / 2, z, s.w, s.deep, s === end ? TARGET : s === room.suite ? '#ffd696' : checked ? '#9ddbc3' : '#b5c6d7', true)
    if (s.shop && c) box(a - s.w / 2 - 0.35, 0.32, 0.7, ROOM - 0.64, checked ? '#9ddbc3' : '#b5c6d7')
    box(door - 0.62, (r ? HALL_END : ROOM) - 0.34, 1.24, 0.68, PAPER)
    if (s.through) {
      const exit = r ? d : 0
      box(door - 0.94, exit - 0.32, 1.88, 0.64, GOLD, true)
    }
    if (plan) {
      hits.push({ left: x(a - s.w / 2), top: y(z + s.deep), right: x(a + s.w / 2), bottom: y(z), s })
      ctx.fillStyle = INK
      ctx.font = '900 15px "Nunito Variable", sans-serif'
      const name = s.through ? 'Exit' : String(s.number)
      let label = y(z + s.deep / 2)
      if (here && room.suite === s && Math.abs(y(-b.local(g.at).z) - label) < 19) label += y(-b.local(g.at).z) > label ? -s.deep * sy / 4 : s.deep * sy / 4
      ctx.fillText(name, x(a), label, s.w * sx - 6)
    } else if (checked && s !== end) {
      ctx.save()
      ctx.translate(x(a), y(z + s.deep / 2))
      ctx.lineWidth = 6.5
      ctx.strokeStyle = GREEN
      ctx.stroke(TICK)
      ctx.restore()
    }
  }
  if (pick) canvas.onclick = e => {
    const rect = canvas.getBoundingClientRect()
    const u = (e.clientX - rect.left) * width / rect.width, v = (e.clientY - rect.top) * height / rect.height
    const hit = hits.find(r => u >= r.left && u <= r.right && v >= r.top && v <= r.bottom)
    if (hit) pick(hit.s)
  }
  if (well) {
    const { x: a, end } = well
    const up = floor + 1 < structure.standing || openStair(spec)
    if (!office && end < d) {
      // Two arches on each side open into a second hall behind the steps.
      for (const side of [-1, 1]) for (const offset of [0.25, 0.75]) {
        const length = (d - end - 3 * PIER) / 2
        box(a + side * FLIGHT - 0.47, end + (d - end) * offset - length / 2, 0.94, length, PAPER)
      }
    }
    box(a - FLIGHT, HALL_END, FLIGHT * 2, end - HALL_END, GOLD, true)
    for (const side of [-1, 1]) {
      const open = between !== null || (side < 0 ? up : level > 0)
      const center = a + side * FLIGHT / 2
      if (!open) {
        box(center - FLIGHT / 2, HALL_END, FLIGHT, end - HALL_END, INK)
        continue
      }
      if (delta && (between !== null || delta * side < 0)) box(center - FLIGHT / 2, HALL_END, FLIGHT, end - HALL_END, TARGET)
      box(center - FLIGHT * 0.39, HALL_END - 0.3, FLIGHT * 0.78, 0.6, GOLD)
      ctx.save()
      ctx.translate(x(center), y((end + HALL_END) / 2))
      ctx.scale(Math.min(1, FLIGHT * sx / 20), -side)
      ctx.strokeStyle = INK
      ctx.lineWidth = 5
      ctx.stroke(STAIRS)
      ctx.restore()
    }
  }
  if (here) {
    const at = b.local(g.at), depth = -at.z
    if (g.target && (end || delta && well)) {
      const hall = (ROOM + HALL_END) / 2
      let door = end ? b.local(end.at).x + end.doorX : (well?.x ?? 0) - Math.sign(delta) * FLIGHT / 2
      let z = end?.front ? ROOM - 0.68 : HALL_END + 0.68
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(x(at.x), y(depth))
      if (between !== null && well) {
        // Cover both flights. Change sides only on the flat landing.
        const turn = HALL_END + well.run + 0.6
        door = well.x + Math.sign(delta) * FLIGHT / 2
        z = hall
        if ((at.x - well.x) * delta < 0 || depth >= HALL_END + well.run) {
          ctx.lineTo(x(at.x), y(turn))
          ctx.lineTo(x(door), y(turn))
        }
      } else if (room.suite === end && end?.through) {
        z = end.front ? 0 : d
        ctx.lineTo(x(door), y(depth))
      } else {
        if (room.suite) {
          const own = b.local(room.suite.at).x + room.suite.doorX
          ctx.lineTo(x(own), y(depth))
          ctx.lineTo(x(own), y(hall))
        } else if (well && depth > well.end && Math.abs(at.x - well.x) < FLIGHT) {
          const arch = well.end + (d - well.end) * (depth < (well.end + d) / 2 ? 0.25 : 0.75)
          const side = door < well.x ? -1 : 1
          const passage = storey.rooms.find(s => s.number % 100 === (side < 0 ? 2 : 4))
          const via = passage ? b.local(passage.at).x + passage.doorX : well.x + side * (FLIGHT + 0.85)
          ctx.lineTo(x(at.x), y(arch))
          ctx.lineTo(x(via), y(arch))
          if (passage === end) z = arch
          else ctx.lineTo(x(via), y(hall))
        } else if (depth > HALL_END) ctx.lineTo(x(at.x), y(hall))
        if (room.suite !== end && z < (well?.end ?? d)) ctx.lineTo(x(door), y(hall))
      }
      ctx.lineTo(x(door), y(z))
      ctx.lineWidth = plan ? 2.6 : 4.4
      ctx.strokeStyle = INK
      ctx.setLineDash([5, 7])
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x(door), y(z), plan ? 5 : 9, 0, Math.PI * 2)
      ctx.fillStyle = GOLD
      ctx.fill()
      ctx.setLineDash([])
      ctx.stroke()
      ctx.restore()
    }
    cursor(ctx, x(at.x), y(-at.z), g.heading + spec.ry, !!plan)
  }
  const tally = count ? `${visited}/${count} rooms` : 'Boardroom'
  const description = `${g.here?.name}, ${plan ? title : span}, ${tally}. Street at the bottom. Stairs in yellow, visited rooms in green.${g.target && here ? ' ' + g.instruction : ''}`
  if (canvas.getAttribute('aria-label') !== description) canvas.setAttribute('aria-label', description)
  return plan && lost ? `${tally} · ${lost} closed` : tally
}

/** Plan of the two stairs winding round the clock mechanism. The dark block
 * changes sides at the bottom and top, where there is only one way through. */
export function drawTower(canvas: HTMLCanvasElement, g: Guide, tower: NonNullable<Guide['tower']>): string {
  const c = canvas.getContext('2d'), down = g.downTower
  if (!c) return ''
  const { side, depth, stage, deck } = tower
  const title = down ? 'Exit' : 'Bell'
  c.setTransform(canvas.width / 320, 0, 0, canvas.height / 320, 0, 0)
  c.fillStyle = PAPER
  c.fillRect(0, 0, 320, 320)
  c.strokeStyle = INK
  c.lineWidth = 7
  c.fillStyle = '#b5c6d7'
  c.fillRect(24, 24, 272, 272)
  c.strokeRect(24, 24, 272, 272)
  const pos = (x: number): number => 160 + 45 * x
  if (deck) {
    c.fillStyle = GOLD
    c.beginPath()
    c.arc(160, 160, 46, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    c.fillStyle = STAMP_RED
    c.beginPath()
    c.arc(160, 211, 11, 0, Math.PI * 2)
    c.fill()
    c.stroke()
  } else {
    c.fillStyle = INK
    c.fillRect(112, 93, 96, 134)
  }
  for (const dir of [-1, 1]) {
    if (deck && dir < 0) continue
    const centre = pos(dir * 1.95), blocked = !stage && depth <= -1.48 && dir > 0
    c.fillStyle = blocked ? INK : (dir > 0) === down ? GOLD : PAPER
    c.fillRect(centre - 31, 94, 62, 132)
    if (blocked) continue
    c.save()
    c.translate(centre, 160)
    c.scale(2, dir * (down ? 2 : -2))
    c.lineWidth = 4
    c.stroke(STAIRS)
    c.restore()
  }
  c.save()
  c.translate(pos(side), pos(-depth))
  c.rotate(g.heading)
  c.lineWidth = 10
  c.stroke(ARROW)
  c.strokeStyle = PAPER
  c.lineWidth = 4
  c.stroke(ARROW)
  c.fillStyle = STAMP_RED
  c.fill(ARROW)
  c.restore()
  c.fillStyle = !stage ? '#1a855f' : INK
  c.fillRect(119, 285, 82, 13)
  const summary = `Clock tower, landing ${stage} of 6. Follow the arrows to the ${down ? 'street exit' : 'bell'}.`
  if (canvas.getAttribute('aria-label') !== summary) canvas.setAttribute('aria-label', summary)
  return title
}
