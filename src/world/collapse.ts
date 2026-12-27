import * as THREE from 'three'
import { BITS, MASONRY } from '../physics/physics.ts'
import type { Shape, Strike, Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'

/** An outside wall that may come away by itself. */
export interface Slab { piece: number; at: THREE.Vector3; half: readonly [number, number, number] }
/** A room that has come away from its building. */
export interface Loosened {
  /** Relative to the middle of the room. */
  shapes: Shape[]
  pieces: number[]
  slabs: Slab[]
  /** Furniture, which goes down with the room. */
  cargo: Thing[]
}
/** One room's worth of building. */
export interface Lump {
  /** World position of its middle before anything went wrong. */
  at: THREE.Vector3
  /** Takes the room out of the building. Until its turn comes it stands where it stood. */
  release: () => Loosened
  /** Storeys above the one that gave way, from 1. */
  level: number
  /** Metres from its floor to its middle. */
  tall: number
}
interface Falling {
  lump: Lump
  /** Once it has been released. */
  room: { thing: Thing; pieces: number[]; slabs: Slab[]; cargo: { thing: Thing; p: THREE.Vector3; q: THREE.Quaternion }[] } | null
  /** Seconds before it notices there is nothing underneath. */
  wait: number
  /** Metres it has to go, and has gone. */
  far: number
  gone: number
  v: number
  lean: number
  axis: THREE.Vector3
}

const V = new THREE.Vector3(), W = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion()
/** Falls slower than it should, or it is over before anybody has looked. */
const PULL = 8.5, FASTEST = 15
/** Rooms burst this far above whatever they land on, so that nobody is ever under one. */
const GAP = 1.1
/** Whole walls in the street, at most. */
const SLABS = 14
/** Rooms that may burst, and rooms that may come away, in one step. A whole storey at once is a very long step. */
const BURSTS = 2, RELEASES = 2
/** Furniture that makes it out of the building. The rest is part of the building now. */
const SURVIVORS = 14
const DUST = [0xcbb8a4, 0xb5a496, 0xdccbb6] as const

/**
 * A building going to pieces. The storey that failed is gone; the rooms above come down after it one by one, weak
 * side first, and each bursts into rubble where it lands. Walls peel off on the way.
 */
export class Collapse {
  time = 0
  /** Middle of the falling mass, for the camera. */
  readonly centre = new THREE.Vector3()
  private readonly site: Site
  private readonly name: string
  private readonly color: readonly number[]
  private readonly dir: THREE.Vector3
  private readonly falling: Falling[] = []
  private readonly slabs: { thing: Thing; piece: number; hit: boolean }[] = []
  /** Switched off. Taking a body out of the world is slow, so that waits until the town is put back. */
  private readonly spent: Thing[] = []
  private survivors = 0
  private readonly landed: () => void
  private readonly most: number
  private dustRest = 0
  private noise = 0
  /** Whoever brought it down, if that was not the claimant. Hitting what is left does not change that. */
  readonly culprit: ReturnType<Site['events']['attribute']>

  /** `dir` is the way it leans, `floor` the height it all lands at. */
  constructor(site: Site, o: { name: string; lumps: readonly Lump[]; dir: THREE.Vector3; floor: number; color: readonly number[]; landed: () => void }) {
    this.site = site
    this.culprit = site.events.attribute()
    this.name = o.name
    this.color = o.color
    this.dir = o.dir
    this.landed = o.landed
    this.most = o.lumps.length
    const r = site.rng, first = Math.max(...o.lumps.map((l) => l.at.dot(o.dir)))
    for (const lump of o.lumps) {
      const { at, level } = lump
      this.centre.addScaledVector(at, 1 / o.lumps.length)
      // plenty of them never make it to the ground in one piece
      const far = Math.max(0.4, at.y - lump.tall - o.floor - GAP - (level - 1) * 0.3)
      this.falling.push({ lump, room: null, wait: (first - at.dot(o.dir)) * 0.085 + level * 0.1 + r() * 0.12, far: r.chance(0.45) ? far * r.range(0.3, 0.85) : far, gone: 0, v: 0, lean: 0, axis: new THREE.Vector3(r.range(-1, 1), r.range(-0.2, 0.2), r.range(-1, 1)).normalize() })
    }
  }

  /** Rooms are still on their way down. */
  get coming(): boolean {
    return this.falling.length > 0
  }
  get moving(): boolean {
    return this.falling.length > 0 || (this.time < 8 && this.slabs.some(({ thing: t }) => t.moving && t.before.lengthSq() > 1.5))
  }

  step(h: number): void {
    if (this.culprit) this.culprit(() => this.advance(h))
    else this.advance(h)
  }
  private advance(h: number): void {
    this.time += h
    this.dustRest -= h
    this.noise -= h
    for (let i = this.slabs.length - 1; i >= 0; i--) {
      const s = this.slabs[i]
      if (s?.hit) {
        this.slabs.splice(i, 1)
        this.shatter(s.thing, s.piece)
      }
    }
    let bursts = BURSTS, releases = RELEASES
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]
      if (!f) continue
      const { lump } = f, { at } = lump
      if ((f.wait -= h) > 0.5) continue
      if (!f.room) {
        if (releases-- <= 0) continue
        f.room = this.release(f)
      }
      const { thing, cargo } = f.room
      if (f.wait > 0) {
        // a last shudder
        thing.body.setNextKinematicTranslation(V.copy(at).addScaledVector(f.axis, Math.sin(this.time * 70) * 0.035))
        continue
      }
      if (f.v === 0) this.peel(f.room, at)
      f.v = Math.min(FASTEST, f.v + PULL * h)
      f.gone = Math.min(f.far, f.gone + f.v * h)
      f.lean += f.v * 0.055 * h
      const out = f.gone * 0.07 * lump.level
      thing.before.set(this.dir.x * f.v * 0.1, -f.v, this.dir.z * f.v * 0.1)
      V.set(at.x + this.dir.x * out, at.y - f.gone, at.z + this.dir.z * out)
      thing.body.setNextKinematicTranslation(V)
      thing.body.setNextKinematicRotation(Q.setFromAxisAngle(f.axis, f.lean))
      for (const c of cargo) c.thing.carried(P.copy(c.p).applyQuaternion(Q).add(V), R.multiplyQuaternions(Q, c.q))
      if (this.dustRest < 0) {
        this.dustRest = 0.045
        this.site.particles.burst('crumb', V, { n: 3, speed: 3, size: 0.2, life: 3, color: this.color, spread: 2.2 })
      }
      if (f.gone < f.far || bursts-- <= 0) continue
      this.falling.splice(i, 1)
      this.burst(f.lump, f.room, V, Q)
    }
  }

  private release({ lump: { at, release } }: Falling): NonNullable<Falling['room']> {
    const { site } = this, { shapes, pieces, slabs, cargo } = release()
    const thing = site.add({
      name: `Falling masonry, ${this.name}`, cover: 'building', value: 420, nature: 'moved', at: [at.x, at.y, at.z], mass: 400, friction: 0.8, bounce: 0.02, grip: Infinity, rubble: true, groups: MASONRY, shapes,
      skin: { place: (p, q) => { for (const id of pieces) site.masonry.place(id, p, q, at) }, show: (on) => { for (const id of pieces) site.masonry.show(id, on) } },
    })
    thing.state = 'loose'
    return { thing, pieces, slabs, cargo: cargo.map((t) => {
      const p = new THREE.Vector3().copy(t.body.translation() as THREE.Vector3).sub(at), q = new THREE.Quaternion().copy(t.body.rotation() as THREE.Quaternion)
      t.ride()
      return { thing: t, p, q }
    }) }
  }

  /** Some of the walls would rather go their own way. */
  private peel(room: NonNullable<Falling['room']>, at: THREE.Vector3): void {
    const { site } = this, r = site.rng
    for (const s of room.slabs) {
      if (this.slabs.length >= SLABS * site.mess || !r.chance(0.34)) continue
      const out = W.copy(s.at).sub(at).setY(0).normalize(), speed = r.range(2, 5)
      room.pieces.splice(room.pieces.indexOf(s.piece), 1)
      const thing = site.add({
        name: `Wall, formerly of ${this.name}`, cover: 'building', value: 420, nature: 'loose', at: [s.at.x, s.at.y, s.at.z], mass: 120, friction: 0.85, bounce: 0.02, rubble: true, damping: 0.8, groups: BITS, shapes: [{ kind: 'box', half: [s.half[0], s.half[1], s.half[2]] }],
        skin: { place: (p, q) => site.masonry.place(s.piece, p, q, s.at), show: (on) => site.masonry.show(s.piece, on) }, onStrike: (_, k) => this.knocked(thing, k),
      })
      thing.state = 'loose'
      thing.body.setLinvel({ x: out.x * speed, y: r.range(0, 1.5), z: out.z * speed }, true)
      thing.body.setAngvel({ x: out.z * 1.6, y: r.range(-0.6, 0.6), z: -out.x * 1.6 }, true)
      this.slabs.push({ thing, piece: s.piece, hit: false })
    }
  }
  private knocked(t: Thing, s: Strike): number {
    const slab = this.slabs.find((x) => x.thing === t)
    // taken to bits before the next step: the physics engine is still using it
    if (slab && s.speed > 5) slab.hit = true
    return 0
  }
  private shatter(t: Thing, piece: number): void {
    const p = V.copy(t.body.translation() as THREE.Vector3).clone(), v = t.before.clone().multiplyScalar(0.35)
    this.site.masonry.show(piece, false)
    t.remove()
    this.spent.push(t)
    this.site.rubble.toss(p, 4, { v: { x: v.x, y: 1.5, z: v.z }, speed: 3, spread: 1.1, color: this.color })
    this.cloud(p, 0.8)
  }

  private burst(lump: Lump, room: NonNullable<Falling['room']>, at: THREE.Vector3, turn: THREE.Quaternion): void {
    const { site, falling } = this, r = site.rng, p = at.clone().setY(at.y - lump.tall * 0.4)
    room.thing.remove()
    this.spent.push(room.thing)
    // outwards, but mostly the way it was leaning
    const push = W.set(p.x - this.centre.x, 0, p.z - this.centre.z).clampLength(0, 3).addScaledVector(this.dir, 1.6)
    site.rubble.toss(p, this.most > 24 ? 2 : 3, { v: { x: push.x, y: 1, z: push.z }, speed: 3.5, spread: 1.7, color: this.color })
    for (const c of room.cargo) {
      if (this.survivors >= SURVIVORS * site.mess || !r.chance(0.3)) c.thing.remove()
      else {
        this.survivors++
        c.thing.alight(P.copy(c.p).applyQuaternion(turn).add(at), R.multiplyQuaternions(turn, c.q), { x: push.x * 1.5 + r.range(-2, 2), y: r.range(2, 5), z: push.z * 1.5 + r.range(-2, 2) })
      }
    }
    site.events.wrecked(room.cargo.map((c) => c.thing), p)
    this.cloud(p, 1)
    if (falling.length === this.most - 1) this.landed()
    if (!falling.length) this.centre.copy(p)
  }
  private cloud(at: THREE.Vector3, k: number): void {
    const { particles, sound } = this.site
    particles.burst('puff', at, { n: Math.round(10 * k), speed: 7, size: 1.32 * k + 0.2, life: 2.4, color: DUST, spread: 2 })
    if (k > 0.65) particles.burst('paper', at, { n: 7, speed: 8, size: 0.18, life: 3, color: [0xfff1d4, 0xeeb24f], spread: 2, push: { x: 0, y: 4, z: 0 } })
    particles.burst('crumb', at, { n: Math.round(12 * k), speed: 8, size: 0.24, life: 5, color: this.color, spread: 2 })
    if (this.noise > 0) return
    this.noise = 0.09
    sound.play('crunch', { k: 0.6 + k * 0.4, at })
  }

  /** Middle of what is still in the air. */
  follow(): THREE.Vector3 {
    const n = this.falling.length
    if (!n) return this.centre
    W.set(0, 0, 0)
    for (const { lump: { at }, gone } of this.falling) W.addScaledVector(V.set(at.x, at.y - gone, at.z), 1 / n)
    return this.centre.lerp(W, 0.2)
  }

  clear(): void {
    for (const t of [...this.falling.flatMap((f) => f.room?.thing ?? []), ...this.slabs.map((s) => s.thing), ...this.spent]) this.site.physics.drop(t)
    this.falling.length = this.slabs.length = this.spent.length = 0
  }
}
