import { Vector3 } from 'three'
import { clamp } from '../../core/math.ts'
import { sign } from '../../gfx/signs.ts'
import type { Carrier } from '../../physics/carry.ts'
import type { Thing } from '../../physics/thing.ts'
import { skin } from '../city/contents.ts'
import type { Site } from '../context.ts'
import { Gate } from './gate.ts'
import { cage, shaft } from './liftkit.ts'
import { face, type Line, type Stop } from './lines.ts'

const GROUND = .025

/** A step-free platform entrance. Approach either landing to request the
 * lift. A fresh entry is needed to go back, so passengers can linger. */
export class Elevator implements Carrier {
  readonly body: Thing
  private readonly s: Site
  private readonly height: number
  private readonly landing: Gate[]
  private readonly position: Vector3
  private readonly dx: number
  private readonly dz: number
  private floor = 0
  private to = 0
  private door = 1
  private travel = 0
  private dwell = 0
  private inside = false
  private delivered = false
  private ridden = false

  constructor(s: Site, line: Line, stop: Stop) {
    this.s = s
    const { floor } = line, { x, z } = stop.lift
    this.height = floor
    const ry = face(line, stop)
    const dx = this.dx = Math.round(Math.sin(ry)), dz = this.dz = Math.round(Math.cos(ry))
    const at = [x, 0, z] as const
    s.goods.of('station-tower-' + floor, b => shaft(b, floor), at, ry, b => shaft(b, floor, true))
    const h = floor + 2.48
    s.add({ name: stop.name + ' lift shaft', nature: 'fixed', cover: 'building', value: 0, at, ry, shapes: [
      { kind: 'box', half: [.1, h / 2, 1.19], at: [-1.24, h / 2, 0] },
      { kind: 'box', half: [.1, h / 2, 1.19], at: [1.24, h / 2, 0] },
      { kind: 'box', half: [1.15, h / 2, .048], at: [0, h / 2, -1.13] },
      { kind: 'box', half: [1.15, (floor - 2.49) / 2, .05], at: [0, (floor + 2.49) / 2, 1.12] },
      { kind: 'box', half: [1.36, .369, 1.25], at: [0, h + .41, 0] },
    ] })
    this.landing = [GROUND, floor].map(y => new Gate(s, x + dx * 1.114, y, z + dz * 1.114, ry))
    const name = sign([line.name.toUpperCase() + ' LINE', stop.name], 2.52, .72,
      { res: 120, ink: '#fff7e0', bg: '#' + line.colour.toString(16).padStart(6, '0'), border: '#ffc04a', backlit: true })
    name.position.set(x + dx * 1.238, 2.927, z + dz * 1.238)
    name.rotation.y = ry
    s.scene.add(name)

    const base = [x, GROUND, z] as const
    this.position = new Vector3(...base)
    const id = s.goods.of('station-cage', b => cage(b), base, ry, b => cage(b, true))
    this.body = s.add({ name: stop.name + ' lift', nature: 'moved', cover: 'street', value: 0, grip: Infinity, blastProof: true,
      at: base, ry, skin: skin(s, id), shapes: [
        { kind: 'box', half: [1.09, .08, 1.023], at: [0, -.08, 0] },
        { kind: 'box', half: [1.09, .07, 1.023], at: [0, 2.35, 0] },
      ], onKnock: t => { t.knocked = false }, onReset: () => this.reset() })
    this.reset()
  }

  private reset() {
    this.position.y = GROUND
    this.floor = this.to = this.travel = this.dwell = 0
    this.door = 1
    this.ridden = this.delivered = this.inside = false
    this.body.before.setScalar(0)
    this.landing[0]!.open(1)
    this.landing[1]!.open(0)
  }

  private front(p: Vector3) {
    return (p.x - this.position.x) * this.dx + (p.z - this.position.z) * this.dz
  }

  private side(p: Vector3) {
    return Math.abs((p.x - this.position.x) * this.dz - (p.z - this.position.z) * this.dx)
  }

  approach(p: Vector3) {
    const z = this.front(p)
    return this.side(p) < 1.45 && z > -1.13 && z < 3.8 && p.y > -.05 && p.y < this.height + 2.31
  }

  carries(p: Vector3) {
    return this.to !== this.floor && !this.door && this.side(p) < 1.09 && Math.abs(this.front(p)) < 1.01 &&
      p.y > this.position.y + .35 && p.y < this.position.y + 2
  }

  hint(p: Vector3) {
    if (this.delivered && this.inside) return this.floor ? 'Walk out onto the platform' : 'Walk out to the street'
    if (this.to !== this.floor && !this.inside) return 'Lift arriving'
    return (this.inside ? this.to || !this.floor : p.y < this.height / 2) ? 'Lift to trains' : 'Lift to street'
  }

  enclose(p: Vector3, r: number, half: number, planted: boolean, rise: number) {
    p.x = clamp(p.x, r - 1, 1 - r)
    p.z = clamp(p.z, r - 1, 1 - r)
    if (p.y > 2.27 - half) p.y = 2.27 - half
    if (rise > 0 || !planted && p.y > half + .022) return false
    p.y = half
    return true
  }

  step(h: number, p?: Vector3) {
    const near = p && this.approach(p)
    const level = near && p.y > this.height / 2 ? 1 : 0
    const entered = !!near && Math.abs(this.front(p)) < .799 && this.side(p) < .96 &&
      p.y >= this.position.y + .34 && p.y <= this.position.y + 1.96
    const threshold = near && Math.abs(this.front(p) - 1.11) < .316 && this.side(p) < 1.26
    this.inside = entered
    const at = this.position
    this.body.before.setScalar(0)
    if (this.floor === this.to) {
      this.door = Math.min(1, this.door + h / .51)
      if (!entered && !threshold) this.delivered = false
      if (this.door === 1 && !this.delivered) {
        if (entered) {
          this.dwell += h
          if (this.dwell >= .26) {
            this.ridden = true
            this.to = 1 - this.floor
          }
        } else {
          this.dwell = 0
          if (near && level !== this.floor && Math.abs(p.y - (level ? this.height : 0) - .88) < .73) {
            this.ridden = false
            this.to = level
          }
        }
      }
    } else if (this.door > 0) {
      if (this.ridden && !entered || threshold && level === this.floor) {
        this.to = this.floor
        this.dwell = 0
      } else this.door = Math.max(0, this.door - h / .51)
    } else {
      this.travel = Math.min(1, this.travel + h * 4.9 / (this.height + 1.83))
      const t = this.travel, k = t * t * (3 - 2 * t)
      at.y = GROUND + (this.height - GROUND) * (this.to ? k : 1 - k)
      this.body.before.copy(at).sub(this.body.body.translation()).multiplyScalar(1 / h)
      this.body.body.setNextKinematicTranslation(at)
      if (t === 1) {
        this.floor = this.to
        this.dwell = this.travel = 0
        this.delivered = entered
        this.s.sound.play('ding', { at, k: .44 })
      }
    }
    this.landing[this.floor]!.open(this.door)
  }
}
