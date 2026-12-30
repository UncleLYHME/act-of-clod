import * as THREE from 'three'
import { glass, pane } from '../gfx/surface.ts'
import type { Particles } from '../gfx/particles.ts'
import type { Sound } from '../audio/sound.ts'
import type { Thing } from '../physics/thing.ts'
import { CONTENTS, RAPIER } from '../physics/physics.ts'
import type { Site } from './context.ts'
import { Handles } from './handles.ts'
import type { Leaf } from './panels.ts'
import { light } from './joinery.ts'

const up = new THREE.Vector3(0, 1, 0)
const panel = new THREE.Matrix4(), point = new THREE.Vector3(), rotation = new THREE.Quaternion()

const inverse = new THREE.Quaternion(), local = new THREE.Vector3(), ahead = new THREE.Vector3()
const smooth = THREE.MathUtils.smoothstep
const THROW = .12 // hinge offset to let a corridor leaf fold against the wall
const spaceToClose = new RAPIER.Capsule(.43, .38)

interface Swing {
  side: number
  width: number
  fold: boolean
  pull: boolean
  progress: number
  closing: boolean
  drawn?: boolean
  pace: number
  hold: number
  stalled: number
  warning: number
  sweep: InstanceType<typeof RAPIER.Cuboid>
}

/** Rotate the centre and the collider round the same jamb. The offset
 * carries a corridor door past 90° so it folds back against the wall. */
function position(t: Thing, s: Swing, k: number): void {
  const arc = !s.fold ? .5 : t.spec.doorstop ? .7 : .985
  const a = s.side * Math.PI * arc * smooth(k, 0, 1)
  const off = s.fold ? THROW : 0, c = Math.cos(a) - 1, sin = Math.sin(a)
  point.set(c * s.width + sin * off, 0, -sin * s.width + c * off).applyQuaternion(t.home.q).add(t.home.p)
  rotation.setFromAxisAngle(up, a).multiply(t.home.q)
}

function closeTime(t: Thing, s: Swing): number {
  if (s.drawn) return Math.hypot(2 * s.width - .48, .61)
  // Keep the outer edge of a wide shop door from overtaking the wrist.
  if (s.fold) return t.spec.doorstop ? .74 : 1.06
  return Math.max(.6, s.width)
}

export class Doors {
  private readonly moving = new Map<Thing, Swing>()
  private readonly site: Site
  handles!: Handles
  constructor(site: Site) { this.site = site }
  private readonly entrances: Thing[] = []
  private readonly leaves: Thing[] = []
  private glass?: THREE.InstancedMesh
  private dirty = true

  /** The threshold stays put when its door swings away. */
  entranceAt(at: THREE.Vector3, range = 3): Thing | undefined {
    return this.entrances.find(t => t.home.p.distanceToSquared(at) < range ** 2)
  }

  /** Give passers-by a head start while the visitor is still reaching. */
  get pavement(): Thing | undefined {
    const latch = this.handles.active
    if (latch && this.entrances.includes(latch)) return latch
    for (const [t, swing] of this.moving) if (swing.side < 0 && this.entrances.includes(t)) return t
  }

  /** One transparent draw for both sides of every exterior door. */
  fit(doors: Leaf[], timber: Thing[] = [], glazed: Thing[] = []): void {
    const { scene } = this.site
    this.handles = new Handles(scene, [...doors, ...[...timber, ...glazed].map(thing => ({ thing }))])
    const leaves = doors.filter(d => d.outside).map(d => d.thing).concat(glazed)
    this.entrances.push(...leaves, ...timber)
    this.leaves.push(...leaves)
    // The sun hits the inner face during a pull. Leave the street
    // visible behind the reflection even when the pane fills the view.
    const material = glass(.13)
    material.color.setHex(0x304c65)
    material.side = THREE.DoubleSide
    material.forceSinglePass = true
    const mesh = this.glass = new THREE.InstancedMesh(pane(new THREE.PlaneGeometry(1, 1)), material, leaves.length)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(mesh)
    this.draw()
  }

  draw(eye?: THREE.Vector3): void {
    if (eye) this.handles.draw(eye)
    const mesh = this.glass
    if (!mesh) return
    if (!this.dirty && !this.leaves.some(t => t.state !== 'home')) return
    this.dirty = false
    mesh.count = 0
    for (const t of this.leaves) {
      const shape = t.spec.shapes[0]
      if (t.state === 'gone' || shape?.kind !== 'box') continue
      const w = shape.half[0] * 2, h = shape.half[1] * 2
      rotation.copy(t.body.rotation() as THREE.Quaternion)
      point.set(0, h * light.y, 0).applyQuaternion(rotation).add(t.body.translation() as THREE.Vector3)
      panel.makeRotationFromQuaternion(rotation).setPosition(point).scale(point.set(w * light.w, h * light.h, 1))
      mesh.setMatrixAt(mesh.count++, panel)
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  /** In a narrow shop aisle or beside a parked car the leaf can fit
   * even when the visitor has nowhere to stand. Push away instead. */
  pullToOpen(t: Thing, face: number, manual: boolean): boolean {
    if (t.spec.inward) return face > 0
    const shape = t.spec.shapes[0]
    if (!manual || shape?.kind !== 'box' || shape.half[0] < .7) return manual
    const half = shape.half[0], { physics } = this.site
    const roomAt = (x: number, z: number): boolean => {
      point.set(x, -.48, face * z).applyQuaternion(t.home.q).add(t.home.p)
      return !physics.world.intersectionWithShape(point, t.home.q, spaceToClose, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined, undefined, t.body, c => {
          const owner = physics.ownerOf(c)
          return owner?.kind === 'thing' && (!!owner.thing.spec.axles || owner.thing.spec.groups === CONTENTS)
        })
    }
    return roomAt(half + .2, half + .42) && roomAt(.442 - half, 2 * half + .24)
  }

  open(t: Thing, visitor: THREE.Vector3, manual = false, pull = manual): boolean {
    const shape = t.spec.shapes[0]
    if (t.state !== 'home' || t.spec.tally?.what !== 'doors' || shape?.kind !== 'box' || this.moving.has(t)) return false
    const from = local.copy(visitor).sub(t.home.p).applyQuaternion(inverse.copy(t.home.q).invert()).z >= 0 ? 1 : -1
    // Walk through by pushing. An explicit Open pulls the leaf towards
    // the visitor so the handle is still in reach to close it again.
    // A jamb beside the stairs always opens away from the treads.
    const side = t.spec.inward ? -1 : pull ? -from : from
    const fold = side > 0 && !manual && !this.leaves.includes(t)
    const [width, height] = shape.half
    // A free-standing street gate has an outdoor chase camera on
    // both sides. Let the lens follow the player through before it shuts.
    const hold = manual || t.cover === 'street' ? 1.8 : .5
    this.moving.set(t, { side, width, progress: 0, fold, pull: from !== side, closing: false, pace: 1, hold, stalled: 0, warning: 0,
      sweep: new RAPIER.Cuboid(width, height - .08, .075) })
    this.site.sound.play('hinge', { at: t.home.p, k: .62 })
    t.stirred = true
    return true
  }

  swing(t: Thing): Readonly<Swing> | undefined {
    return this.moving.get(t)
  }

  jammed(at: THREE.Vector3): boolean {
    for (const [t, s] of this.moving) if ((s.stalled > .27 || s.warning > 0) && t.home.p.distanceToSquared(at) < 9) return true
    return false
  }

  /** Check the whole return path before leading the player around a
   * propped door. The obstruction can still move during the approach. */
  canPull(t: Thing): boolean {
    const s = this.moving.get(t)
    if (!s || s.closing || s.progress < 1) return false
    if (!this.propped(t, s)) { s.warning = 0; return true }
    if (s.warning <= 0) this.site.sound.play('denied')
    s.warning = 1.35
    return false
  }

  hold(t: Thing): void {
    const s = this.moving.get(t)
    if (s && !s.closing) s.hold = Math.max(s.hold, .32)
  }

  /** Check both the person in the doorway and their next stride. A visitor
   * reversing towards the door has priority over the return spring. */
  private occupied(t: Thing, s: Swing, closing: boolean): boolean {
    const person = this.site.events.pedestrian()
    if (!person) return false
    const inverseHome = inverse.copy(t.home.q).invert()
    local.copy(person.pos).sub(t.home.p).applyQuaternion(inverseHome)
    if (Math.abs(local.y) > 2.1) return false
    ahead.copy(person.vel).applyQuaternion(inverseHome).multiplyScalar(.22).add(local)
    const off = s.fold ? THROW : 0
    const near = (p: THREE.Vector3) => Math.abs(p.x) < s.width + .36 && Math.abs(p.z) < .46 ||
      (p.z * s.side < 0 && (!s.fold ? p.x >= -s.width - .35 : true) &&
        Math.hypot(p.x + s.width, p.z + off) < Math.hypot(s.width * 2, off) + .45)
    if (!closing) return near(local)
    if (!s.drawn && (Math.abs(local.z) < .46 && Math.abs(local.x) < s.width + .36 ||
      near(ahead) && Math.abs(ahead.z) + .03 < Math.abs(local.z))) return true
    // A hand can start the closing swing before the rest of the body
    // clears its entire arc. Test the next few degrees against the capsule.
    // Compare like instants. Testing the future door against a foot that
    // is already stepping away makes a narrow door bounce open mid-pull.
    const time = .04
    position(t, s, Math.max(0, s.progress - time / closeTime(t, s)))
    local.copy(person.pos).addScaledVector(person.vel, time).sub(point).applyQuaternion(inverse.copy(rotation).invert())
    return Math.hypot(Math.max(0, Math.abs(local.x) - s.width), local.z) < .44
  }

  /** Angular speed while walking backwards with the handle. */
  speed(t: Thing): number {
    const s = this.moving.get(t)
    return s?.drawn ? s.pace * 3 * Math.PI * s.progress * (1 - s.progress) / closeTime(t, s) : 0
  }

  /** The player has just hooked the edge of the open door behind them. */
  close(t: Thing, draw = false): boolean {
    const s = this.moving.get(t)
    if (!s || s.closing || s.progress < 1) return false
    s.drawn = draw
    if (this.occupied(t, s, true)) { s.drawn = false; return false }
    s.closing = true
    return true
  }

  letGo(t: Thing): void {
    const s = this.moving.get(t)
    if (s) s.drawn = false
  }

  /** People, vehicles and loose furniture can prop a door open. Ignore
   * the jamb and fixed floor that touch it throughout its travel. */
  private blocked(t: Thing, s: Swing): boolean {
    return !!this.site.physics.world.intersectionWithShape(point, rotation, s.sweep,
      RAPIER.QueryFilterFlags.EXCLUDE_FIXED, undefined, undefined, t.body,
      c => {
        const o = this.site.physics.ownerOf(c)
        // The carried pane yields to cars, but a door mustn't sweep
        // straight through the glass between its two carriers.
        if (c.isSensor()) return o?.kind === 'thing' && o.thing.spec.mark === 'pane'
        return o?.kind === 'thing' || o?.kind === 'limb' && !this.site.events.pedestrian()
      })
  }

  /** A bin left in the arc should keep the leaf still. Do not keep
   * swinging it partway closed to rediscover the same obstruction. */
  private propped(t: Thing, s: Swing): boolean {
    const samples = s.fold ? 32 : 16
    for (let i = 0; i < samples; i++) {
      position(t, s, i / samples)
      if (this.blocked(t, s)) return true
    }
    return false
  }

  /** A shoulder charge splits the leaf. A whole fallen panel would wedge
   * sideways between the runner and the next doorway in a narrow passage. */
  splinter(t: Thing, velocity: THREE.Vector3, particles: Particles, sound: Sound): void {
    const at = t.body.translation(), push = { x: velocity.x * 0.6, y: 1.3, z: velocity.z * 0.6 }
    const glazed = this.leaves.includes(t)
    particles.burst('crumb', at, { n: 12, speed: 4, size: 0.18, life: 1.15, spread: 0.56,
      color: t.spec.debris?.color ?? [0xa35c38], push })
    if (glazed) particles.burst('shard', { x: at.x, y: at.y + 0.41, z: at.z },
      { n: 16, speed: 3.5, size: 0.073, life: 1.05, spread: 0.34, color: [0xe0fbff, 0x86cfd8], push })
    sound.play(glazed ? 'glass' : 'snap', { at, k: 0.68 })
    this.moving.delete(t)
    this.dirty = true
    t.remove()
  }

  step(h: number): void {
    for (const [t, s] of this.moving) {
      if (t.state !== 'home') { this.moving.delete(t); continue }
      if (s.warning > 0) s.warning -= h
      // A step up over the sill or a limp can slow the person pulling
      // the handle. Let the leaf wait for their shoulder to clear.
      const pulling = s.drawn && this.site.events.pedestrian()
      if (pulling) {
        local.copy(pulling.pos).sub(t.body.translation() as THREE.Vector3)
          .applyQuaternion(inverse.copy(t.body.rotation() as THREE.Quaternion).invert())
        s.pace = smooth(Math.abs(local.z), .48, .59)
      } else s.pace = 1
      if (s.closing && this.occupied(t, s, true)) {
        s.closing = false
        s.drawn = false
        s.hold = .36
      }
      if (!s.closing && s.progress === 1) {
        if (this.occupied(t, s, false)) { this.hold(t); continue }
        if ((s.hold -= h) > 0) continue
        if (this.propped(t, s)) { s.hold = .45; continue }
        s.closing = true
      }
      // A folded panel travels twice as far. Ease it away from the wall
      // gently enough for the person holding the handle to take a step back.
      const openTime = s.pull ? .57 + Math.max(0, s.width - .7) * .4 : s.fold ? t.spec.doorstop ? .48 : .57 : .42
      const step = s.closing ? -h * s.pace / closeTime(t, s) : h / openTime
      const k = THREE.MathUtils.clamp(s.progress + step, 0, 1)
      position(t, s, k)
      if (this.blocked(t, s)) {
        if (s.closing) {
          s.closing = false
          s.drawn = false
          s.hold = .65
        } else {
          // Let a passer-by finish crossing before opening into the street.
          // If a bin stays put, ease back to the jamb once the gap is clear.
          if (!s.stalled) this.site.sound.play('door', { at: point, k: .26 })
          s.stalled += h
          if (s.stalled > .95 && !this.occupied(t, s, true)) s.closing = true
        }
        continue
      }
      s.stalled = 0
      s.progress = k
      t.body.setTranslation(point, false)
      t.body.setRotation(rotation, false)
      this.dirty = true
      t.sync()
      if (k === 1) t.spec.onOpen?.()
      if (!k) {
        this.moving.delete(t)
        t.stirred = false
        this.site.sound.play('shut', { at: t.home.p, k: this.leaves.includes(t) ? .93 : .68 })
      }
    }
  }

  reset(): void {
    this.moving.clear()
    this.handles.press = 0
    this.handles.active = undefined
    this.dirty = true
  }
}
