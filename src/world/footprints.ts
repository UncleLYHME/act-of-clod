import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import type { Ragdoll } from '../actor/ragdoll.ts'
import { TREAD } from '../audio/tread.ts'
import { ROLLER, type Soles } from '../actor/soles.ts'
import { impressions, PRINT } from './impressions.ts'
import { onRoad } from '../life/pavement.ts'
import { FEET, RAPIER } from '../physics/physics.ts'
import type { Site } from './context.ts'
import { BASIN_Z, RIM, WATER } from './basin.ts'
import { shallows, TIDE } from './harbour/chart.ts'

const LIFE = 11
const middle = new THREE.Vector3()
const drawing = () => ({ from: new THREE.Vector3(), yaw: 0, down: false, snow: false })
const matrix = new THREE.Matrix4(), heel = new THREE.Vector3()

/** A heel press transfers a little less water each time. Impressions
 * in snow linger while the loose surface settles. The simulation can
 * slow down or stop without the prints racing ahead. */
export class Footprints {
  private readonly site: Pick<Site, 'scene' | 'physics'>
  private readonly down = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
  private readonly trail = impressions()
  private readonly wheels = [drawing(), drawing()]
  private readonly wet = [0, 0]
  private readonly support = new Map<number, Collider[]>()
  private next = 0
  private last = 0

  constructor(site: Pick<Site, 'scene' | 'physics'>) {
    this.site = site
    this.reset()
    site.scene.add(this.trail.mesh)
  }

  reset() {
    this.wet.fill(0)
    for (const pair of this.wheels) pair.down = false
    this.support.clear()
    this.next = this.last = this.trail.clock.value = 0
    this.trail.mesh.count = 0
    this.trail.mesh.visible = false
  }

  age(dt: number) {
    const { mesh, clock } = this.trail
    clock.value += dt
    for (let i = 0; i < 2; i++) this.wet[i] = Math.max(0, this.wet[i]! - dt * .1)
    if (mesh.visible && clock.value - this.last > LIFE) {
      this.next = mesh.count = 0
      mesh.visible = false
      this.support.clear()
    }
    // The fixed colliders of a shop go away one bay at a time.
    for (const [i, floors] of this.support) {
      if (floors.every(floor => floor.isValid() && floor.isEnabled() && floor.parent()?.isEnabled())) continue
      mesh.instanceMatrix.setComponent(i, 9, 0)
      mesh.instanceMatrix.needsUpdate = true
      this.support.delete(i)
    }
  }

  /** Standing water wets a stationary foot too. The next step can
   * be a jump straight onto dry land, without a walking sound first. */
  immerse(rag: Ragdoll, line: number, soles?: Soles) {
    for (const leg of ['shinL', 'shinR'] as const) {
      const body = rag.limbs[leg].body
      heel.set(0, -.2, 0).applyQuaternion(body.rotation() as THREE.Quaternion).add(body.translation() as THREE.Vector3)
      const i = leg === 'shinL' ? 0 : 1
      if (heel.y - .067 - (soles?.pair[i].height ?? 0) <= line) this.wet[i] = 1
    }
  }

  strike(p: THREE.Vector3, yaw: number, ground: number, left?: boolean, soles?: Soles) {
    const kind = soles?.kind
    const style = kind === 'springs' || kind === 'slippers' || kind === 'flippers' || kind === 'skates' ? PRINT[kind] : PRINT.shoe
    // During a glide the tread is continuous. A step in a puddle
    // still wets both wheels on the pushing skate.
    if (soles?.kind === 'skates' && soles.glide > .22 && left !== undefined) {
      if (ground === TREAD.pool || ground === TREAD.wet) this.wet[left ? 0 : 1] = 1
      return
    }
    // Landing after a jump puts both feet down together.
    if (left === undefined) {
      this.one(p, yaw, ground, true, .124, style)
      this.one(p, yaw, ground, false, -.124, style)
    } else this.one(p, yaw, ground, left, 0, style)
  }

  /** Join samples from the actual moving trucks while that skate
   * carries weight. Lifting the skate must break the line. */
  roll(soles: Soles | undefined, grip: number) {
    for (const i of [0, 1] as const) {
      const trace = this.wheels[i]!, sole = soles?.pair[i]
      const wet = grip < .8, snow = grip < .2
      const ink = snow ? .467 : wet ? .498 : this.wet[i]! * .58
      if (!soles || !sole?.wheel || sole.pressure < .34 || sole.floor || soles.glide <= .22 || ink < .051) {
        trace.down = false
        continue
      }
      const { at, yaw } = sole.wheel
      if (wet && !snow) this.wet[i] = 1
      if (trace.down && trace.snow === snow) {
        const dx = at.x - trace.from.x, dz = at.z - trace.from.z, distance = Math.hypot(dx, dz)
        if (distance < .18) continue
        const heading = Math.atan2(dx, dz)
        const start = trace.yaw - heading, end = yaw - heading
        if (distance < .61 && Math.abs(at.y - trace.from.y) < .15 &&
            Math.min(Math.cos(start), Math.cos(end)) > .44) {
          middle.addVectors(trace.from, at).multiplyScalar(.5)
          this.print(middle, heading, !i, 0, ink, snow, PRINT.roll, distance, start, end)
          if (!wet) this.wet[i] = this.wet[i]! * Math.exp(-distance * .584)
        }
      }
      trace.down = true
      trace.yaw = yaw
      trace.snow = snow
      trace.from.copy(at)
    }
  }

  private floor(x: number, y: number, z: number) {
    const { physics } = this.site
    this.down.origin.x = x
    this.down.origin.y = y + .256
    this.down.origin.z = z
    const hit = physics.world.castRayAndGetNormal(this.down, .567, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET)
    if (!hit || hit.normal.y < .906) return
    const owner = physics.ownerOf(hit.collider)
    if (owner?.kind !== 'thing' || owner.thing.spec.nature !== 'fixed') return
    const n = hit.normal
    return { y: this.down.origin.y - hit.timeOfImpact, dx: -n.x / n.y, dz: -n.z / n.y, floor: hit.collider }
  }

  private one(p: THREE.Vector3, yaw: number, ground: number, left: boolean, offset: number, style: number) {
    const i = left ? 0 : 1
    if (ground === TREAD.pool || ground === TREAD.wet) this.wet[i] = 1
    const snow = ground === TREAD.snow
    const ink = snow ? .446 : ground === TREAD.wet ? .431 : this.wet[i]! * .574
    if (ground === TREAD.pool || ink < .051) return
    if (!snow && ground !== TREAD.wet) this.wet[i] = this.wet[i]! * .622
    if (ground === TREAD.stairs || ground === TREAD.indoor) return
    this.print(p, yaw, left, offset, ink, snow, style)
  }

  private print(p: THREE.Vector3, yaw: number, left: boolean, offset: number,
    ink: number, snow: boolean, style: number, distance = 0, start = 0, end = 0) {
    const s = Math.sin(yaw), c = Math.cos(yaw)
    const lead = distance ? 0 : style === PRINT.springs ? .042 : .05
    const x = p.x + s * lead + offset * c, z = p.z + c * lead - offset * s
    const centre = this.floor(x, p.y, z)
    if (!centre || (centre.y < TIDE && shallows(x, z))) return
    const { y: h, dx, dz } = centre
    if (distance && Math.abs(p.y - h - ROLLER) > .07) return
    const r2 = x * x + (z - BASIN_Z) ** 2
    if (h < WATER && r2 < RIM ** 2) return
    // Don't bridge a kerb or leave a mark behind on a moving deck.
    const along = dx * s + dz * c, across = -dx * c + dz * s
    const support = [centre.floor]
    const half = distance ? distance / 2 : style === PRINT.springs ? .084 : style === PRINT.slippers ? .182 : .153
    const side = style === PRINT.shoe ? .069 : style === PRINT.slippers ? .083 : .09
    const corners = distance || style === PRINT.flippers || style === PRINT.skates
    // A print can span two destructible bays. Keep track of the
    // support at the edges as well as the one under the ankle.
    for (let i = 0; i < 4; ++i) {
      let u = (i % 2 ? -half : half) * (corners || i < 2 ? 1 : 0)
      let v = corners ? (i < 2 ? -side : side) : i < 2 ? 0 : i === 2 ? -side : side
      if (distance) {
        const angle = i % 2 ? start : end
        u += v * Math.sin(angle)
        v *= Math.cos(angle)
      }
      const edge = this.floor(x + u * s - v * c, p.y, z + u * c + v * s)
      if (!edge || Math.abs(edge.y - h - u * along - v * across) > .008) return
      if (!support.includes(edge.floor)) support.push(edge.floor)
    }
    // Crossing paint, plaza cobbles and paving sit on the physical slab.
    const y = Math.max(h + (dx || dz ? .006 : .022), onRoad(x, z) ? .044 : .025, r2 < 121 ? .194 : 0)
    const { clock, mesh } = this.trail
    const k = distance ? distance / .42 : 1
    matrix.set(-c, s * k, clock.value, x, across, along * k, left ? ink : -ink, y, s, c * k, style * 2 + +snow, z, 0, 0, 0, 1)
    const index = this.next++ % mesh.instanceMatrix.count
    if (distance) {
      this.trail.angles.setXY(index, start, end)
      this.trail.angles.needsUpdate = true
    }
    mesh.setMatrixAt(index, matrix)
    this.support.set(index, support)
    mesh.count = Math.min(this.next, mesh.instanceMatrix.count)
    mesh.visible = mesh.instanceMatrix.needsUpdate = true
    this.last = clock.value
  }
}
