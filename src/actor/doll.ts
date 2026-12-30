import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { LAYER } from '../gfx/layers.ts'
import { PARTS, type Part } from '../rules/claim.ts'
import { stageOf, type Stage, type Wear } from '../rules/wear.ts'
import { bandage, practise, type Patient } from './bandages.ts'
import { Damp } from './damp.ts'
import { Head } from './head.ts'
import { Tie } from './tie.ts'
import { briefcase, grip, shoe } from './leather.ts'
import { Hand } from './hand.ts'
import { NoodleLimb } from './limbs.ts'
import { armRings, clothOf, legRings, pockets, shirt } from './clothing.ts'
import type { Worn } from '../rules/shop.ts'
import { BONES } from './pose.ts'
import type { Outfit } from './outfits.ts'
import { Fit } from './fit.ts'
import { Soles } from './soles.ts'
import type { MoveShoe } from './footwear.ts'
import { accessories, buttonsUp } from './wardrobe.ts'
import { HAND_DROP, type Ragdoll } from './ragdoll.ts'
import { carry } from './carry.ts'
import type { CaseSlot } from './boarding.ts'
import { steering, TILT } from './steering.ts'
import { levelFoot } from './stance.ts'

const A = new THREE.Vector3(), M = new THREE.Vector3(), B = new THREE.Vector3(), SIDE = new THREE.Vector3(), Q = new THREE.Quaternion()
const sleeve = new THREE.Vector3()
const tilt = new THREE.Euler(), rim = new THREE.Quaternion()
// Roll both palms round the rim. The knuckles face the driver and
// the thumbs lie just inside the wheel, above the spokes.
const gripRoll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), .94)
const palms = {
  L: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, Math.PI / 2, 'ZXY')).multiply(gripRoll),
  R: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, -Math.PI / 2, 'ZXY')).multiply(gripRoll),
}
const flat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0)))
// The heel bears on the badge. Turn the fingertips clear of the hand
// still on the rim and roll the opposed thumb away from the chrome.
const button = new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT, .18, .155, 'XZY')).multiply(flat)
const press = new THREE.Quaternion()

function chest(o: Outfit): THREE.Mesh {
  const b = new Batch()
  shirt(b, o)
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
      b.pipe([[0, .17, .129], [0, .095, .169], [0, 0, .178], [0, -.132, .193], [0, -.2, .188], [0, -.24, .164]],
        .023, o.accent, LOOK.matte, 15)
      for (const [y, z] of [[.112, .166], [.035, .177], [-.042, .184], [-.119, .194], [-.196, .188]] as const) {
        b.ball(.018, .049, y, z, 0xe8b23c, LOOK.gloss)
      }
      for (let i = 0; i < 13; i++) {
        const a = -1.35 + (i / 12) * 2.7
        b.ball(0.02, Math.sin(a) * .145, .213 - Math.cos(a) * .066, .067 + Math.cos(a) * .114, 0xefe9da, LOOK.gloss)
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
  pockets(b, o)
  b.box(0.07, 0.055, 0.03, 0, 0.075, 0.186 * o.belly, 0xd9b04a, LOOK.metal, 0.012)
  return b.mesh()
}

/** What the ragdoll looks like. Reads the bodies, never writes to them. */
export class Doll {
  readonly root = new THREE.Group()
  readonly damp = new Damp()
  opacity = 1
  readonly head: Head
  readonly outfit: Outfit
  private readonly parts: [Part, THREE.Object3D][] = []
  private readonly limbs: { limb: NoodleLimb; upper: Part; lower: Part; from: number; mid: number; to: number }[] = []
  private readonly bag: THREE.Mesh
  private readonly loop: THREE.Mesh
  private readonly hands: { L: Hand; R: Hand }
  private readonly grasp: THREE.Mesh
  readonly soles?: Soles
  private readonly moves: Partial<Record<'shinL' | 'shinR', MoveShoe>> = {}
  private readonly feet = { shinL: new THREE.Group(), shinR: new THREE.Group() }
  private readonly wounds = new Map<Part, { stage: Stage; group: THREE.Group }>()
  private readonly tie?: Tie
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
    if (worn.feet) this.soles = new Soles(worn.feet)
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
    this.damp.enamel = o.torso === 'dummy'
    this.damp.add(torso, 'shirt')
    this.damp.add(seat, 'waist')
    hang('chest', torso, 0)
    hang('pelvis', seat, 0)
    this.hands = { L: new Hand(o, 1), R: new Hand(o, -1) }
    for (const s of ['L', 'R'] as const) hang(`fore${s}`, this.hands[s], -HAND_DROP)
    this.grasp = grip(o)
    hang('foreR', this.grasp, -HAND_DROP)
    const bag = briefcase()
    this.bag = bag.body
    this.loop = bag.handle
    hang('foreR', this.bag, -HAND_DROP - 0.02)
    for (const part of ['shinL', 'shinR'] as const) {
      const ankle = this.feet[part]
      if (worn.feet !== 'slippers' && worn.feet !== 'flippers') {
        const boot = shoe(o)
        ankle.add(boot)
        this.damp.add(boot, 'shoe')
      }
      hang(part, ankle, -0.2)
    }
    for (const { part, slot, mesh, move, brolly } of accessories(worn, o)) {
      if (slot === 'feet' && (part === 'shinL' || part === 'shinR')) {
        mesh.position.y += 0.2
        this.feet[part].add(mesh)
        if (worn.feet === 'slippers' || worn.feet === 'flippers') {
          mesh.traverse(m => { if (m instanceof THREE.Mesh) this.damp.add(m, 'shoe') })
        }
        if (move) this.moves[part] = move
        continue
      }
      const g = new THREE.Group()
      g.add(mesh)
      if (slot === 'hat' || slot === 'body') this.layers[part]?.push(mesh)
      if (slot === 'eyes') this.glasses.push(mesh)
      if (brolly) this.damp.brolly = brolly
      switch (worn[slot]) {
        case 'mat': case 'hivis': case 'cape': this.damp.add(mesh, 'coat'); break
        case 'knit': case 'teacosy': this.damp.add(mesh, 'wool'); break
        case 'cardboard': case 'wings': this.damp.add(mesh, 'cardboard'); break
      }
      attach(part, g)
    }
    for (const part of PARTS) {
      const g = new THREE.Group()
      attach(part, g)
      this.wounds.set(part, { stage: 0, group: g })
    }
    for (const s of ['L', 'R'] as const) {
      const sleeve = armRings(o), arm = new NoodleLimb(sleeve), leg = new NoodleLimb(legRings(o))
      const bare = o.sleeve === 'short' ? sleeve.findIndex(r => r.color === o.skin) : -1
      this.damp.add(arm.mesh, 'sleeve', bare < 0 ? 1 : bare / sleeve.length)
      this.damp.add(leg.mesh, 'trousers')
      this.root.add(arm.mesh, leg.mesh)
      this.limbs.push({ limb: arm, upper: `arm${s}`, lower: `fore${s}`, from: 0.12, mid: 0.16, to: -0.13 }, { limb: leg, upper: `thigh${s}`, lower: `shin${s}`, from: 0.16, mid: 0.21, to: -0.16 })
    }
    if (o.torso === 'office' && !buttonsUp(worn.body)) {
      this.tie = new Tie(o.accent)
      this.root.add(this.tie.mesh)
    }
  }

  private seatedView = false
  /** Fade the silhouette on a threshold. At the wheel keep both arms. */
  reveal(amount: number, seatedView = false): void {
    this.seatedView = seatedView
    if (seatedView) amount = 0
    const next = amount === 0 ? LAYER.away : amount < 1 ? LAYER.portrait : LAYER.shown
    if (!this.root.layers.isEnabled(next)) this.root.traverse(o => o.layers.set(next))
    this.opacity = amount
    this.root.visible = amount > 0 || seatedView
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
  get carryingLeft(): boolean {
    return this.carrying && !this.slot && this.caseLeft
  }

  /** Put the case away in the car without replacing a case already lost. */
  private caseLeft = false
  private caseTurn?: number
  private slot?: CaseSlot
  private wheel?: number
  private horn = 0
  private flinch = 0
  steer(wheel?: number, horn = 0, flinch = 0): void {
    this.wheel = wheel
    this.horn = horn
    this.flinch = flinch
  }

  stow(slot: CaseSlot | undefined, left = false, turn?: number): void {
    this.caseLeft = left
    this.caseTurn = turn
    this.slot = slot
  }

  update(r: Ragdoll, dt: number, lookX = 0, lookY = 0, ankles?: readonly [number, number] | readonly [THREE.Quaternion, THREE.Quaternion], floor = -Infinity, eye?: THREE.Camera): void {
    this.fitting.next()
    for (const [part, obj] of this.parts) {
      const b = r.limbs[part].body
      obj.position.copy(b.translation() as THREE.Vector3)
      obj.quaternion.copy(b.rotation() as THREE.Quaternion)
    }
    for (const part of ['shinL', 'shinR'] as const) {
      const shoe = this.feet[part], leg = shoe.parent!
      const near = THREE.MathUtils.clamp((floor + 0.49 - leg.position.y) * 4, 0, 1)
      const index = part === 'shinL' ? 0 : 1, foot = ankles?.[index]
      if (typeof foot === 'object') shoe.quaternion.copy(foot)
      else shoe.rotation.set(foot ?? (near ? levelFoot(leg.quaternion) * near : 0), 0, 0)
      if (typeof foot === 'number') this.soles?.level(shoe.quaternion, leg.quaternion)
      this.moves[part]?.(dt, ankles || this.wheel !== undefined ? this.soles?.pair[index] : undefined)
    }
    const hand = r.reach
    const gripFor = (side: 'L' | 'R') => hand?.side === side ? hand : hand?.brace && hand.other?.side === side ? hand.other : undefined
    const carried = this.carrying && !this.slot
    const left = this.caseLeft
    if (left) for (const wrist of [this.bag.parent!, this.grasp.parent!]) {
      wrist.position.copy(this.hands.L.parent!.position)
      wrist.quaternion.copy(this.hands.L.parent!.quaternion)
    }
    this.grasp.scale.x = left ? -1 : 1
    this.grasp.visible = carried
    this.hands.R.visible = left || !carried
    this.hands.L.visible = !left || !carried
    if (this.wheel !== undefined) {
      // Follow the actual spokes even while the suspension is leaning.
      const column = Q.copy(r.limbs.pelvis.body.rotation() as THREE.Quaternion)
        .multiply(rim.setFromEuler(tilt.set(TILT, 0, steering(this.wheel))))
      rim.copy(column).multiply(palms.L)
      if (this.flinch) {
        press.copy(r.limbs.pelvis.body.rotation() as THREE.Quaternion).multiply(flat)
        rim.slerp(press, this.flinch * .84)
      }
      this.hands.L.pose(rim, 1, 1 - .94 * THREE.MathUtils.smoothstep(this.flinch, 0, .68))
      rim.copy(column).multiply(palms.R)
      if (this.horn) {
        press.copy(r.limbs.pelvis.body.rotation() as THREE.Quaternion).multiply(button)
        rim.slerp(press, this.horn)
      }
      this.hands.R.pose(rim, 1, 1 - .8 * THREE.MathUtils.smoothstep(this.horn, 0, .58))
    } else {
      for (const s of ['L', 'R'] as const) {
        const grip = gripFor(s)
        if (grip?.lever) this.hands[s].lever(grip)
        else this.hands[s].pose(grip?.frame, grip?.alignment ?? 0, grip?.curl ?? 0)
      }
    }
    // The spring handle slides into the two brass guides when released.
    this.loop.position.y = -.075 * (this.slot?.down ?? 0)
    if (this.slot) {
      const mount = this.bag.parent!, hips = r.limbs.pelvis.body
      mount.quaternion.copy(hips.rotation() as THREE.Quaternion)
      mount.position.copy(this.slot.offset).applyQuaternion(mount.quaternion).add(hips.translation() as THREE.Vector3)
      if (this.slot.turn) mount.rotateY(this.slot.turn)
      this.bag.position.set(0, 0, 0)
      this.bag.quaternion.identity()
    } else if (carried) {
      carry(this.bag, this.bag.parent!, HAND_DROP + .02, floor, dt,
        ankles ? Q.copy(r.limbs.pelvis.body.rotation() as THREE.Quaternion) : undefined, this.caseTurn)
      this.grasp.quaternion.copy(this.bag.quaternion)
    }
    // At eye level keep the working sleeve and hand in the world. The
    // head, body and other arm remain out of the camera's layers.
    if (this.opacity < 1) {
      const base = this.opacity > 0 ? LAYER.portrait : LAYER.away
      for (const s of ['L', 'R'] as const) {
        this.hands[s].layers.set(this.seatedView || gripFor(s) ? LAYER.shown : base)
      }
      if (hand) this.root.visible = true
    }
    for (const l of this.limbs) {
      const up = r.limbs[l.upper].body, lo = r.limbs[l.lower].body
      Q.copy(up.rotation() as THREE.Quaternion)
      A.set(0, l.from, 0).applyQuaternion(Q).add(up.translation() as THREE.Vector3)
      Q.copy(lo.rotation() as THREE.Quaternion)
      M.set(0, l.mid, 0).applyQuaternion(Q).add(lo.translation() as THREE.Vector3)
      B.set(0, l.to, 0).applyQuaternion(Q).add(lo.translation() as THREE.Vector3)
      if (l.upper === 'armL' || l.upper === 'armR') {
        const palm = this.hands[l.upper === 'armL' ? 'L' : 'R']
        if (palm.visible) {
          palm.wrist(B)
          M.addScaledVector(palm.arc, .45)
        }
      }
      SIDE.set(1, 0, 0).applyQuaternion(Q)
      if (this.opacity < 1 && l.upper.startsWith('arm')) {
        const showing = gripFor(l.upper === 'armL' ? 'L' : 'R')
        l.limb.mesh.layers.set(this.seatedView || showing ? LAYER.shown : this.opacity ? LAYER.portrait : LAYER.away)
        if (eye && showing) {
          // A first-person sleeve needs to enter from below the lens.
          // The actual shoulder joint can be on the near clipping plane
          // while looking down. Keep the wrist at the exact world grip.
          const k = 1 - Math.min(THREE.MathUtils.smoothstep(eye.position.distanceTo(A), .45, 1.05),
            THREE.MathUtils.smoothstep(this.opacity, .24, .85))
          sleeve.set(showing.side === 'L' ? -.27 : .27, -.37, .06).applyQuaternion(eye.quaternion).add(eye.position).sub(A)
          A.addScaledVector(sleeve, k)
          M.addScaledVector(sleeve, .42 * k)
        }
      }
      l.limb.update(A, M, B, SIDE)
    }
    if (this.tie) {
      const chest = r.limbs.chest.body
      this.tie.update(M.copy(chest.translation() as THREE.Vector3), Q.copy(chest.rotation() as THREE.Quaternion), dt, this.thickness)
    }
    if (hand && !hand.handoff) {
      const { position, quaternion } = this.head.group
      // The eyes lead the hand down to the lever and follow the pull.
      A.copy(hand.at).sub(this.root.position).divideScalar(this.root.scale.x).sub(position).applyQuaternion(Q.copy(quaternion).invert())
      const weight = hand.weight * THREE.MathUtils.smoothstep(A.z, -.3, .06)
      lookX = THREE.MathUtils.lerp(lookX, THREE.MathUtils.clamp(Math.atan2(A.x, A.z), -.45, .45), weight)
      lookY = THREE.MathUtils.lerp(lookY, THREE.MathUtils.clamp(Math.atan2(A.y, Math.hypot(A.x, A.z)), -.58, .3), weight)
    }
    this.damp.brolly?.move(dt)
    this.head.update(dt, lookX, lookY)
  }

  private get thickness(): number {
    return ((this.wounds.get('chest')?.stage ?? 0) > 1 ? .03 : 0) + (this.worn.body ? .02 : 0)
  }

  /** Sitting for a photograph: everything on the head and chest where it belongs, and nothing below that. */
  bust(): THREE.Object3D {
    const brolly = this.damp.brolly
    if (brolly) {
      brolly.stow = true
      brolly.move(1)
    }
    for (const [part, obj] of this.parts) {
      const at = BONES.find((b) => b.part === part)?.at
      obj.visible = part === 'head' || part === 'chest'
      if (at) obj.position.set(...at)
    }
    for (const l of this.limbs) {
      const s = l.upper === 'armL' ? 1 : l.upper === 'armR' ? -1 : 0
      l.limb.mesh.visible = s !== 0
      if (s) l.limb.update(A.set(s * .247, 1.36, 0), M.set(s * .318, 1.1, -.05),
        B.set(s * .314, .819, .08), SIDE.set(1, 0, 0))
    }
    this.tie?.update(M.set(0, BONES.find(b => b.part === 'chest')!.at[1], 0), Q.identity(), 0, this.thickness)
    this.head.update(0.5, 0, 0)
    return this.root
  }

  dispose(): void {
    this.root.removeFromParent()
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
  }
}
