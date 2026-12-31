import type { Collision } from '../world/cars/collision.ts'
import type { Motor } from '../world/cars/motors.ts'
import type { Axles } from '../world/axles.ts'
import type { Collider, RigidBody } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import type { Insured } from '../rules/claim.ts'
import type { Cabin } from '../world/cabins.ts'
import type { Bit } from '../gfx/particles.ts'
import type { Cover } from '../rules/cover.ts'
import { ORDINARY, RAPIER, type Contact, type Physics } from './physics.ts'

/** The walk controller rides a continuous surface. Where there are
 * steps, the renderer needs the nosings above that same surface. */
export interface Treads {
  bottom: number
  up: number
  count: number
  lip: number
  spiral?: { start: number; arc: number }
}

export type Shape =
  | { kind: 'box'; half: readonly [number, number, number]; at?: readonly [number, number, number]; ry?: number; rx?: number; massless?: boolean; treads?: Treads }
  | { kind: 'ball'; r: number; at?: readonly [number, number, number] }
  | { kind: 'post'; r: number; h: number; at?: readonly [number, number, number]; axis?: 'x' | 'y' | 'z' }
  | { kind: 'mesh'; geometry: THREE.BufferGeometry; treads?: Treads; smooth?: boolean }
  /** Smallest solid around some points. */
  | { kind: 'hull'; points: readonly THREE.Vector3[] }

/** How a thing is drawn when it has no object of its own. */
export interface Skin {
  place(p: THREE.Vector3, q: THREE.Quaternion): void
  show(on: boolean): void
}
export interface Strike {
  at: THREE.Vector3
  contact?: Contact
  /** Velocity of whatever hit it. */
  v: THREE.Vector3
  speed: number
  /** Null when it was the player. */
  by: Thing | null
  /** On a tumble only the limb making contact transfers its momentum. */
  limbMass?: number
}

/**
 * bolted: stands still until something hits it harder than `grip`, then becomes loose.
 * loose: a normal physics object. fixed: never moves. glass: shatters and lets you through. moved: follows a script.
 */
export type Nature = 'bolted' | 'loose' | 'fixed' | 'glass' | 'moved'

export interface ThingSpec {
  name: string
  cover: Cover
  value: number
  nature: Nature
  shapes: readonly Shape[]
  /** The walking surface follows a flight of wooden treads. */
  stairs?: boolean
  /** A door beside a stair opening always swings into the room. */
  inward?: boolean
  /** A stop keeps the handle short of the wall at the end of a corridor. */
  doorstop?: boolean
  object?: THREE.Object3D
  skin?: Skin
  /** Bits of a building: worth something to land on, not worth a claim every time two of them touch. */
  rubble?: boolean
  /** Drivers look straight through it. */
  unseen?: boolean
  /** Counted towards dares. Pieces of the same object share an id. */
  tally?: { what: 'doors' | 'signs'; id: number }
  /** Physics waits offstage. A carried prop already has a visible place. */
  offstage?: boolean | 'carried'
  /** Gets into trouble by itself. What it does only counts once the player has had something to do with it. */
  wilful?: boolean
  at: readonly [number, number, number]
  ry?: number
  mass?: number
  /** Momentum (kg m/s) that rips it off its bolts. */
  grip?: number
  /** A captive moving platform stays on its guide rails even in a blast. */
  blastProof?: true
  /** Never more than it got: a trampoline that did once demolished the town by itself. */
  bounce?: number
  /** Throws people back up at this share of the speed they came down with. */
  spring?: number
  /** The visible bed follows the feet as a landing compresses it. */
  flexible?: boolean
  /** It goes off when knocked, but only this hard, in metres per second. Caught in a blast it fizzes first. */
  touchy?: number
  friction?: number
  /** Breaks and lets you through even though it is not a fixed window. */
  shatters?: boolean
  /** This pane can bear weight or stop a slow prop before it breaks. */
  solidGlass?: boolean
  /** Rapier collision groups, for things that may stand inside each other. */
  groups?: number
  /** A yielding crash barrier slows a car without rupturing the fuel tank. */
  cushion?: boolean
  /** How soon it stops tumbling. */
  damping?: number
  /** Behind a wall, so that a bang in the street mostly misses it. */
  indoors?: boolean
  /** Windows, and people behind them. */
  cabin?: Cabin
  axles?: Axles
  motor?: Motor
  collision?: Collision
  /** A fixed width and depth, or round contact patches that travel with
   * the model. Each centre sits `rest` above the ground when supported. */
  footprint?: readonly [number, number] | { patches: readonly {
    at: readonly [number, number, number]
    rest: number
    diameter: number
    strength?: number
  }[] }
  /** Time between the first sparks and the fuel tank going up. */
  burning?: () => boolean
  /** Reported to the clauses when it is knocked. */
  mark?: string
  /** Runs once per fling, the first time it takes a real knock. */
  onKnock?: (t: Thing, speed: number) => void
  onReset?: (t: Thing) => void
  /** A rotating walking surface about a fixed hub. */
  pivot?: true | { radius: number; deck: number; lip: number }
  /** The leaf has cleared the doorway after someone turned its handle. */
  onOpen?: () => void
  onLand?: (at: THREE.Vector3, fall: number) => void
  /** A step or landing on the upper surface. The position is borrowed. */
  onTread?: (at: THREE.Vector3, k: number) => void
  /** Reaction to the free hand, including gentle knocks that do no damage. */
  onSmack?: (t: Thing, s: Strike) => void
  /** After a confirmed hit, follow the centre of a spring-loaded button
   * through its stroke. The returned function writes a world point. */
  plunger?: (t: Thing, at: THREE.Vector3) => ((out: THREE.Vector3) => void) | undefined
  /** A pad on top of an object. Refine a reachable hit to place the palm flat. */
  overhand?: (from: THREE.Vector3, at: THREE.Vector3) => boolean
  /** Share of the shove transmitted by a flexible handle to the body. */
  handImpulse?: number
  /** Every hit, however often. Returns the share of its speed the striker keeps because this gave way, or 0. */
  onStrike?: (t: Thing, s: Strike) => number
  /** Glass colour, or what flies off when it is hit. */
  debris?: { bit: Bit; color: readonly number[]; n?: number }
}

const Q = new THREE.Quaternion(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
let ids = 1

/** An object with a price: body, picture and insurance details in one place. */
export class Thing implements Insured {
  readonly id = ids++
  /** What it says on the claim. People change what they are doing. */
  name: string
  readonly cover: Cover
  readonly value: number
  readonly spec: ThingSpec
  readonly body: RigidBody
  readonly colliders: Collider[]
  readonly home: { p: THREE.Vector3; q: THREE.Quaternion }
  readonly before = new THREE.Vector3()
  /** Angular velocity of the car just before impact. */
  readonly turning?: THREE.Vector3
  /** How fast it was turning by then, in radians a second. */
  spin = 0
  readonly mass: number
  state: 'home' | 'loose' | 'gone'
  /** A hook belongs to this appearance, even when the same body is
   * immediately put back in service elsewhere in town. */
  appearance = 0
  knocked = false
  /** Has been awake since it was last put back. Nearly everything in town never is. */
  stirred = false
  /** Seconds it has hardly moved. */
  calm = 0
  /** The step after which it was last sent to sleep. Rapier only does so in the next one. */
  rested = 0
  /** Kept by whoever is steering it. */
  yaw = 0

  private readonly physics: Physics

  constructor(physics: Physics, spec: ThingSpec) {
    this.physics = physics
    this.spec = spec
    if (spec.axles) this.turning = new THREE.Vector3()
    this.name = spec.name
    this.cover = spec.cover
    this.value = spec.value
    this.mass = spec.mass ?? 40
    this.state = 'home'
    this.home = { p: new THREE.Vector3(...spec.at), q: new THREE.Quaternion().setFromAxisAngle(UP, spec.ry ?? 0) }
    const desc = spec.nature === 'loose' ? RAPIER.RigidBodyDesc.dynamic().setSleeping(true) : spec.nature === 'moved' ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.fixed()
    desc.setTranslation(...spec.at).setRotation(this.home.q).setAngularDamping(spec.damping ?? 0.35).setLinearDamping((spec.damping ?? 0.35) / 7)
    this.body = physics.world.createRigidBody(desc)
    // Paper signs and canvas hems take a hit without shifting the centre of gravity.
    const parts = spec.shapes.reduce((n, s) => s.kind === 'box' && s.massless ? n : n + 1, 0)
    this.colliders = spec.shapes.map((s) => {
      const c = shapeDesc(s)
      c.setMass(s.kind === 'box' && s.massless ? 0 : this.mass / parts).setFriction(spec.friction ?? 0.6).setRestitution(spec.bounce ?? 0.25)
      if (spec.bounce !== undefined) c.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
      c.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
      if (this.brittle && !spec.solidGlass) c.setSensor(true)
      if (spec.groups !== undefined) c.setCollisionGroups(spec.groups)
      else if (!spec.axles?.contacts.includes(s)) c.setCollisionGroups(ORDINARY)
      const made = physics.world.createCollider(c, this.body)
      physics.own(made, { kind: 'thing', thing: this })
      return made
    })
    spec.object?.position.copy(this.home.p)
    spec.object?.quaternion.copy(this.home.q)
  }

  get brittle(): boolean {
    return this.spec.nature === 'glass' || this.spec.shatters === true
  }

  get moving(): boolean {
    return this.body.isDynamic() && !this.body.isSleeping()
  }

  /** Loose furniture can slide away without taking a scoring hit. */
  get displaced(): boolean {
    if (this.state !== 'home' || this.knocked) return true
    if (!this.stirred) return false
    const p = this.body.translation(), q = this.body.rotation()
    return this.home.p.distanceToSquared(P.set(p.x, p.y, p.z)) > 0.07 ** 2 || Math.abs(this.home.q.dot(Q.set(q.x, q.y, q.z, q.w))) < 0.998
  }

  loosen(): void {
    if (this.state !== 'home' || this.spec.nature === 'fixed' || this.brittle) return
    this.state = 'loose'
    this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
    this.physics.free(this)
  }

  remove(): void {
    this.state = 'gone'
    if (this.spec.object) this.spec.object.visible = false
    this.spec.skin?.show(false)
    this.body.setEnabled(false)
  }

  /** Bolted, loose or on rails again, as it was made. */
  private restore(): void {
    const { nature } = this.spec
    this.body.setBodyType(nature === 'loose' ? RAPIER.RigidBodyType.Dynamic : nature === 'moved' ? RAPIER.RigidBodyType.KinematicPositionBased : RAPIER.RigidBodyType.Fixed, false)
  }

  /** Enter, from wherever it was kept. */
  appear(at: THREE.Vector3): void {
    this.appearance++
    this.state = 'home'
    this.knocked = false
    // it may have left lying down
    this.restore()
    this.body.setTranslation(at, true)
    this.body.setEnabled(true)
    if (this.spec.object) this.spec.object.visible = true
    this.spec.skin?.show(true)
    this.physics.free(this)
    this.sync()
  }

  /** Back on its feet after a fall, still cross. Only for things that follow a script. */
  stand(at: THREE.Vector3): void {
    this.appearance++
    this.state = 'home'
    this.knocked = false
    this.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true)
    this.body.setTranslation(at, true)
    this.body.setRotation(this.home.q, true)
  }

  /** Out of everybody's way, but still to be seen: whoever has hold of it moves the picture. */
  ride(): void {
    this.appearance++
    this.state = 'gone'
    this.body.setEnabled(false)
  }
  carried(p: THREE.Vector3, q: THREE.Quaternion): void {
    const { object: o, skin } = this.spec
    skin?.place(p, q)
    o?.position.copy(p)
    o?.quaternion.copy(q)
  }
  /** Thrown clear, from wherever it was being carried. */
  alight(p: THREE.Vector3, q: THREE.Quaternion, v: { x: number; y: number; z: number }): void {
    this.state = 'loose'
    this.body.setEnabled(true)
    this.body.setTranslation(p, true)
    this.body.setRotation(q, true)
    this.body.setLinvel(v, true)
    this.physics.free(this)
  }

  /** Copy the physics pose to the picture. */
  sync(): void {
    if (this.spec.object || this.spec.skin) this.carried(P.copy(this.body.translation() as THREE.Vector3), Q.copy(this.body.rotation() as THREE.Quaternion))
  }

  /** This will do. Unless it has fallen over, or off. */
  land(): void {
    const { body, home } = this, p = body.translation(), q = body.rotation()
    P.set(p.x, p.y, p.z)
    Q.set(q.x, q.y, q.z, q.w)
    if (P.distanceTo(home.p) > 0.3 || Math.abs(Q.dot(home.q)) < 0.999) return
    home.p.copy(P)
    home.q.copy(Q)
    this.rest()
    this.sync()
  }

  /** Asleep, and as good as where it started. */
  private get settled(): boolean {
    if (!this.body.isSleeping()) return false
    const p = this.body.translation(), q = this.body.rotation(), h = this.home
    return h.p.distanceToSquared(P.set(p.x, p.y, p.z)) < 6e-4 && Math.abs(h.q.dot(Q.set(q.x, q.y, q.z, q.w))) > 0.9999
  }

  /** Asleep where it is. Moving a body wakes it at the next step whatever Rapier is told, so this does not. */
  rest(): void {
    const { body } = this
    body.setLinvel({ x: 0, y: 0, z: 0 }, false)
    body.setAngvel({ x: 0, y: 0, z: 0 }, false)
    body.sleep()
    this.rested = this.physics.turn
  }

  reset(): void {
    this.appearance++
    const { nature } = this.spec
    // telling a thousand sofas to stay where they are wakes every one of them up
    if ((nature === 'loose' || nature === 'bolted') && !this.knocked && this.state === 'home' && !this.spec.offstage && (!this.stirred || this.settled)) return void this.spec.onReset?.(this)
    this.stirred = false
    if (nature !== 'fixed' && nature !== 'glass') {
      this.restore()
      this.body.setTranslation(this.home.p, false)
      this.body.setRotation(this.home.q, false)
      if (nature === 'loose') this.rest()
    }
    if (this.state === 'gone') {
      this.body.setEnabled(true)
      if (this.spec.object) this.spec.object.visible = true
      this.spec.skin?.show(true)
    }
    this.state = 'home'
    this.knocked = false
    this.sync()
    this.spec.onReset?.(this)
    if (this.spec.offstage === 'carried') this.ride()
    else if (this.spec.offstage) this.remove()
  }
}

function shapeDesc(s: Shape): InstanceType<typeof RAPIER.ColliderDesc> {
  switch (s.kind) {
    case 'box': {
      const d = RAPIER.ColliderDesc.cuboid(...s.half)
      if (s.at) d.setTranslation(...s.at)
      if (s.ry || s.rx) d.setRotation(Q.setFromEuler(new THREE.Euler(s.rx ?? 0, s.ry ?? 0, 0, 'YXZ')))
      return d
    }
    case 'ball': {
      const d = RAPIER.ColliderDesc.ball(s.r)
      if (s.at) d.setTranslation(...s.at)
      return d
    }
    case 'post': {
      const d = RAPIER.ColliderDesc.cylinder(s.h / 2, s.r)
      if (s.at) d.setTranslation(...s.at)
      if (s.axis === 'x') d.setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 })
      if (s.axis === 'z') d.setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
      return d
    }
    case 'mesh': {
      const g = s.geometry
      return RAPIER.ColliderDesc.trimesh(new Float32Array(g.getAttribute('position').array), new Uint32Array(g.index?.array ?? []),
        s.smooth ? RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES : undefined)
    }
    case 'hull': {
      const d = RAPIER.ColliderDesc.convexHull(new Float32Array(s.points.flatMap((p) => p.toArray())))
      if (!d) throw new Error('Those points do not enclose anything')
      return d
    }
  }
}
