import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK, type Look } from '../gfx/surface.ts'
import { LAYER } from '../gfx/layers.ts'
import { PARTS, type Part } from '../rules/claim.ts'
import { stageOf, type Stage, type Wear } from '../rules/wear.ts'
import { bandage, practise, type Patient } from './bandages.ts'
import { Head } from './head.ts'
import { NoodleLimb, type RingSpec } from './limbs.ts'
import type { Worn } from '../rules/shop.ts'
import { BONES } from './pose.ts'
import type { Outfit } from './outfits.ts'
import { Fit } from './fit.ts'
import { accessories, buttonsUp } from './wardrobe.ts'
import { HAND_DROP, type Ragdoll } from './ragdoll.ts'

/** What their clothes are made of. The dummy's are painted on. */
const clothOf = (o: Outfit): Look => (o.torso === 'dummy' ? LOOK.paint : LOOK.matte)
const A = new THREE.Vector3(), M = new THREE.Vector3(), B = new THREE.Vector3(), SIDE = new THREE.Vector3(), Q = new THREE.Quaternion(), F = new THREE.Vector3()

function chest(o: Outfit): THREE.Mesh {
  const b = new Batch(), k = o.belly
  const cloth = clothOf(o)
  b.spin([[0, -0.33], [0.17 * k, -0.32], [0.215 * k, -0.24], [0.232 * k, -0.13], [0.225, 0], [0.215, 0.1], [0.17, 0.18], [0.09, 0.225], [0, 0.23]], 0, 0, 0, o.shirt, cloth, 22, { s: [1, 1, 0.82] })
  for (const s of [-1, 1]) b.ball(0.092, s * 0.215, 0.125, 0, o.shirt, cloth)
  switch (o.torso) {
    case 'office': {
      for (const s of [-1, 1]) b.box(0.1, 0.03, 0.07, s * 0.055, 0.215, 0.085, 0xe8ecea, LOOK.matte, 0.012, { rz: -s * 0.5, rx: 0.5 })
      for (let i = 0; i < 4; i++) b.ball(0.011, 0.03, 0.08 - i * 0.09, 0.186 + (i > 1 ? 0.012 : 0), 0x8c9aa0, LOOK.gloss)
      b.box(0.085, 0.09, 0.02, 0.115, 0.06, 0.162, 0xcbd6d4, LOOK.matte, 0.008, { ry: 0.35, rx: -0.12 })
      for (let i = 0; i < 3; i++) b.cyl(0.007, 0.007, 0.07, 0.093 + i * 0.022, 0.1, 0.176 - i * 0.008, [0xc93434, 0x2b59b8, 0x2c3140][i] ?? 0, LOOK.gloss, 6)
      b.box(0.07, 0.05, 0.012, -0.12, 0.055, 0.17, 0xffd23c, LOOK.paint, 0.006, { ry: -0.35, rx: -0.12 })
      break
    }
    case 'cardigan': {
      b.box(0.055, 0.5, 0.02, 0, -0.06, 0.182, o.accent, LOOK.matte, 0.01, { rx: 0.02 })
      for (let i = 0; i < 5; i++) b.ball(0.018, 0.055, 0.11 - i * 0.085, 0.178 + (i > 1 ? 0.012 : 0), 0xe8b23c, LOOK.gloss)
      for (let i = 0; i < 13; i++) {
        const a = -1.35 + (i / 12) * 2.7
        b.ball(0.02, Math.sin(a) * 0.13, 0.165 - Math.cos(a) * 0.045, Math.cos(a) * 0.135, 0xefe9da, LOOK.gloss)
      }
      break
    }
    case 'jumpsuit': {
      for (const s of [-1, 1]) {
        b.pipe([[s * 0.17, 0.17, 0.06], [s * 0.05, -0.02, 0.195], [0, -0.14, 0.2]], 0.028, o.accent, LOOK.matte, 10)
        for (let i = 0; i < 3; i++) b.ball(0.018, s * (0.13 - i * 0.04), 0.105 - i * 0.07, 0.165 + i * 0.013, 0xe6e6e0, LOOK.gloss)
      }
      b.box(0.02, 0.2, 0.2, -0.1, 0.2, -0.02, 0xc93434, LOOK.matte, 0.01, { rz: 1.2 })
      b.box(0.02, 0.2, 0.2, 0.1, 0.2, -0.02, 0xc93434, LOOK.matte, 0.01, { rz: -1.2 })
      break
    }
    case 'dummy': {
      for (const s of [-1, 1]) for (const v of [-1, 1]) b.put(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10, 1, false, s * v > 0 ? 0 : Math.PI / 2, Math.PI / 2), s * v > 0 ? o.accent : 0xe8e4d8, LOOK.paint, 0, 0, v > 0 ? 0.187 : -0.187, { rx: Math.PI / 2, ry: s > 0 ? 0 : Math.PI })
      b.ring(0.236, 0.008, 0, -0.18, 0, o.accent, LOOK.paint, { rx: Math.PI / 2, s: [1, 0.84, 1] })
      break
    }
    default: {
      const never: never = o.torso
      throw new Error(String(never))
    }
  }
  return b.mesh()
}

function hips(o: Outfit): THREE.Mesh {
  const b = new Batch()
  b.spin([[0, -0.15], [0.11, -0.14], [0.19, -0.07], [0.215 * o.belly, 0.03], [0.21 * o.belly, 0.1], [0, 0.12]], 0, 0, 0, o.trousers, clothOf(o), 20, { s: [1, 1, 0.84] })
  // the tops of the legs, or there is daylight when they swing
  for (const s of [-1, 1]) b.ball(0.119, s * 0.1, -0.055, 0, o.trousers, clothOf(o), { s: [1, 1, 1] })
  b.ring(0.212 * o.belly, 0.022, 0, 0.075, 0, o.torso === 'office' ? 0x4a2a1a : o.accent, LOOK.paint, { rx: Math.PI / 2, s: [1, 0.85, 1.2] })
  b.box(0.07, 0.055, 0.03, 0, 0.075, 0.186 * o.belly, 0xd9b04a, LOOK.metal, 0.012)
  return b.mesh()
}

function mitt(o: Outfit, s: number): THREE.Mesh {
  const b = new Batch(), c = o.gloves ?? o.skin, look = LOOK.matte
  b.ball(0.066, 0, 0, 0, c, look, { s: [0.72, 1, 1.05] })
  for (let i = 0; i < 4; i++) b.put(new THREE.CapsuleGeometry(0.02, 0.05 + (i === 1 || i === 2 ? 0.012 : 0), 4, 8), c, look, 0, -0.078, 0.045 - i * 0.03, { rx: 0.12 - i * 0.08 })
  b.put(new THREE.CapsuleGeometry(0.022, 0.045, 4, 8), c, look, -s * 0.01, -0.02, 0.078, { rx: -0.9 })
  return b.mesh()
}

function shoe(o: Outfit): THREE.Mesh {
  const b = new Batch()
  b.ball(0.095, 0, -0.005, 0.075, o.shoes, LOOK.gloss, { s: [0.88, 0.66, 1.45] })
  b.ball(0.08, 0, 0.018, -0.02, o.shoes, LOOK.gloss, { s: [0.92, 0.95, 1.05] })
  b.box(0.165, 0.03, 0.32, 0, -0.056, 0.05, new THREE.Color(o.shoes).multiplyScalar(0.45), LOOK.rubber, 0.014)
  for (let i = 0; i < 3; i++) b.box(0.075, 0.012, 0.014, 0, 0.055 - i * 0.012, 0.055 + i * 0.032, 0xe0d6c2, LOOK.matte, 0.004)
  return b.mesh()
}

function briefcase(): THREE.Mesh {
  const b = new Batch()
  b.box(0.12, 0.33, 0.46, 0, -0.27, 0, 0x8a5227, LOOK.paint, 0.03)
  b.box(0.126, 0.02, 0.466, 0, -0.2, 0, 0x5b3216, LOOK.paint, 0.006)
  b.pipe([[0, -0.1, -0.08], [0, -0.04, -0.06], [0, -0.04, 0.06], [0, -0.1, 0.08]], 0.014, 0x3c2212, LOOK.paint, 10)
  for (const z of [-0.14, 0.14]) b.box(0.134, 0.05, 0.05, 0, -0.17, z, 0xd9b04a, LOOK.metal, 0.012)
  return b.mesh()
}

const armRings = (o: Outfit): RingSpec[] => {
  const cloth = { color: o.shirt, look: clothOf(o) }, skin = { color: o.skin, look: LOOK.matte }
  if (o.sleeve === 'long') return [[0, 0.088], [0.12, 0.085], [0.25, 0.078], [0.38, 0.073], [0.5, 0.072], [0.62, 0.068], [0.75, 0.064], [0.88, 0.066], [0.97, 0.07], [0.975, 0.04]].map(([t = 0, r = 0]) => ({ t, r, ...cloth }))
  return [...[[0, 0.088], [0.1, 0.088], [0.2, 0.09], [0.3, 0.096], [0.36, 0.1], [0.361, 0.06]].map(([t = 0, r = 0]) => ({ t, r, ...cloth })), ...[[0.362, 0.058], [0.48, 0.057], [0.6, 0.055], [0.75, 0.053], [0.9, 0.047], [1, 0.045]].map(([t = 0, r = 0]) => ({ t, r, ...skin }))]
}
const legRings = (o: Outfit): RingSpec[] => {
  const cloth = { color: o.trousers, look: clothOf(o) }, sock = { color: o.accent, look: LOOK.matte }
  return [...[[0, 0.118], [0.12, 0.116], [0.26, 0.108], [0.4, 0.098], [0.52, 0.094], [0.64, 0.092], [0.76, 0.092], [0.86, 0.097], [0.861, 0.06]].map(([t = 0, r = 0]) => ({ t, r, ...cloth })), ...[[0.862, 0.055], [1, 0.056]].map(([t = 0, r = 0]) => ({ t, r, ...sock }))]
}

/** What the ragdoll looks like. Reads the bodies, never writes to them. */
export class Doll {
  readonly root = new THREE.Group()
  opacity = 1
  readonly head: Head
  readonly outfit: Outfit
  private readonly parts: [Part, THREE.Object3D][] = []
  private readonly limbs: { limb: NoodleLimb; upper: Part; lower: Part; from: number; mid: number; to: number }[] = []
  private readonly bag: THREE.Mesh
  private readonly feet = { shinL: new THREE.Group(), shinR: new THREE.Group() }
  private readonly wounds = new Map<Part, { stage: Stage; group: THREE.Group }>()
  private readonly tie: { p: THREE.Vector3; old: THREE.Vector3; mesh: THREE.Mesh | null }[] = []

  private readonly worn: Worn
  /** What is on each part that gauze has to go round. */
  private readonly layers: Partial<Record<Part, THREE.Mesh[]>>
  private readonly glasses: THREE.Mesh[] = []
  /** What the first-aider knows about each part. Goes when the doll goes, and new clothes are a new doll. */
  private readonly patients = new Map<Part, Patient>()
  /** Done while nothing has happened yet, a little in every frame. */
  private readonly fitting = practise((p) => this.patient(p))

  constructor(o: Outfit, worn: Worn = {}) {
    this.outfit = o
    this.worn = worn
    this.head = new Head(o, worn)
    const attach = (p: Part, obj: THREE.Object3D): void => {
      this.root.add(obj)
      this.parts.push([p, obj])
    }
    const hang = (p: Part, m: THREE.Object3D, y: number): void => {
      const g = new THREE.Group()
      m.position.y = y
      g.add(m)
      attach(p, g)
    }
    attach('head', this.head.group)
    const torso = chest(o), seat = hips(o)
    this.layers = { head: [this.head.shape], chest: [torso], pelvis: [seat] }
    // hung in a group of their own, so that their own position stays at zero for measuring
    hang('chest', torso, 0)
    hang('pelvis', seat, 0)
    hang('foreL', mitt(o, 1), -HAND_DROP)
    hang('foreR', mitt(o, -1), -HAND_DROP)
    this.bag = briefcase()
    hang('foreR', this.bag, -HAND_DROP - 0.02)
    for (const part of ['shinL', 'shinR'] as const) {
      const ankle = this.feet[part]
      ankle.add(shoe(o))
      hang(part, ankle, -0.2)
    }
    for (const { part, slot, mesh } of accessories(worn, o)) {
      if (slot === 'feet' && (part === 'shinL' || part === 'shinR')) {
        mesh.position.y += 0.2
        this.feet[part].add(mesh)
        continue
      }
      const g = new THREE.Group()
      g.add(mesh)
      if (slot === 'hat' || slot === 'body') this.layers[part]?.push(mesh)
      if (slot === 'eyes') this.glasses.push(mesh)
      attach(part, g)
    }
    for (const part of PARTS) {
      const g = new THREE.Group()
      attach(part, g)
      this.wounds.set(part, { stage: 0, group: g })
    }
    for (const s of ['L', 'R'] as const) {
      const arm = new NoodleLimb(armRings(o)), leg = new NoodleLimb(legRings(o))
      this.root.add(arm.mesh, leg.mesh)
      this.limbs.push({ limb: arm, upper: `arm${s}`, lower: `fore${s}`, from: 0.12, mid: 0.16, to: -0.13 }, { limb: leg, upper: `thigh${s}`, lower: `shin${s}`, from: 0.16, mid: 0.21, to: -0.16 })
    }
    if (o.torso === 'office' && !buttonsUp(worn.body)) {
      const widths = [0.05, 0.075, 0.09, 0.1]
      this.tie = Array.from({ length: 5 }, (_, i) => {
        const w = widths[i]
        const mesh = w === undefined ? null : new Batch().box(w, 0.115, 0.02, 0, 0, 0, i % 2 ? 0xb92d28 : o.accent, LOOK.matte, 0.008).mesh()
        if (mesh) this.root.add(mesh)
        return { p: new THREE.Vector3(), old: new THREE.Vector3(), mesh }
      })
    }
  }

  /** On a threshold, fade the whole silhouette together, including any bandages. */
  reveal(amount: number): void {
    const next = amount > 0 && amount < 1 ? LAYER.portrait : LAYER.shown
    if (!this.root.layers.isEnabled(next)) this.root.traverse(o => o.layers.set(next))
    this.opacity = amount
    this.root.visible = amount > 0
  }

  /** First aid. A part only ever gets worse here; `treat` puts on what was there this morning. */
  patch(p: Part, stage: Stage = 1): boolean {
    const w = this.wounds.get(p)
    if (!w || stage <= w.stage) return false
    this.bind(p, stage)
    return true
  }
  treat(wear: Wear): void {
    for (const p of PARTS) this.bind(p, stageOf(wear[p]))
  }
  private bind(p: Part, stage: Stage): void {
    const w = this.wounds.get(p)
    if (!w || w.stage === stage) return
    w.stage = stage
    for (const old of [...w.group.children]) {
      old.removeFromParent()
      if (old instanceof THREE.Mesh) old.geometry.dispose()
    }
    if (stage === 0) return
    const m = bandage(p, stage, this.patient(p))
    if (m) {
      m.layers.mask = this.root.layers.mask
      w.group.add(m)
    }
  }
  private patient(p: Part): Patient {
    const on = this.layers[p]
    let who = this.patients.get(p)
    if (!who) this.patients.set(p, who = { fit: on ? new Fit(on) : null, eyes: p === 'head' && this.glasses.length ? new Fit(this.glasses) : null, worn: this.worn, helmet: this.outfit.head === 'helmet' && !this.worn.hair, shortSleeves: this.outfit.sleeve === 'short' })
    return who
  }

  set carrying(v: boolean) {
    this.bag.visible = v
  }
  get carrying(): boolean {
    return this.bag.visible
  }

  update(r: Ragdoll, dt: number, lookX = 0, lookY = 0, ankles?: readonly [number, number]): void {
    this.fitting.next()
    this.feet.shinL.rotation.x = ankles?.[0] ?? 0
    this.feet.shinR.rotation.x = ankles?.[1] ?? 0
    for (const [part, obj] of this.parts) {
      const b = r.limbs[part].body
      obj.position.copy(b.translation() as THREE.Vector3)
      obj.quaternion.copy(b.rotation() as THREE.Quaternion)
    }
    for (const l of this.limbs) {
      const up = r.limbs[l.upper].body, lo = r.limbs[l.lower].body
      Q.copy(up.rotation() as THREE.Quaternion)
      A.set(0, l.from, 0).applyQuaternion(Q).add(up.translation() as THREE.Vector3)
      Q.copy(lo.rotation() as THREE.Quaternion)
      M.set(0, l.mid, 0).applyQuaternion(Q).add(lo.translation() as THREE.Vector3)
      B.set(0, l.to, 0).applyQuaternion(Q).add(lo.translation() as THREE.Vector3)
      SIDE.set(1, 0, 0).applyQuaternion(Q)
      l.limb.update(A, M, B, SIDE)
    }
    this.swingTie(r, dt)
    this.head.update(dt, lookX, lookY)
  }

  /** A few points on a string, kept outside the shirt. */
  private swingTie(r: Ragdoll, dt: number): void {
    const first = this.tie[0]
    if (!first || dt <= 0) return
    const c = r.limbs.chest.body
    Q.copy(c.rotation() as THREE.Quaternion)
    const centre = M.copy(c.translation() as THREE.Vector3)
    F.set(0, 0, 1).applyQuaternion(Q)
    SIDE.set(1, 0, 0).applyQuaternion(Q)
    first.p.set(0, 0.185, 0.165).applyQuaternion(Q).add(centre)
    if (first.p.distanceTo(this.tie[1]?.p ?? first.p) > 1.5) this.tie.forEach((n, i) => { n.p.copy(first.p).y -= i * 0.11; n.old.copy(n.p) })
    this.tie.forEach((n, i) => {
      if (i === 0) return
      A.subVectors(n.p, n.old).multiplyScalar(0.94)
      n.old.copy(n.p)
      n.p.add(A)
      n.p.y -= 9 * dt * dt * 1.6
      const prev = this.tie[i - 1]
      if (!prev) return
      B.subVectors(n.p, centre)
      const depth = B.dot(F), want = 0.2 + (i > 1 ? 0.012 : 0) + ((this.wounds.get('chest')?.stage ?? 0) > 1 ? 0.03 : 0) + (this.worn.body ? 0.02 : 0)
      if (depth < want && Math.abs(B.dot(SIDE)) < 0.25) n.p.addScaledVector(F, want - depth)
      A.subVectors(n.p, prev.p).setLength(0.112)
      n.p.copy(prev.p).add(A)
      const mesh = prev.mesh
      if (mesh) {
        mesh.position.addVectors(prev.p, n.p).multiplyScalar(0.5)
        A.normalize().negate()
        const x = B.copy(SIDE).addScaledVector(A, -SIDE.dot(A)).normalize()
        const z = new THREE.Vector3().crossVectors(x, A)
        mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, A, z))
      }
    })
  }

  /** Sitting for a photograph: everything on the head and chest where it belongs, and nothing below that. */
  bust(): THREE.Object3D {
    for (const [part, obj] of this.parts) {
      const at = BONES.find((b) => b.part === part)?.at
      obj.visible = part === 'head' || part === 'chest'
      if (at) obj.position.set(...at)
    }
    for (const l of this.limbs) l.limb.mesh.visible = false
    this.tie.forEach((t, i) => { t.mesh?.position.set(0, (BONES.find((b) => b.part === 'chest')?.at[1] ?? 0) + 0.12 - i * 0.11, 0.21) })
    this.head.update(0.5, 0, 0)
    return this.root
  }

  dispose(): void {
    this.root.removeFromParent()
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
  }
}
