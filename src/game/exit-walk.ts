import type { Vector3 } from 'three'
import { clamp } from '../core/math.ts'
import type { Building } from '../world/building.ts'
import { FLIGHT, HALL_END, type Well } from '../world/interiors.ts'
import type { Wish } from './stride.ts'

interface Point { x: number; z: number }

/** Trace the two rails, rounding the end of the partition on each landing.
 * The last bend opens onto the street lobby instead of another flight. */
function route(b: Building, { x, run }: Well): Point[] {
  const steps: Point[] = [], radius = FLIGHT / 2
  const add = (a: number, depth: number): void => {
    const [x, , z] = b.shell.to(a, 0, -depth)
    steps.push({ x, z })
  }
  const bend = (side: number, depth: number): void => {
    for (let k = 0; k <= 4; k++) {
      const angle = Math.PI * k / 4
      add(x + side * radius * Math.cos(angle), depth + side * radius * Math.sin(angle))
    }
  }
  add(x + radius, HALL_END - .61)
  for (let f = b.structure.grid.floors - 1; f >= 0; f--) {
    bend(1, HALL_END + run + .14)
    if (f) bend(-1, HALL_END - .14)
  }
  const door = b.shell.doors.find(d => d.outside)
  if (door) {
    const exit = b.local(door.thing.home.p).x, hall = HALL_END - .96
    add(x - radius, hall + .22)
    add(x - radius + .22, hall)
    add(exit - .22, hall)
    add(exit, hall - .22)
    add(exit, 0)
  }
  return steps
}

/** Holding forward from the arrows gives the same help as the lighthouse
 * spiral. Only steer the requested stride. Every step still has to clear the
 * rail, the other occupants and the door. A look or a sidestep takes over. */
export class ExitWalk {
  private readonly roof?: Building
  private path?: Point[]
  private index = 0
  private manual = false

  constructor(buildings: readonly Building[]) {
    this.roof = buildings.find(b => b.spec.roof === 'bare')
  }

  stop(): void {
    if (this.path) this.manual = true
    this.path = undefined
  }

  follow(pos: Vector3, walk: Wish, forward: number): number | undefined {
    const b = this.roof, well = b?.shell.well
    if (forward < .2) {
      this.path = undefined
      this.manual = false
      return
    }
    if (!b || !well || this.manual) return
    if (!this.path) {
      if (Math.abs(pos.y - b.spec.h - 1) > .21) return
      const local = b.local(pos), { ry } = b.spec
      const across = local.x - well.x - FLIGHT / 2, depth = -local.z
      if (depth < 3.3 || depth > HALL_END || Math.abs(across) > Math.max(.56, 2 - depth * .2)) return
      if (-walk.x * Math.sin(ry) - walk.z * Math.cos(ry) < .87 * forward) return
      this.path = route(b, well)
      this.index = depth >= HALL_END - .61 ? 1 : 0
    }
    let p = this.path[this.index]
    while (p && Math.hypot(p.x - pos.x, p.z - pos.z) < .33) p = this.path[++this.index]
    if (!p) { this.stop(); return }
    const after = this.path[this.index + 1]
    const dx = p.x - pos.x, dz = p.z - pos.z, distance = Math.hypot(dx, dz)
    const yaw = Math.atan2(dx, -dz)
    // Start looking around the bend before reaching it. Slow down enough
    // that the view keeps pace with the walker around the half-circle.
    const straight = clamp((distance - .89) * 1.4)
    const speed = forward * (.59 + .41 * straight) / distance
    walk.x = dx * speed
    walk.z = dz * speed
    walk.run = 0
    if (!after) return yaw
    const lead = .8 * (1 - straight)
    return Math.atan2(dx + lead * (after.x - p.x), -dz - lead * (after.z - p.z))
  }
}
