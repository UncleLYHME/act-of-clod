import * as THREE from 'three'
import { RAPIER } from '../../physics/physics.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import { solid } from '../../gfx/batch.ts'
import type { Site } from '../context.ts'
import type { Axles } from '../axles.ts'
import type { Bumper } from './parts.ts'
import { clamp } from '../../core/math.ts'

interface Spare {
  part: Thing
  owner?: Thing
  bent?: THREE.BufferGeometry
  used: number
}

/** A fixed stock under the town. Reserve both sizes before the first
 * drive. No body is added to the simulation in the middle of a crash. */
export class Breakaway {
  private readonly stock = new Map<string, Spare[]>()
  private readonly s: Site

  constructor(s: Site) { this.s = s }

  reserve(a: Axles): void {
    a.rack?.reserve(this.s)
    if (this.stock.has('Loose wheel' + a.truck)) return
    this.fill(a, a.tyres[0]!, 'Loose wheel', { kind: 'post', r: a.radius, h: .237, axis: 'x' })
    for (const bar of a.bumpers) this.fill(a, bar.mesh, bar.mesh.name, { kind: 'box', half: bar.half })
  }

  clear(car: Thing): void {
    for (const row of this.stock.values()) for (const spare of row) {
      if (spare.owner !== car) continue
      spare.part.remove()
      spare.bent?.dispose()
      spare.bent = undefined
      spare.owner = undefined
    }
  }

  private fill(a: Axles, mesh: THREE.Mesh, name: string, shape: Shape): void {
    const s = this.s, tyre = shape.kind === 'post'
    const row: Spare[] = []
    this.stock.set(name + a.truck, row)
    const dots = tyre ? [{ at: [0, 0, 0] as const, rest: a.radius, diameter: .93 }]
      : [-.57, 0, .57].map(x => ({ at: [x, 0, 0] as const, rest: .128, diameter: .81 }))
    for (let i = 0; i < (tyre ? 12 : 6); i++) {
      const part = s.add({
        name, value: 0, cover: 'motor', nature: 'loose', offstage: true,
        at: [0, -42 - i, 0], shapes: [shape], mass: tyre ? 13.5 : 6.2,
        object: solid(mesh.geometry), friction: tyre ? .71 : .54,
        bounce: tyre ? .48 : .13, damping: tyre ? .59 : .96, footprint: { patches: dots },
        onStrike: (t, hit) => {
          s.sound.play(tyre ? 'thud' : 'clatter', { at: t.body.translation(), k: clamp(hit.speed / 23, .23, .68) })
          return 0
        },
      })
      part.body.enableCcd(true)
      part.remove()
      row.push({ part, used: -1 })
    }
  }

  private take(car: Thing, mesh: THREE.Mesh, name: string, bent?: THREE.BufferGeometry): Thing {
    const row = this.stock.get(name + car.spec.axles!.truck)!
    // Prefer an unused part, then recycle old debris far from the camera.
    const rank = (p: Spare) => p.used - .09 * this.s.eye.distanceTo(p.part.body.translation())
    const spare = row.find(p => p.part.state === 'gone') ?? row.reduce((a, b) => rank(a) < rank(b) ? a : b)
    spare.owner = car
    spare.used = this.s.time
    spare.bent?.dispose()
    spare.bent = bent
    const part = spare.part, object = part.spec.object as THREE.Mesh
    object.geometry = bent ?? mesh.geometry
    if (bent) {
      // On its face the curled ends can stand proud by a handspan.
      // Refit the existing collider before testing the escape path.
      const c = part.colliders[0]!
      c.setShape(new RAPIER.ConvexPolyhedron(new Float32Array(bent.getAttribute('position').array)))
      c.setMass(part.mass)
    }
    return part
  }

  private launch(t: Thing, part: Thing, at: THREE.Vector3, turn: THREE.Quaternion, kick: THREE.Vector3, spin: THREE.Vector3): void {
    const q = new THREE.Quaternion().copy(t.body.rotation() as THREE.Quaternion)
    const p = new THREE.Vector3().copy(t.body.translation() as THREE.Vector3)
    turn.premultiply(q)
    at.applyQuaternion(q).add(p)
    // If trapped against masonry, let the part fall down that face.
    // Do not fire it through the wall as the suspension unloads.
    const c = part.colliders[0]!, world = this.s.physics.world
    // Reuse the hull already computed by Rapier on each inset test.
    const shape = c.shape instanceof RAPIER.ConvexPolyhedron ? new RAPIER.ConvexPolyhedron(c.vertices(), c.indices()) : c.shape
    const overlaps = () => world.intersectionWithShape(at, turn, shape, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, c, t.body)
    const inset = p.clone().sub(at).setY(0).normalize()
    for (let i = 0; i < 6 && overlaps(); i++) at.addScaledVector(inset, .065)
    const v = kick.applyQuaternion(q).add(t.body.linvel() as THREE.Vector3)
    spin.applyQuaternion(q).add(t.body.angvel() as THREE.Vector3)
    part.appear(at)
    part.body.setRotation(turn, true)
    part.body.setLinvel(v, true)
    part.body.setAngvel(spin.clampLength(0, 72), true)
    part.sync()
  }

  wheel(t: Thing, a: Axles, mesh: THREE.Mesh): void {
    const part = this.take(t, mesh, 'Loose wheel')
    const e = Math.sign(mesh.position.x), p = mesh.position.clone()
    const local = t.before.clone().applyQuaternion(new THREE.Quaternion().copy(t.body.rotation() as THREE.Quaternion).invert())
    p.x += .27 * e
    p.y += .049
    this.launch(t, part, p, mesh.quaternion.clone(),
      new THREE.Vector3(2.86 * e, 2.24, clamp(local.z * .38, -9, 9)),
      new THREE.Vector3(local.z / a.radius, -1.51 * e, e * 1.95))
    this.s.sound.play('snap', { at: part.body.translation() })
  }

  bumper(t: Thing, bar: Bumper, bias: number): void {
    const part = this.take(t, bar.mesh, bar.mesh.name, bar.torn(bias))
    const dir = bar.front ? 1 : -1
    const p = bar.mount.clone()
    p.z += dir * .178
    this.launch(t, part, p, new THREE.Quaternion(),
      new THREE.Vector3(-2.24 * bias, .91, dir * 2.44), new THREE.Vector3(-4.55 * dir, 2.57 * bias, .89 * bias))
    this.s.sound.play('clatter', { at: part.body.translation(), k: .8 })
  }
}
