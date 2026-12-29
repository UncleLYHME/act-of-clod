import { clamp } from '../../core/math.ts'

export const DISC = {
  x: -67.69, z: 86.4, radius: 2.265, deck: .235, lip: .187, boss: .835,
  line: 3.41, speed: 4.55, pad: 5.43,
} as const
const { abs, max, sign } = Math
const { speed } = DISC
/** Moment of the steel frame and deck, in kg m². */
const STEEL = 538, PERSON = 75

/** Pumping the centre handle winds a one-way clutch. Direct hits
 * further out can also slow it or reverse it. Carry angular momentum
 * when a rider steps in or out without letting the hub run away. */
export class Spin {
  angle = 0
  rate = 0
  private load = 0
  private push = 0

  reset(): void {
    this.angle = this.rate = this.push = this.load = 0
  }

  pump(): void {
    this.push = (this.rate < -.15 ? -1 : 1) * 2.875
  }

  shove(torque: number): void {
    this.push = clamp(this.push + torque, -3.4, 3.4)
  }

  /** Transfer angular momentum relative to the moving surface. A
   * passenger travelling with it adds none, even on repeated hits. */
  strike(x: number, z: number, vx: number, vz: number, mass: number): boolean {
    const r = Math.hypot(x, z)
    if (r < .04) return false
    // Contacts report the mass centre. A lorry cannot hit the deck
    // any further out than its rim.
    const arm = Math.min(r, DISC.radius)
    const relative = (z * vx - x * vz) / r - arm * this.rate
    if (abs(relative) < .45) return false
    this.shove(mass * arm * relative / (STEEL + this.load + mass * arm * arm))
    return true
  }

  step(h: number, radius: number, tangent: number): number {
    const load = radius * radius * PERSON
    if (load) {
      const carried = this.load ? this.rate * this.load : abs(tangent) > .25 ? radius * PERSON * tangent : 0
      this.rate = (STEEL * this.rate + carried) / (STEEL + load)
    }
    this.load = load
    // Spread a shove over the wrist's follow-through.
    const drive = sign(this.push) * Math.min(abs(this.push), h * 22)
    this.push -= drive
    this.rate = clamp(this.rate + drive, -speed, speed)
    const before = this.rate
    this.rate = sign(before) * max(0, abs(before) - h * (.181 + .112 * abs(before) + .014 * before * before))
    const sweep = (before + this.rate) * h / 2
    this.angle += sweep
    return sweep
  }
}

const { radius, deck, lip, boss } = DISC

/** Sweep the centre of a round heel over the bevel. At the join the
 * heel rolls around the corner before it touches the 45° slope. */
export function surface(r: number, heel: number): number {
  const d = Math.max(0, r - radius + lip)
  const drop = d < heel * Math.SQRT1_2 ? heel - Math.sqrt(heel * heel - d * d) : d - heel * (Math.SQRT2 - 1)
  return max(0, deck - drop)
}

/** Resolve the deck and its guard in one frame. A planted passenger
 * turns with pivot() after the stride. For someone jumping, it is
 * the rail that has moved under them instead. */
export function confine(p: { x: number; y: number; z: number }, heel: number, half: number, planted: boolean,
  rise: number, angle: number, sweep: number): boolean {
  let r = Math.hypot(p.x, p.z)
  const feet = p.y - half
  let top = surface(r, heel)
  // A descending shoe can land on the cap or a bar. As it rolls
  // over the edge, only the part below the rim needs clearance.
  const wall = (height: number, gap: number) => {
    if (gap >= heel) return
    const edge = Math.max(0, gap)
    const lip = height - heel + Math.sqrt(heel * heel - edge * edge)
    if (feet >= lip - .112 && gap < .75 * heel) {
      top = max(top, lip)
      return
    }
    const y = clamp(feet + heel - height, 0, heel)
    return Math.sqrt(heel * heel - y * y)
  }
  const hub = wall(1.428, r - boss)
  if (hub && r < boss + hub) {
    const dir = Math.atan2(p.x, p.z)
    r = boss + hub
    p.x = r * Math.sin(dir)
    p.z = r * Math.cos(dir)
  }
  const board = rise <= 0 && (feet <= top || planted && feet < top + .096)
  const a = angle - (board || planted ? sweep : 0)
  // Nearest of four radial handrails, with a rounded outer post.
  const quarter = Math.PI / 2
  const rail = a + (Math.floor((Math.atan2(p.x, p.z) - a) / quarter) + .5) * quarter
  const s = Math.sin(rail), c = Math.cos(rail)
  const along = clamp(p.x * s + p.z * c, .992, 1.902)
  const dx = p.x - along * s, dz = p.z - along * c, d = Math.hypot(dx, dz)
  const bar = wall(1.342, d - .059)
  if (bar && d < .059 + bar) {
    const clearance = .059 + bar
    if (d > .0001) {
      p.x += dx * (clearance / d - 1)
      p.z += dz * (clearance / d - 1)
    } else {
      p.x += clearance * c
      p.z -= clearance * s
    }
  }
  if (rise > 0 || !top || feet > top + (planted ? .096 : 0)) return false
  p.y = half + top
  return true
}
