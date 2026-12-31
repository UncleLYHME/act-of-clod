import * as THREE from 'three'
import { GRAVITY, RAPIER, WALKABLE } from '../../physics/physics.ts'
import { LOOK } from '../../gfx/surface.ts'
import { prototype } from '../../gfx/batch.ts'
import type { Site } from '../context.ts'
import { beads } from '../rail/drops.ts'
import { FreeEnd } from './breakaway.ts'
import type { FuelTrail } from './trail.ts'

const flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
const origin = new THREE.Vector3(), delta = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
const ray = new RAPIER.Ray(origin, delta)
const LIMIT = 92, INTERVAL = 1 / 60
const parcel = () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 0, r: .043, alive: false })

/** A torn nozzle lands separately from the hose. The fuel leaving the
 * swivel keeps its velocity as the rubber recoils past it. */
export class Rupture {
  readonly end: FreeEnd
  private readonly fitting = prototype('torn swivel', b => {
    b.cyl(.051, .051, .11, 0, -.044, 0, 0xe6aa39, LOOK.metal, 10)
      .cyl(.044, .044, .015, 0, .009, 0, 0x352d30, LOOK.rubber, 10)
  })
  private readonly jet = beads(LIMIT + 1, new THREE.Color(2.2, 1.02, .43))
  private readonly drops = Array.from({ length: LIMIT }, parcel)
  private readonly lip = parcel()
  private readonly hurl = new THREE.Vector3()
  private readonly site: Site
  private readonly outlet: THREE.Vector3
  private readonly handle: THREE.Mesh
  private next = 0
  private delay = 0
  private splash = 0
  private foam = 0
  private hiss = 0
  private grounded = false
  active = false

  constructor(s: Site, outlet: THREE.Vector3, side: number, handle: THREE.Mesh) {
    this.site = s
    this.outlet = outlet
    this.handle = handle
    this.end = new FreeEnd(outlet, side)
    s.scene.add(this.fitting, this.jet.object)
    this.stop()
  }

  snap(): void {
    const { position, quaternion } = this.handle
    this.end.snap(origin.set(0, -.17, .064).applyQuaternion(quaternion).add(position))
    this.hurl.subVectors(position, this.outlet).setY(0).normalize().multiplyScalar(1.6).y = 1.85
    this.next = this.delay = this.splash = this.hiss = this.foam = 0
    this.grounded = false
    this.active = this.fitting.visible = true
    this.site.sound.play('snap', { at: position })
    this.site.particles.burst('star', position, { n: 5, speed: 1.73, life: .31, size: .059, color: 0xffdb5f })
  }

  stop(): void {
    this.active = this.fitting.visible = false
    this.jet.show(0)
    for (const drop of this.drops) drop.alive = false
  }

  private fall(h: number, paving: number): void {
    const { handle, hurl } = this
    hurl.y -= GRAVITY * h
    origin.copy(handle.position)
    delta.copy(hurl).multiplyScalar(h)
    const hit = this.site.physics.world.castRay(ray, 1, false, flags, WALKABLE)
    if (hit && delta.y > paving + .1 - origin.y) {
      hurl.x *= -.18
      hurl.z *= -.18
      delta.x = delta.z = 0
    }
    handle.position.add(delta)
    handle.rotateX(h * 6.2)
    handle.rotateY(h * 4.2)
    if (handle.position.y <= paving + .044) {
      handle.position.y = paving + .044
      handle.rotation.set(0, Math.atan2(hurl.x, hurl.z), Math.PI / 2, 'YXZ')
      this.grounded = true
      this.site.sound.play('tick', { at: handle.position, k: .86 })
    }
  }

  step(h: number, trail: FuelTrail): void {
    const { paving } = trail
    if (!this.grounded) this.fall(h, paving)
    const { end, site } = this
    end.step(h)
    // The reel can't flick the end through a parked car or a post.
    origin.copy(this.outlet)
    delta.subVectors(end.tip, origin)
    const catchAt = site.physics.world.castRay(ray, 1, true, flags, WALKABLE)
    if (catchAt) end.tip.copy(origin).addScaledVector(delta, Math.max(0, catchAt.timeOfImpact - .055 / delta.length()))
    this.splash -= h
    this.hiss -= h
    this.foam -= h
    if (this.hiss <= 0) {
      site.sound.play('trickle', { at: end.tip, k: 1 })
      this.hiss += .424
    }
    // Reuse a bounded stream. Break the ribbon wherever a drop hits
    // something, then wet only the unobstructed ground under that drop.
    for (const d of this.drops) {
      if (!d.alive) continue
      d.age += h
      d.v.y -= GRAVITY * h
      origin.copy(d.p)
      delta.copy(d.v).multiplyScalar(h)
      const hit = site.physics.world.castRay(ray, 1, true, flags, WALKABLE)
      const ground = delta.y < 0 ? (paving - origin.y) / delta.y : Infinity
      const t = Math.min(ground, hit?.timeOfImpact ?? Infinity)
      if (t > 1) { d.p.add(delta); continue }
      d.p.addScaledVector(delta, Math.max(0, t))
      d.alive = false
      if (this.foam <= 0) {
        this.foam = .046
        site.particles.burst('drop', d.p, { n: 4, speed: 1.6, life: .32, size: .043, color: [0xffbc64, 0xffe9a0, 0x77cbbb] })
      }
      if (this.splash > 0) continue
      this.splash = .073
      origin.copy(d.p)
      if (t < ground) {
        origin.addScaledVector(delta.normalize(), -.059)
        delta.set(0, -1, 0)
        if (origin.y <= paving || site.physics.world.castRay(ray, origin.y - paving, true, flags, WALKABLE)) continue
      }
      origin.y = paving
      trail.fuel.pour(origin, .25, true)
    }
    this.delay -= h
    if (this.delay > 0) return
    this.delay += INTERVAL
    const d = this.drops[this.next]!
    this.next = (this.next + 1) % LIMIT
    d.p.copy(end.tip)
    d.v.copy(end.velocity)
    d.age = 0
    d.alive = true
    d.r = .046 + .009 * Math.sin(this.next * 1.71)
  }

  draw(): void {
    const { lip, end, fitting } = this
    fitting.position.copy(lip.p.copy(end.tip))
    fitting.quaternion.setFromUnitVectors(up, delta.copy(end.velocity).normalize())
    lip.v.copy(end.velocity)
    let count = 0, prev: ReturnType<typeof parcel> | undefined = lip
    for (let j = 1; j <= LIMIT; j++) {
      const d = this.drops[(this.next + LIMIT - j) % LIMIT]!
      if (!d.alive) { prev = undefined; continue }
      const join = prev && prev.p.distanceToSquared(d.p) < .27 ** 2
      this.jet.set(count++, d, join ? prev : undefined, .96)
      prev = d
    }
    this.jet.show(count)
  }
}
