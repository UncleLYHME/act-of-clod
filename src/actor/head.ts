import * as THREE from 'three'
import { damp } from '../core/math.ts'
import { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Worn } from '../rules/shop.ts'
import type { Outfit } from './outfits.ts'
import { combOver, hair } from './hair.ts'
import { cut } from './clothing.ts'
import { covers } from './wardrobe.ts'

const EYE = { x: 0.088, y: 0.045, z: 0.185, r: 0.078 }

export type Mood = 'calm' | 'scream' | 'hurt' | 'bite' | 'smug' | 'out'

function skull(o: Outfit, worn: Worn): THREE.Mesh {
  const b = new Batch()
  const dummy = o.head === 'dummy'
  // The jaw and temples share one skin, with no seam across the cheeks.
  b.put(cut([
    [-.249, 0, .035, .035], [-.234, .091, -.044, .114], [-.209, .14, -.083, .164],
    [-.161, .181, -.146, .206], [-.105, .198, -.193, .22], [-.042, .219, -.22, .222],
    [.03, .226, -.23, .23], [.096, .218, -.222, .222], [.161, .192, -.195, .195],
    [.217, .148, -.152, .152], [.258, .087, -.09, .09], [.277, 0, 0, 0],
  ]), o.skin, dummy ? LOOK.paint : LOOK.matte)
  b.cyl(0.075, 0.09, 0.14, 0, -0.26, -0.01, o.skin, LOOK.matte)
  if (!dummy) {
    b.ball(0.062, 0, -0.035, 0.245, new THREE.Color(o.skin).lerp(new THREE.Color(0xd8553f), 0.35), LOOK.matte, { s: [1, 0.9, 1] })
    for (const s of [-1, 1]) {
      b.ball(0.06, s * 0.23, -0.02, -0.01, o.skin, LOOK.matte, { s: [0.45, 1, 0.8] })
      b.ball(0.05, s * 0.15, -0.08, 0.172, new THREE.Color(o.skin).lerp(new THREE.Color(0xe05a4a), 0.4), LOOK.matte, { s: [1, 0.7, 0.4] })
    }
  }
  const style = covers(worn.hat) ? 'bald' : worn.hair
  // hair comes and goes; the face underneath stays theirs
  if (o.head === 'combover') for (const s of [-1, 1]) b.ball(0.05, s * 0.043, -0.098, 0.217, o.hair, LOOK.matte, { s: [1.15, 0.5, 0.55], rz: -s * 0.35 })
  if (o.head === 'bun') {
      if (!worn.eyes) for (const s of [-1, 1]) {
        b.ring(0.088, 0.011, s * 0.09, 0.035, 0.258, 0xb3324f, LOOK.gloss, { ry: s * 0.12 })
        b.pipe([[s * 0.17, 0.045, 0.24], [s * 0.235, 0.03, 0.028], [s * 0.236, 0.025, -0.025]], 0.009, 0xb3324f, LOOK.gloss, 6)
      }
      if (!worn.eyes) b.pipe([[-0.02, 0.04, 0.272], [0.02, 0.04, 0.272]], 0.011, 0xb3324f, LOOK.gloss, 2)
  }
  if (dummy) {
      for (const s of [-1, 1]) {
        b.cyl(0.075, 0.075, 0.02, s * 0.228, 0, 0, o.accent, LOOK.paint, 18, { rz: Math.PI / 2 })
        for (const q of [0, Math.PI]) b.put(new THREE.CylinderGeometry(0.066, 0.066, 0.026, 8, 1, false, q, Math.PI / 2), 0xe8e4d8, LOOK.paint, s * 0.228, 0, 0, { rz: Math.PI / 2 })
      }
      b.box(0.02, 0.06, 0.02, 0, -0.03, 0.235, o.accent, LOOK.paint, 0.008)
  }
  if (style) {
    hair(b, style, o.hair)
    return b.mesh()
  }
  switch (o.head) {
    case 'combover': combOver(b, o.hair); break
    case 'bun': {
      b.ball(0.245, 0, 0.075, -0.045, o.hair, LOOK.matte, { s: [1.02, 1, 1] })
      b.ball(0.115, 0, 0.33, -0.06, o.hair, LOOK.matte)
      b.ring(0.075, 0.02, 0, 0.268, -0.055, o.accent, LOOK.gloss, { rx: Math.PI / 2 })
      for (let i = 0; i < 5; i++) b.ball(0.06, -0.16 + i * 0.08, 0.2 - Math.abs(i - 2) * 0.028, 0.155, o.hair, LOOK.matte)
      b.pipe([[-0.2, 0.42, -0.1], [0.2, 0.26, -0.02]], 0.01, 0xc9803a, LOOK.wood, 3)
      break
    }
    case 'helmet': {
      b.spin([[0.272, -0.06], [0.285, 0.02], [0.27, 0.13], [0.2, 0.245], [0.1, 0.298], [0, 0.31]], 0, 0.01, -0.03, o.shirt, LOOK.gloss, 24)
      b.ring(0.276, 0.02, 0, -0.045, -0.03, o.accent, LOOK.paint, { rx: Math.PI / 2 }, 28)
      for (let i = -3; i <= 3; i++) b.ball(0.036, i * 0.012, 0.318 - Math.abs(i) * Math.abs(i) * 0.012, -0.03 + i * 0.075, o.shoes, LOOK.gloss, { s: [1.6, 0.4, 1.3] })
      for (const s of [-1, 1]) {
        b.box(0.03, 0.17, 0.09, s * 0.225, -0.09, 0.06, o.hair, LOOK.matte, 0.02, { rz: s * 0.1 })
        b.pipe([[s * 0.25, -0.04, 0], [s * 0.17, -0.2, 0.08], [0, -0.245, 0.13]], 0.012, 0x3a2c2a, LOOK.matte, 8)
      }
      break
    }
    case 'dummy': {
      b.ring(0.236, 0.007, 0, 0.03, 0, o.accent, LOOK.paint, {}, 28)
      b.cyl(0.03, 0.04, 0.05, 0, 0.285, 0, 0x8c8f9c, LOOK.metal, 8)
      break
    }
    default: {
      const never: never = o.head
      throw new Error(String(never))
    }
  }
  return b.mesh()
}

/** Face with moving eyes, lids, brows and mouth. */
export class Head {
  readonly group = new THREE.Group()
  /** Skull and hair, for measuring. */
  readonly shape: THREE.Mesh
  mood: Mood = 'calm'
  squint = false
  private readonly pupils: THREE.Group[] = []
  private readonly lids: { eye: THREE.Group; upper: THREE.Mesh; lower: THREE.Mesh }[] = []
  private readonly brows: THREE.Mesh[] = []
  private readonly mouth: THREE.Group
  private lidAngle = 0.4
  private open = 0
  private wide = 1
  private browLift = 0
  private blink = 2
  private gaze = new THREE.Vector2()

  constructor(o: Outfit, worn: Worn = {}) {
    this.shape = skull(o, worn)
    this.group.add(this.shape)
    for (const s of [-1, 1]) {
      const eye = new THREE.Group()
      eye.position.set(s * EYE.x, EYE.y, EYE.z)
      eye.add(new Batch().ball(EYE.r, 0, 0, 0, 0xe9e6dc, LOOK.gloss).mesh())
      const pupil = new THREE.Group()
      pupil.add(new Batch().ball(0.033, 0, 0, EYE.r * 0.83, 0x1d1b2b, LOOK.gloss, { s: [1, 1, 0.55] }).ball(.0097, .011, .0115, .0801, 0xf2f2ee, LOOK.glow, { s: [1, 1, .264] }).mesh(false))
      const r = EYE.r * 1.116
      const shell = new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2)
      const line = Array.from({ length: 9 }, (_, j) => {
        const a = (j - 4) * .28
        return [r * Math.sin(a), 0, r * Math.cos(a)] as const
      })
      const upper = new Batch().put(shell, new THREE.Color(o.skin).multiplyScalar(.91), LOOK.matte)
        .pipe(line, .0046, 0x542b26, LOOK.matte, 12).mesh()
      const lower = new Batch().put(shell, o.skin, LOOK.matte, 0, 0, 0, { s: [.977, .977, .977] }).mesh()
      eye.add(pupil, upper, lower)
      this.pupils.push(pupil)
      this.lids.push({ eye, upper, lower })
      const brow = new Batch().box(0.105, 0.03, 0.035, 0, 0, 0, o.head === 'bun' ? 0x9d9aa5 : o.hair, LOOK.matte, 0.014).mesh()
      brow.position.set(s * 0.09, 0.15, 0.225)
      // inside the saucepan, where nobody can see them
      brow.visible = !(covers(worn.hat) && worn.hat !== 'cone')
      this.brows.push(brow)
      this.group.add(eye, brow)
    }
    this.mouth = new THREE.Group()
    this.mouth.position.set(0, -0.15, 0.188)
    this.mouth.add(
      new Batch()
        .ball(0.07, 0, 0, 0, 0x4a1420, LOOK.matte, { s: [1, 1, 0.5] })
        .ball(0.045, 0, -0.03, 0.017, 0xd6606a, LOOK.matte, { s: [1, 0.55, 0.5] })
        .box(0.085, 0.022, 0.02, 0, 0.046, 0.022, 0xe9e6dc, LOOK.gloss, 0.008)
        .mesh(false),
    )
    this.group.add(this.mouth)
  }

  update(dt: number, lookX: number, lookY: number): void {
    const m = this.mood
    this.blink -= dt
    if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3
    const wince = this.squint && m !== 'out'
    const shut = wince ? 1.98 : this.blink < 0 && m === 'calm' ? 1.5 : 0
    const lid = m === 'scream' ? -0.75 : m === 'hurt' ? 1.35 : m === 'out' ? 0.5 : m === 'smug' ? 0.3 : -0.25
    this.lidAngle = damp(this.lidAngle, Math.max(lid, shut), 22, dt)
    this.open = damp(this.open, wince && m === 'calm' ? .46 : m === 'bite' ? 1.24 : m === 'scream' ? 1.32 : m === 'hurt' ? 0.5 : m === 'out' ? 0.42 : 0.16, 16, dt)
    this.wide = damp(this.wide, m === 'bite' ? 1.14 : m === 'hurt' ? 1.35 : m === 'scream' ? 0.9 : m === 'smug' ? 1.25 : 0.8, 16, dt)
    this.browLift = damp(this.browLift, wince ? -.029 : m === 'bite' ? .039 : m === 'scream' ? 0.064 : m === 'hurt' ? -0.03 : 0, 14, dt)
    this.gaze.x = damp(this.gaze.x, lookX, 10, dt)
    this.gaze.y = damp(this.gaze.y, lookY, 10, dt)
    // The lids meet just below centre. The catchlight is shallow
    // enough to sit between the pupil and the moving lid.
    const shutBy = THREE.MathUtils.smoothstep(this.lidAngle, 0, .987)
    this.pupils.forEach((p, i) => {
      const cross = m === 'out' ? (i ? -0.45 : 0.45) : 0
      p.rotation.set(-this.gaze.y, this.gaze.x + cross, 0)
    })
    for (const { eye, upper, lower } of this.lids) {
      upper.rotation.x = Math.min(.204, this.lidAngle - .45)
      lower.rotation.x = Math.PI + 1.36 - 1.18 * shutBy
      eye.scale.y = 1 - .193 * shutBy
    }
    this.brows.forEach((b, i) => {
      b.position.y = 0.148 + this.browLift + (m === 'smug' && i ? 0.046 : 0)
      b.rotation.z = (i ? 1 : -1) * (wince || m === 'hurt' ? 0.4 : m === 'scream' ? -0.35 : m === 'smug' && i ? -0.25 : 0.05)
    })
    this.mouth.scale.set(this.wide, this.open * (m === 'scream' ? 1 + Math.sin(performance.now() * 0.03) * 0.06 : 1), 1)
  }
}
