import type { ImpulseJoint, RigidBody } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { RAPIER, type Limb, type Physics } from '../physics/physics.ts'
import { Steady } from '../physics/steady.ts'
import type { Thing } from '../physics/thing.ts'
import type { Part } from '../rules/claim.ts'
import { BONES, JOINTS, POSES, target, type Pose, type PoseName } from './pose.ts'
import { HAND_DROP, type Handover, type Reach } from './reach.ts'
import { stance, type Rise, type Stance } from './stance.ts'

const V = new THREE.Vector3(), W = new THREE.Vector3(), E = new THREE.Euler()
const QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QT = new THREE.Quaternion(), QE = new THREE.Quaternion()
const across = new THREE.Vector3()
const inertia = new RAPIER.SdpMatrix3(new Float32Array(6))
/** Angular response along an impulse, before dividing by its squared length. */
function response(body: RigidBody, { x, y, z }: THREE.Vector3): number {
  const m = body.effectiveWorldInvInertia(inertia)
  return x * x * m.m11 + y * y * m.m22 + z * z * m.m33 + 2 * (x * y * m.m12 + x * z * m.m13 + y * z * m.m23)
}

const vec = (v: { x: number; y: number; z: number }, out: THREE.Vector3): THREE.Vector3 => out.set(v.x, v.y, v.z)
const quat = (q: { x: number; y: number; z: number; w: number }, out: THREE.Quaternion): THREE.Quaternion => out.set(q.x, q.y, q.z, q.w)

/** Where a limb is in a doll that stands up straight at the origin. */
const middle = (p: Part): readonly [number, number, number] => BONES.find((b) => b.part === p)?.at ?? [0, 0, 0]

/** Limbs only touch the world, never each other. */
const GROUPS = (0x0002 << 16) | 0x0001
export { HAND_DROP } from './reach.ts'

interface Muscle {
  parent: Limb
  child: Limb
  part: Part
  inertia: number
}

/** Eleven bodies held together by joints, plus muscles that pull towards a pose as hard as `tone` says. */
const FRICTION = 0.55

export class Ragdoll {
  readonly limbs: Record<Part, Limb>
  /** 0 = unconscious, 1 = fully in control. */
  tone = 1
  pose: PoseName = 'sit'
  held = true
  /** Share of the usual friction. */
  grip = 1
  readonly mass: number
  private readonly physics: Physics
  private readonly muscles: Muscle[] = []
  private readonly grips: { joint: ImpulseJoint; thing: Thing }[] = []

  constructor(physics: Physics) {
    this.physics = physics
    const made = new Map<Part, Limb>()
    for (const b of BONES) {
      const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...b.at).setCcdEnabled(true).setLinearDamping(0.02).setAngularDamping(0.9).setCanSleep(false))
      const s = b.shape
      const c = s.kind === 'ball' ? RAPIER.ColliderDesc.ball(s.r) : s.kind === 'box' ? RAPIER.ColliderDesc.cuboid(...s.half) : RAPIER.ColliderDesc.capsule(s.half, s.r)
      c.setMass(b.mass).setFriction(FRICTION).setRestitution(0.32).setCollisionGroups(GROUPS).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
      const limb: Limb = { part: b.part, body, mass: b.mass, before: new THREE.Vector3() }
      physics.own(physics.world.createCollider(c, body), { kind: 'limb', limb })
      physics.limbs.push(limb)
      made.set(b.part, limb)
    }
    const get = (p: Part): Limb => {
      const l = made.get(p)
      if (!l) throw new Error(`Ragdoll is missing ${p}`)
      return l
    }
    this.limbs = {
      head: get('head'), chest: get('chest'), pelvis: get('pelvis'), armL: get('armL'), armR: get('armR'), foreL: get('foreL'), foreR: get('foreR'),
      thighL: get('thighL'), thighR: get('thighR'), shinL: get('shinL'), shinR: get('shinR'),
    }
    this.mass = BONES.reduce((a, b) => a + b.mass, 0)
    physics.steady = new Steady(physics.limbs, () => this.mend())
    physics.held = () => this.gripping
    for (const j of JOINTS) {
      const parent = get(j.parent), child = get(j.child)
      const local = (l: Limb) => {
        const t = l.body.translation()
        return { x: j.at[0] - t.x, y: j.at[1] - t.y, z: j.at[2] - t.z }
      }
      if (j.hinge) {
        const joint = physics.world.createImpulseJoint(RAPIER.JointData.revolute(local(parent), local(child), { x: 1, y: 0, z: 0 }), parent.body, child.body, true)
        if (joint instanceof RAPIER.RevoluteImpulseJoint) joint.setLimits(...j.hinge)
      } else physics.world.createImpulseJoint(RAPIER.JointData.spherical(local(parent), local(child)), parent.body, child.body, true)
      const bone = BONES.find((b) => b.part === j.child)
      this.muscles.push({ parent, child, part: j.child, inertia: (bone?.mass ?? 3) * (j.child === 'chest' ? 0.07 : 0.026) })
    }
  }

  get all(): Limb[] {
    return this.physics.limbs
  }

  /** Off while somebody is walking: then a capsule does the bumping into things. */
  set solid(on: boolean) {
    for (const l of this.all) for (let i = 0; i < l.body.numColliders(); i++) l.body.collider(i).setCollisionGroups(on ? GROUPS : 0)
  }
  stance(): Stance {
    return new Map(this.all.map((l) => [l.part, { p: vec(l.body.translation(), new THREE.Vector3()), q: quat(l.body.rotation(), new THREE.Quaternion()) }]))
  }

  reach?: Reach

  /** Put the doll somewhere in an exact pose and hold it there. Used in the sling and on foot. `rise.k` of the way there from some other stance. */
  place(origin: THREE.Vector3, facing: THREE.Quaternion, pose: PoseName | Pose, rise?: Rise, reach?: Reach, pass?: Handover): void {
    const shape = typeof pose === 'string' ? POSES[pose] : pose
    if (typeof pose === 'string') this.pose = pose
    this.hold(stance(origin, facing, shape, rise), reach, pass)
  }

  hold(body: Stance, reach?: Reach, pass?: Handover): void {
    if (!this.held) for (const l of this.all) l.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true)
    this.held = true
    this.reach = reach
    reach?.solve(body)
    reach?.other?.solve(body)
    pass?.solve(body, reach)
    for (const [part, t] of body) {
      const b = this.limbs[part].body
      b.setTranslation(t.p, true)
      b.setRotation(t.q, true)
    }
  }

  launch(v: THREE.Vector3, spin?: THREE.Vector3): void {
    this.reach = undefined
    this.held = false
    this.tone = 1
    this.physics.steady?.forget()
    const centre = spin && new THREE.Vector3()
    if (centre) for (const l of this.all) centre.addScaledVector(l.body.translation(), l.mass / this.mass)
    for (const l of this.all) {
      l.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
      const velocity = centre && spin ? V.copy(l.body.translation()).sub(centre).crossVectors(spin, V).add(v) : v
      l.body.setLinvel(velocity, true)
      l.body.setAngvel(spin ?? { x: 0, y: 0, z: 0 }, true)
    }
  }

  /** Be somewhere else, in one piece. */
  move(to: THREE.Vector3): void {
    const d = to.clone().sub(this.position(new THREE.Vector3()))
    for (const l of this.all) l.body.setTranslation(vec(l.body.translation(), V).add(d), true)
  }

  /** Every joint closed again, with each limb still turned the way it is. */
  private mend(): void {
    for (const j of JOINTS) {
      const parent = this.limbs[j.parent].body, child = this.limbs[j.child].body, a = middle(j.parent), b = middle(j.child)
      V.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]).applyQuaternion(quat(parent.rotation(), QA)).add(vec(parent.translation(), W))
      W.set(j.at[0] - b[0], j.at[1] - b[1], j.at[2] - b[2]).applyQuaternion(quat(child.rotation(), QB))
      child.setTranslation(V.sub(W), true)
    }
  }

  /** Change everyone's velocity at once, with a little chaos so no two flops look alike. */
  /** Share of the usual friction. The slippery side wins, whatever the other side is made of. */
  slick(grip: number): void {
    this.grip = grip
    for (const l of Object.values(this.limbs)) for (let i = 0; i < l.body.numColliders(); i++) {
      const c = l.body.collider(i)
      c.setFriction(FRICTION * grip)
      c.setFrictionCombineRule(grip < 1 ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average)
    }
  }
  shove(dv: THREE.Vector3, chaos = 0): void {
    for (const l of this.all) {
      vec(l.body.linvel(), V).add(dv)
      if (chaos) V.add(W.randomDirection().multiplyScalar(chaos))
      l.body.setLinvel(V, true)
    }
  }

  /** Lose or keep a share of speed, for example after going through glass. */
  scale(k: number): void {
    for (const l of this.all) l.body.setLinvel(vec(l.body.linvel(), V).multiplyScalar(k), true)
  }

  /** Go through something that has just given way: the crash stopped every limb, so give the speed back. */
  carryOn(k: number): void {
    for (const l of this.all) l.body.setLinvel(V.copy(l.before).multiplyScalar(k), true)
  }

  position(out: THREE.Vector3): THREE.Vector3 {
    return vec(this.limbs.chest.body.translation(), out)
  }
  velocity(out: THREE.Vector3): THREE.Vector3 {
    out.set(0, 0, 0)
    for (const l of this.all) out.addScaledVector(vec(l.body.linvel(), V), l.mass / this.mass)
    return out
  }

  /** Muscles. Call before every physics step. */
  flex(h: number): void {
    if (this.held) return
    const pose = POSES[this.pose]
    const k = 30 + 420 * this.tone, c = 5 + 26 * this.tone
    for (const m of this.muscles) {
      quat(m.parent.body.rotation(), QA)
      quat(m.child.body.rotation(), QB)
      QT.setFromEuler(E.set(...target(pose, m.part)))
      // shortest turn, in world space, from where the child is to where the pose wants it
      QE.copy(QA).multiply(QT).multiply(QB.invert())
      if (QE.w < 0) QE.set(-QE.x, -QE.y, -QE.z, -QE.w)
      const half = Math.min(1, Math.hypot(QE.x, QE.y, QE.z))
      const angle = 2 * Math.asin(half)
      // beyond a comfortable range even a limp joint pushes back
      const strain = angle > 1.5 ? 1 + (angle - 1.5) * 5 : 1
      V.set(QE.x, QE.y, QE.z).multiplyScalar(half > 1e-5 ? (angle / half) * k * strain : 0)
      const wa = m.parent.body.angvel(), wb = m.child.body.angvel()
      V.x -= (wb.x - wa.x) * c
      V.y -= (wb.y - wa.y) * c
      V.z -= (wb.z - wa.z) * c
      const hip = m.part === 'thighL' || m.part === 'thighR'
      if (hip || m.part === 'head' || m.part === 'chest') {
        // The safe range is independent of the chosen pose. Brake only
        // motion pulling the joint farther out of range.
        QE.copy(QA).multiply(QB)
        const bend = 2 * Math.acos(Math.min(1, Math.abs(QE.w)))
        W.set(QE.x, QE.y, QE.z).normalize().multiplyScalar(QE.w < 0 ? -1 : 1)
        // A thigh can fold towards the chest much farther than it can
        // swing back. Always pull it the short way back towards neutral.
        const forward = hip ? W.dot(across.set(1, 0, 0).applyQuaternion(QA)) : 0
        const limit = hip ? 1.1 + 0.86 * forward + 0.28 * forward ** 2 : m.part === 'head' ? 0.7 : 0.94
        const excess = bend - limit
        if (bend > 0.2) {
          const away = W.x * (wa.x - wb.x) + W.y * (wa.y - wb.y) + W.z * (wa.z - wb.z)
          // Slow a hard impact before the next few physics steps carry it
          // through the stop. A slow stretch or an inward turn stays free.
          const brake = Math.max(0, away - Math.max(0, -excess) * 18)
          V.addScaledVector(W, Math.max(0, excess) * (hip ? 2600 : 1700) + brake * 56)
        }
      }
      // Both sides turn. On a long physics step the damper could reverse
      // a light arm's spin and amplify it on the next step. Limit it to
      // cancelling the relative spin along this axis in a single step.
      const inv = response(m.parent.body, V) + response(m.child.body, V)
      if (inv <= 0) continue
      V.multiplyScalar(Math.min(m.inertia * h, V.lengthSq() / (c * inv)))
      m.child.body.applyTorqueImpulse(V, true)
      m.parent.body.applyTorqueImpulse(V.negate(), true)
    }
  }

  /** Turn the torso so that its head points along `up` and its front along `front`. */
  steer(up: THREE.Vector3, front: THREE.Vector3, strength: number, h: number): void {
    const x = V.crossVectors(up, front).normalize()
    if (x.lengthSq() < 0.5) return
    const z = W.crossVectors(x, up).normalize()
    QT.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z))
    for (const l of [this.limbs.chest, this.limbs.pelvis]) {
      QE.copy(QT).multiply(quat(l.body.rotation(), QB).invert())
      if (QE.w < 0) QE.set(-QE.x, -QE.y, -QE.z, -QE.w)
      const w = l.body.angvel()
      V.set(QE.x * 2 * 90 - w.x * 14, QE.y * 2 * 90 - w.y * 14, QE.z * 2 * 90 - w.z * 14).multiplyScalar(strength * l.mass * 0.075 * h)
      l.body.applyTorqueImpulse(V, true)
    }
  }

  hand(side: 'L' | 'R', out: THREE.Vector3): THREE.Vector3 {
    const b: RigidBody = this.limbs[side === 'L' ? 'foreL' : 'foreR'].body
    return out.set(0, -HAND_DROP, 0).applyQuaternion(quat(b.rotation(), QA)).add(vec(b.translation(), V))
  }

  get gripping(): Thing | null {
    return this.grips[0]?.thing ?? null
  }

  /** Hold on to whatever a hand can reach. */
  grab(): Thing | null {
    const ball = new RAPIER.Ball(0.55)
    for (const side of ['L', 'R'] as const) {
      const limb = this.limbs[side === 'L' ? 'foreL' : 'foreR']
      const at = this.hand(side, new THREE.Vector3())
      let found: Thing | null = null
      this.physics.world.intersectionsWithShape(at, { x: 0, y: 0, z: 0, w: 1 }, ball, (c) => {
        const o = this.physics.ownerOf(c)
        if (o?.kind !== 'thing' || o.thing.brittle || o.thing.cover === 'building') return true
        found = o.thing
        return false
      })
      const thing = found as Thing | null
      if (!thing) continue
      const local = at.clone().sub(vec(thing.body.translation(), V)).applyQuaternion(quat(thing.body.rotation(), QA).invert())
      const joint = this.physics.world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: -HAND_DROP, z: 0 }, local), limb.body, thing.body, true)
      this.grips.push({ joint, thing })
      return thing
    }
    return null
  }

  release(): void {
    for (const g of this.grips) this.physics.world.removeImpulseJoint(g.joint, true)
    this.grips.length = 0
  }
}
