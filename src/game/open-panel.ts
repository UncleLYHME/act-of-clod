import * as THREE from 'three'
import { Boarding } from '../actor/boarding.ts'
import { BOARD_UP, clears, foldBehind, roundDoor } from '../actor/car-doorway.ts'
import { Reach } from '../actor/reach.ts'
import { damp } from '../core/math.ts'
import type { Controls } from '../core/input.ts'
import { FEET, RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { CarDoor } from '../world/car-door.ts'
import type { Cover } from '../world/cars/covers.ts'
import type { FlingWorld } from './fling.ts'
import { clear } from './overlook.ts'
import type { Wish } from './walker.ts'

type Panel = CarDoor | Cover
interface Pick { car: Thing; panel: Panel; appearance: number }
interface Pull extends Pick {
  closest: number
  stalled: number
  t: number
  arc: number
  closing: boolean
  stand: THREE.Vector3
  route: THREE.Vector3[]
}

const smooth = THREE.MathUtils.smoothstep
const up = new THREE.Vector3(0, 1, 0)
const local = new THREE.Vector3(), bar = new THREE.Vector3(), point = new THREE.Vector3()
const q = new THREE.Quaternion(), spin = new THREE.Quaternion(), face = new THREE.Quaternion()
const handle = (p: Panel) => p instanceof CarDoor ? p.outer : p.handle
const name = (p: Panel) => p instanceof CarDoor ? (p.seat > 1 ? 'rear door' : 'door') :
  p.kind === 'boot' ? 'trunk' : p.kind === 'cargo' ? 'cargo door' : 'hood'

function stopped(car: Thing): boolean {
  if (car.state !== 'home' || car.before.lengthSq() > .36 || car.spec.burning?.() || car.spec.axles?.boarding) return false
  const r = car.body.rotation(), v = car.body.linvel()
  return 1 - 2 * (r.x * r.x + r.z * r.z) > BOARD_UP && Math.hypot(v.x, v.y, v.z) < .6
}

/** Check the whole swept volume before touching a latch. Exclude the car
 * itself, but include low obstacles and overhead obstructions in the bay. */
function clearance(w: FlingWorld, car: Thing, panel: Panel): number {
  if (panel instanceof CarDoor) {
    const path = new Boarding(panel, car.spec.cabin!.seats[panel.seat]!.at, 0, false)
    return clears(w.physics, car, path) ? path.arc : 0
  }
  const { half, centre, pivot } = panel
  const shape = new RAPIER.Cuboid(half.x, half.y, half.z)
  q.copy(car.body.rotation())
  for (let i = 1; i <= 18; i++) {
    panel.turn(panel.arc * i / 18, spin)
    point.copy(centre).sub(pivot).applyQuaternion(spin).add(pivot).applyQuaternion(q).add(car.body.translation())
    face.multiplyQuaternions(q, spin)
    if (w.physics.world.intersectionWithShape(point, face, shape, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      FEET, undefined, car.body)) return 0
  }
  return panel.arc
}

/** Stand clear of the trailing edge. Keep the same latch available to
 * close after stepping back, until the player walks to a different one. */
export class OpenPanel {
  private readonly w: FlingWorld
  private readonly hand = new Reach()
  private near?: Pick
  private active?: Pull
  private last?: Pick
  private readonly here = new THREE.Vector3()
  private blocked = 0
  private studying = false
  private weight = 0
  private readonly focus = new THREE.Vector3()

  constructor(w: FlingWorld) { this.w = w }

  get busy(): boolean { return !!this.active }
  /** Opening and exiting both end a step behind the latch, sometimes
   * alongside the next handle. Keep this one until the player moves. */
  remember(car: Thing, panel: Panel): void {
    this.last = this.near = { car, panel, appearance: car.appearance }
    this.here.copy(this.w.walker.pos)
  }

  get preferred(): CarDoor | undefined {
    const selected = this.last
    if (selected && this.near?.panel === selected.panel && selected.panel instanceof CarDoor &&
        selected.appearance === selected.car.appearance && this.w.walker.pos.distanceTo(this.here) < .24) return selected.panel
  }

  get reach(): Reach | undefined { return this.active && this.hand.weight ? this.hand : undefined }
  get tip(): string | undefined { return this.blocked > 0 ? 'No room to swing' : undefined }
  get action(): string | undefined {
    const p = this.near?.panel
    if (p && !this.active) return (p.angle ? 'Close ' : 'Open ') + name(p)
  }

  /** Look around Gary's shoulder into the opening. Manual look,
   * movement and reduced motion always take priority. */
  inspect(target: THREE.Vector3, dt: number, narrow: boolean): number {
    const selected = this.active ?? this.last
    const { walker, rig } = this.w
    if (selected && this.studying) {
      const { panel, car, appearance } = selected
      if (!this.active && (this.near?.panel !== panel || !panel.angle || walker.pos.distanceTo(this.here) > .26) ||
          car.appearance !== appearance || !stopped(car) || rig.calm) this.studying = false
      else {
        if (panel instanceof CarDoor) this.focus.set(panel.side * .59, panel.jamb.high + .16, (panel.jamb.back + panel.jamb.front) / 2)
        else if (panel.kind === 'hood') this.focus.set(0, .44, car.spec.axles!.truck ? 2.04 : 1.4)
        else this.focus.set(0, panel.kind === 'boot' ? .514 : .982, -1.6)
        this.focus.applyQuaternion(car.body.rotation()).add(car.body.translation())
      }
    }
    this.weight = damp(this.weight, selected && this.studying ? 1 : 0, 6, dt)
    if (this.weight < .003 || this.focus.distanceToSquared(walker.pos) > 5) return this.weight = 0
    target.lerp(this.focus, this.weight * (narrow ? .81 : .72))
    return this.weight
  }

  get pitch(): number {
    const panel = (this.active ?? this.last)?.panel
    return panel instanceof CarDoor ? -.346 : panel?.kind === 'hood' && !this.lastVan ? -.678 : -.274
  }

  private get lastVan(): boolean { return !!(this.active ?? this.last)?.car.spec.axles?.truck }

  get side(): number | undefined {
    const panel = (this.active ?? this.last)?.panel
    if (!panel || !this.studying) return
    return panel instanceof CarDoor ? .08 * panel.side : panel.kind === 'cargo' ? Math.sign(panel.handle.x) * .68 : .69
  }

  private pick(): Pick | undefined {
    const { walker, town, physics } = this.w
    if (!walker.grounded) return
    const from = walker.pos, { traffic } = town.life
    let best = 1.32, found: Pick | undefined
    const check = (car: Thing) => {
      const p = car.body.translation()
      if (from.distanceToSquared(p as THREE.Vector3) > 3.52 ** 2 || !stopped(car)) return
      const a = car.spec.axles!
      q.copy(car.body.rotation())
      local.copy(from).sub(p).applyQuaternion(spin.copy(q).invert())
      if (Math.abs(local.y) > .94) return
      const inspect = (panel: Panel) => {
        const h = handle(panel)
        if (panel instanceof CarDoor) {
          if (local.x * panel.side < .85 || Math.abs(local.z) > (a.truck ? 1.96 : 1.68)) return
        } else if (local.z * Math.sign(h.z) < (a.truck ? 1.79 : 1.52) || Math.abs(local.x) > 1.17) return
        bar.copy(h)
        // Also let somebody standing at the open edge push it closed.
        let cost = bar.distanceTo(local)
        if (panel.angle && bar.applyMatrix4(panel.leaf.matrix).distanceTo(local) < cost) cost = bar.distanceTo(local)
        else bar.copy(h)
        // A swung rear latch comes alongside the front window. Give
        // someone standing at that window the front handle first.
        if (panel instanceof CarDoor && panel.seat > 1 && local.z > panel.jamb.front && Math.abs(local.x) < 1.68) cost += .46
        if (this.last?.panel === panel && this.last.appearance === car.appearance && from.distanceTo(this.here) < .24) cost *= .3
        if (cost >= best) return
        bar.applyQuaternion(q).add(p)
        if (clear(physics, from, bar, c => c.parent() !== car.body) < 1) return
        best = cost
        found = { car, panel, appearance: car.appearance }
      }
      for (const door of a.doors) inspect(door)
      for (const c of a.covers) inspect(c)
    }
    for (const car of town.parked) check(car)
    for (const d of traffic.drivers) if (d.car.driving && !d.car.v && traffic.stopped(d)) check(d.car.thing)
    return found
  }

  control(c: Controls, available: boolean): boolean {
    this.blocked -= c.elapsed
    if (c.lookX || c.lookY || c.x || c.y || c.use || c.hook) this.studying = false
    if (this.active) return true
    this.near = available ? this.pick() : undefined
    if (!this.near || !c.panel || c.use || c.flop || c.tow) return false
    const { panel, car } = this.near
    const closing = panel.angle > 0
    const arc = closing ? panel.angle : clearance(this.w, car, panel)
    if (!arc) {
      this.blocked = 1.28
      this.w.sound.play('denied')
      return false
    }
    const stand = handle(panel).clone()
    if (panel instanceof CarDoor) {
      stand.x += panel.side * .397
      stand.z = panel.jamb.back - .324
    } else {
      stand.z += Math.sign(stand.z) * (panel.kind === 'hood' ? .52 : .674)
      if (panel.kind === 'cargo') stand.x = 0
    }
    local.copy(this.w.walker.pos).sub(car.body.translation()).applyQuaternion(q.copy(car.body.rotation()).invert())
    const route = panel instanceof CarDoor ? roundDoor(panel, local, stand) : []
    this.active = { ...this.near, stand, route, arc, closing, t: 0, closest: Infinity, stalled: 0 }
    this.blocked = 0
    this.studying = !closing
    return true
  }

  step(h: number): Wish | undefined {
    const a = this.active
    if (!a) return
    const { car, panel, closing, arc } = a
    const { walker, town, sound } = this.w
    if (!stopped(car) || car.appearance !== a.appearance || !walker.on ||
        (!car.spec.axles!.parked && !town.life.traffic.wait(car, 1.6))) {
      this.stop()
      return
    }
    if (panel instanceof CarDoor && foldBehind(sound, car, panel, h)) return { x: 0, z: 0, run: 0, pose: null, jump: false }
    q.copy(car.body.rotation())
    const p = car.body.translation()
    bar.copy(handle(panel)).applyQuaternion(q).add(p)
    const facing = Math.atan2(bar.x - walker.pos.x, bar.z - walker.pos.z)
    point.copy(a.route[0] ?? a.stand).applyQuaternion(q).add(p).sub(walker.pos).setY(0)
    const gap = point.length()
    if (!a.t && gap > .092) {
      // The long leg around a swung door takes longer with an injured
      // leg. Only give up when an obstruction stops forward progress.
      if (gap < a.closest - .025) { a.closest = gap; a.stalled = 0 }
      else if ((a.stalled += h) > 1) {
        this.blocked = 1.28
        this.stop()
        sound.play('denied')
        return
      }
      point.multiplyScalar(3).clampLength(0, .72)
      return { x: point.x, z: point.z, facing, run: 0, pose: null, jump: false }
    }
    if (a.route.length) {
      a.route.shift()
      a.closest = Infinity
      return { x: 0, z: 0, facing, run: 0, pose: null, jump: false }
    }
    const before = a.t, t = a.t += h
    if (before < .234 && t >= .234) sound.play(closing ? 'swish' : 'latch', { at: bar, k: .66 })
    const swing = smooth(t, .24, .756)
    panel.pose(arc * (closing ? 1 - swing : swing), closing ? 0 : smooth(t, .14, .229) * (1 - smooth(t, .269, .35)))
    const hand = this.hand
    hand.follow = true
    hand.weight = smooth(t, .02, .207) * (1 - smooth(t, .4, .66))
    hand.curl = smooth(t, .16, .227) * (1 - smooth(t, .323, .49))
    hand.align = hand.curl
    if (panel instanceof CarDoor) panel.grip(false, hand.at, hand.frame)
    else {
      hand.at.copy(panel.handle).applyMatrix4(panel.leaf.matrix)
      hand.frame.copy(panel.leaf.quaternion).multiply(spin.setFromAxisAngle(up, panel.kind === 'hood' ? 0 : Math.PI))
    }
    hand.at.applyQuaternion(q).add(p)
    hand.frame.premultiply(q)
    if (t >= .76) {
      sound.play(closing ? 'carShut' : 'thud', { at: bar, k: closing ? .92 : .19 })
      this.remember(car, panel)
      this.active = undefined
    }
    return { x: 0, z: 0, facing, run: 0, pose: null, jump: false }
  }

  stop(): void {
    const a = this.active
    if (a && a.car.appearance === a.appearance) a.panel.pose(a.panel.angle > a.arc / 2 ? a.arc : 0)
    this.last = this.active = this.near = undefined
    this.hand.weight = 0
    this.studying = false
    this.weight = 0
  }
}
