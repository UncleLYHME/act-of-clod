import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import type { Thing } from '../physics/thing.ts'
import type { Claim, Line } from '../rules/claim.ts'
import type { Blame } from './blame.ts'
import type { FlingWorld } from './fling.ts'
import type { Lit } from './lit.ts'

const V = new THREE.Vector3(), W = new THREE.Vector3()
/** Share of a blast's reach within which it sets other things off. */
const SPARK = 0.72

/** The fling it happens in. */
export interface Shaken {
  readonly w: FlingWorld
  readonly claim: Claim
  readonly blame: Blame
  readonly lit: Lit
  readonly boom: { heat: number }
  blasted: number
  /** Off their feet, if they were on them. */
  flatten(): void
  bruise(): void
  linger(seconds: number): void
  shatter(t: Thing, v: THREE.Vector3): void
  first(t: Thing, speed: number): void
  write(line: Line | null, at: THREE.Vector3, speed: number): void
}

/** A flame touching a tank or drum acts on that object alone. The
 * object's own fuse supplies the delay, the blast and its power. */
export function ignite(f: Shaken, t: Thing, at: THREE.Vector3): void {
  if (t.state === 'gone' || t.spec.burning?.()) return
  const mine = !f.blame.aside
  f.blame.on(t, mine)
  if (t.spec.burning) {
    t.spec.onStrike?.(t, { at: at.clone(), v: new THREE.Vector3(0, 6, 0), speed: 21, by: null })
    if (!t.spec.burning()) return
  } else if (!t.knocked && t.spec.touchy) f.first(t, 99)
  else return
  if (mine) f.write(f.claim.knockOn(t, 6), at.clone(), 6)
}

/** `wreck` is what it does to buildings, which can take more or less than people can. */
export function blast(f: Shaken, at: THREE.Vector3, power: number, wreck = power): void {
  const { particles: p, sound, rig, ragdoll: r, physics } = f.w, radius = 5 + 11 * power
  if (!f.blame.aside) f.blasted++
  sound.play('boom', { k: 0.65 + power * 0.35, at })
  rig.kick(power * clamp(1.5 - r.position(V).distanceTo(at) / 50, 0.2, 1))
  f.w.town.blast(at, Math.max(radius, 9), wreck)
  // one bang is a bang; two is an occasion
  f.boom.heat += power
  if (f.boom.heat > 1) f.w.spectacle(at.clone(), 8 + 10 * power, 2.6)
  p.burst('puff', at, { n: Math.round(34 * power + 8), speed: 9 * power + 3, size: 0.8 * power + 0.25, life: 1.3, color: power > 0.8 ? [0xf2a03a, 0x6a5a70, 0xe8602a, 0x8a7a88] : [0xe8792a, 0xfbe9cf, 0xf5c08a] })
  p.burst('star', at, { n: Math.round(70 * power), speed: 17 * power + 4, size: 0.2, life: 1.7, color: [0xf2c23a, 0xe8505f, 0x5fc0d0, 0xf5efe0, 0x9f6fd0] })
  r.position(V)
  const reach = 1 - V.distanceTo(at) / radius
  if (reach > 0) {
    f.flatten()
    r.release()
    const dir = V.sub(at).normalize()
    r.shove(new THREE.Vector3(dir.x * 15, 13 + 7 * reach, dir.z * 15).multiplyScalar(power * (0.6 + reach * 0.5)), 3)
    f.bruise()
    if (power > 0.8) f.linger(0.7)
  }
  for (const t of physics.things) {
    if (t.state === 'gone' || t.spec.nature === 'fixed' || t.spec.blastProof) continue
    const pos = W.copy(t.body.translation() as THREE.Vector3), d = pos.distanceTo(at)
    // what is indoors is mostly behind a wall
    if (d > (t.cover === 'contents' || t.spec.indoors ? radius * 0.4 : radius) || d < 0.01) continue
    f.blame.on(t, !f.blame.aside)
    const k = (1 - d / radius) * power, out = pos.clone().sub(at).normalize()
    if (t.brittle) f.shatter(t, out.multiplyScalar(12))
    else {
      t.spec.onStrike?.(t, { at: pos.clone(), v: out.clone().multiplyScalar(12), speed: (1 - d / radius) * 38, by: null })
      t.loosen()
      const lift = clamp(90 / t.mass, 0.12, 1.4)
      t.body.setLinvel({ x: out.x * 16 * k * lift, y: (4 + 13 * k) * lift, z: out.z * 16 * k * lift }, true)
      t.body.setAngvel({ x: (Math.random() - 0.5) * 9 * lift, y: (Math.random() - 0.5) * 9 * lift, z: (Math.random() - 0.5) * 9 * lift }, true)
      if (t.spec.touchy === undefined) f.first(t, 6)
      else if (!t.knocked && d < radius * SPARK) f.lit.add(t, d)
    }
    // a blast touches everything at once, so each item is worth the minimum
    if (!f.blame.aside) f.write(f.claim.knockOn(t, 3), pos.clone(), 6)
  }
}
