import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Residents } from '../life/residents.ts'
import type { Shape } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { letter } from './plates.ts'

const RED = 0xcf2521, DARK = 0x6c1d24, CREAM = 0xfff1ca, EDGE = 0x282b3e, BRASS = 0xe1a354
const FACE = { rx: Math.PI / 2 }
const CAP = .165, TRAVEL = .046, CENTRE = 1.213, LENS = .665
// Leave more than the mixer's 0.9 s alarm gap between rings and before
// the box re-arms. A second press still moves the button and clicks.
const PERIOD = 1.02

function label(b: Batch, word: string, y: number, z: number, size: number, color: number): void {
  Array.from(word).forEach((ch, i) => b.put(letter(ch), color, LOOK.glow, (i - (word.length - 1) / 2) * size * .872, y, z, { s: size / 12 }))
}

/** Wall box, shield and bell. The cap and live lens have their own
 * instances so the wall itself stays in the masonry batch. */
export function callPoint(b: Batch): void {
  b.box(.064, .896, .038, 0, 1.642, .023, EDGE, LOOK.gloss, 0)
  b.box(.038, .923, .044, 0, 1.642, .027, BRASS, LOOK.metal, 0)
  b.box(.509, .476, .053, 0, CENTRE + .051, .022, EDGE, LOOK.rubber, .019)
  b.box(.482, .445, .063, 0, CENTRE + .051, .061, RED, LOOK.gloss, .022)
  b.box(.322, .082, .021, 0, CENTRE + .207, .091, DARK, LOOK.gloss, .006)
  label(b, 'FIRE', CENTRE + .21, .104, .063, CREAM)
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    b.cyl(.012, .014, .013, .19 * s, CENTRE + .051 + k * .177, .093, BRASS, LOOK.metal, 8, FACE)
  }
  b.cyl(.159, .163, .034, 0, CENTRE, .098, EDGE, LOOK.gloss, 24, FACE)
  b.ring(.147, .008, 0, CENTRE, .113, BRASS, LOOK.metal, {}, 24)
  b.cyl(.219, .227, .062, 0, CENTRE + LENS, .043, EDGE, LOOK.gloss, 24, FACE)
  b.spin([[.201, .071], [.197, .098], [.183, .127], [.149, .153], [.057, .173], [0, .174]],
    0, CENTRE + LENS, 0, RED, LOOK.gloss, 26, FACE)
  b.ring(.074, .008, 0, CENTRE + LENS, .173, BRASS, LOOK.metal, {}, 19)
  b.ball(.065, 0, CENTRE + LENS, .168, DARK, LOOK.gloss, { s: [1, 1, .4] })
  for (const s of [-1, 1]) {
    b.box(.089, .012, .037, .113 * s, CENTRE + LENS, .152, DARK, LOOK.matte, .005)
    b.box(.077, .011, .029, .119 * s, CENTRE + LENS - .028, .152, DARK, LOOK.matte, .005)
    b.box(.077, .011, .029, .119 * s, CENTRE + LENS + .028, .152, DARK, LOOK.matte, .005)
  }
}

function cap(b: Batch): void {
  b.cyl(.131, .137, .07, 0, 0, CAP - .036, CREAM, LOOK.gloss, 24, FACE)
  b.cyl(.122, .123, .009, 0, 0, CAP - .003, 0xfad03e, LOOK.gloss, 24, FACE)
  label(b, 'PUSH', 0, CAP + .004, .052, EDGE)
}

/** One manual call point on the first turn in each stairwell. The
 * existing staircase owns its contact, visibility and lifetime. */
export class FireAlarm {
  readonly base: THREE.Vector3
  readonly out: THREE.Vector3
  private readonly position = new THREE.Vector3()
  private readonly turn: THREE.Quaternion
  private readonly button: number
  private readonly light: number
  private readonly site: Site
  private age = Infinity
  private stroke = Infinity
  private depth = CAP

  constructor(site: Site, at: [number, number, number], yaw: number) {
    this.site = site
    this.base = new THREE.Vector3(...at)
    this.out = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    this.turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    this.button = site.goods.of('call-point', cap, at, yaw, true)
    this.light = site.goods.of('call-point-on', b =>
      b.ball(.068, 0, LENS, .171, 0xffce59, LOOK.lamp, { s: [1, 1, .46] }), at, yaw, true)
    site.goods.show(this.light, false)
  }

  static mount(x: number, y: number, z: number, shapes: Shape[]): [number, number, number] {
    shapes.push({ kind: 'post', axis: 'x', r: .139, h: CAP, at: [x + CAP / 2, y + CENTRE, z] })
    return [x, y + CENTRE, z]
  }

  show(on: boolean): void {
    this.site.goods.show(this.button, on)
    if (!on) this.reset()
  }

  reset(): void {
    this.age = Infinity
    this.stroke = Infinity
    this.depth = CAP
    this.site.goods.show(this.light, false)
    this.site.goods.place(this.button, this.base, this.turn)
  }

  onCap(at: THREE.Vector3): boolean {
    const dx = at.x - this.base.x, dz = at.z - this.base.z
    const ahead = dx * this.out.x + dz * this.out.z
    return ahead > .098 && ahead < CAP + .011 && Math.hypot(dx * this.out.z - dz * this.out.x, at.y - this.base.y) < .15
  }

  follow = (p: THREE.Vector3) => { p.copy(this.base).addScaledVector(this.out, this.depth) }

  press(at: THREE.Vector3): void {
    if (this.stroke < .26 || !this.onCap(at)) return
    this.stroke = 0
    this.site.sound.play('tick', { at: this.base })
    if (Number.isFinite(this.age)) return
    this.age = 0
    this.site.goods.show(this.light, true)
  }

  step(h: number, residents: Residents): void {
    if (this.stroke < .26) {
      this.stroke += h
      const depth = TRAVEL * THREE.MathUtils.clamp(Math.min(this.stroke / .054, (.215 - this.stroke) / .161), 0, 1)
      this.depth = CAP - depth
      this.site.goods.place(this.button, this.position.copy(this.base).addScaledVector(this.out, -depth), this.turn)
    }
    if (!Number.isFinite(this.age)) return
    const was = this.age
    this.age += h
    if (!was) residents.scare(this.base, 8)
    if (this.age >= PERIOD * 3) {
      this.age = Infinity
      this.site.goods.show(this.light, false)
    } else if (!was || Math.floor(was / PERIOD) !== Math.floor(this.age / PERIOD)) {
      this.site.sound.play('alarm', { at: this.base, k: .81 })
    }
  }
}
