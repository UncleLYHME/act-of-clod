import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { Batch, prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { Escapement, HEIGHT, TIP } from './escapement.ts'
import { clockFace, footing } from './face.ts'
import { RAIL } from './line.ts'

const X = RAIL.x, Z = 51.7, RED = 0xeb2728, BLUE = 0x172947, BRASS = 0xe4a64a
const UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion()
const petals = [0xe02e40, 0xff5079, 0xfff7d8, 0xffda3a]

function pointer(s: Site, minute: boolean): void {
  const length = minute ? 3.41 : 2.46, width = minute ? .167 : .231
  const b = new Batch()
  b.box(width + .068, .081, length + .23, 0, 0, .115 - length / 2, BRASS, LOOK.metal, .012)
  b.box(width, .07, length + .205, 0, .018, .115 - length / 2, BLUE, LOOK.gloss, .012)
  for (const e of [1, -1]) {
    b.box(.131, .081, .631, e * .138, .008, -length + .205, BRASS, LOOK.metal, .018, { ry: e * .455 })
  }
  s.add({
    name: minute ? 'Minute hand' : 'Hour hand', cover: 'street', nature: 'bolted', grip: 114, mass: 23, value: 360,
    at: [X, minute ? .367 : .349, Z], ry: minute ? .896 : -.76, object: b.mesh(),
    shapes: [{ kind: 'box', half: [width / 2 + .034, .042, length / 2 + .143], at: [0, 0, .065 - length / 2] }],
  })
}

function windingKey(b: Batch): void {
  b.spin([[.163, -.283], [.163, -.231], [.109, -.224], [.107, .054], [.158, .062], [.157, .137], [0, .137]],
    0, 0, 0, BRASS, LOOK.metal, 20)
  for (const e of [1, -1]) {
    b.ring(.157, .053, e * .166, .261, 0, BRASS, LOOK.metal, {}, 20)
    b.cyl(.113, .113, .065, e * .166, .261, 0, RED, LOOK.gloss, 16, { rx: Math.PI / 2 })
    b.cyl(.042, .042, .074, e * .166, .261, 0, 0xffd569, LOOK.metal, 10, { rx: Math.PI / 2 })
  }
}

function needle(b: Batch): void {
  b.cyl(.315, .315, .061, 0, 0, 0, BRASS, LOOK.metal, 24)
  b.box(.128, .081, TIP + .28, 0, 0, (.28 - TIP) / 2, RED, LOOK.gloss, .018)
  b.cyl(.284, .284, .081, 0, 0, 0, RED, LOOK.gloss, 24)
  for (let i = 0; i < 4; i++) b.box(.131, .085, .103, 0, 0, -TIP + .226 + .32 * i, 0xfff3c8, LOOK.gloss, 0)
  b.ball(.107, 0, 0, -TIP, RED, LOOK.gloss)
}

/** Keep the same reading as the tower. A turn of the key releases
 * the spring. The second hand runs two extra laps unless stopped
 * by a foot, then settles back into time. */
export class FloralClock {
  readonly key: Thing
  readonly hand: Thing
  private readonly s: Site
  private readonly pivot = new THREE.Vector3(X, HEIGHT, Z)
  readonly drive = new Escapement()
  private lastTick = -Infinity
  private lastClack = -Infinity
  private readonly keyTop = prototype('winding-key', windingKey)
  constructor(s: Site) {
    this.s = s
    s.yards.circle(X, Z, 7.51)
    s.yards.paving(X, Z + 9.946, 1.802, 5.54)
    s.add({ name: 'Floral clock', at: [X, 0, Z], cover: 'street', value: 0, nature: 'fixed',
      object: clockFace(), shapes: [footing()] })
    pointer(s, true)
    pointer(s, false)
    const hub = new THREE.Group()
    hub.add(this.keyTop, prototype('winding-spindle', b => {
      b.cyl(.113, .113, .628, 0, -.311, 0, BLUE, LOOK.metal, 18)
      b.cyl(.365, .365, .082, 0, -.343, 0, BRASS, LOOK.metal, 24)
      b.cyl(.342, .342, .224, 0, -.245, 0, BLUE, LOOK.gloss, 24)
      for (let j = 0; j < 16; j++) b.at(0, -.244, 0, j * TAU / 16, () => {
        b.box(.047, .177, .029, 0, 0, .343, BRASS, LOOK.metal, .004)
      })
      b.cyl(.391, .383, .086, 0, -.124, 0, BRASS, LOOK.metal, 24)
      b.cyl(.29, .343, .098, 0, -.037, 0, BLUE, LOOK.gloss, 24)
    }))
    hub.userData.stir = 0
    this.key = s.add({
      name: 'Clockwork key', cover: 'street', value: 580, nature: 'bolted', grip: 119, mass: 24, object: hub,
      at: [X, .98, Z], shapes: [
        { kind: 'post', r: .383, h: .388, at: [0, -.191, 0] },
        { kind: 'box', half: [.357, .187, .072], at: [0, .267, 0] },
        { kind: 'post', r: .133, h: .715, at: [0, -.251, 0] },
      ],
      onSmack: t => {
        if (t.state !== 'home' || this.hand.state !== 'home' || this.drive.spinning(s.time)) return
        this.drive.wind(s.time)
        s.sound.play('latch', { at: this.pivot })
      },
    })
    this.hand = s.add({
      name: 'Second hand', cover: 'street', value: 370, nature: 'moved', grip: 113, mass: 14, at: [X, HEIGHT, Z],
      object: prototype('floral-needle', needle),
      shapes: [{ kind: 'post', r: .062, h: TIP, at: [0, 0, -TIP / 2], axis: 'z' },
        { kind: 'ball', r: .108, at: [0, 0, -TIP] }],
    })
  }

  reset(): void {
    this.drive.reset(this.s.time)
    this.lastTick = this.lastClack = -Infinity
    this.turn(0)
    this.hand.body.setRotation(Q.setFromAxisAngle(UP, -this.drive.angle), false)
    this.hand.sync()
  }

  private turn(angle: number): void {
    this.keyTop.rotation.y = angle
    this.key.colliders[1]!.setRotationWrtParent(this.keyTop.quaternion)
    this.key.spec.object!.userData.stir++
  }

  view(p: THREE.Vector3): number {
    return 1 - THREE.MathUtils.smoothstep(Math.max(Math.hypot(p.x - X, p.z - Z), p.y), 4.72, 8.17)
  }

  hint(p: THREE.Vector3): string | undefined {
    if (this.key.state !== 'home' || this.hand.state !== 'home' || p.y > 4 || Math.hypot(p.x - X, p.z - Z) > 5.87) return
    if (this.drive.spinning(this.s.time)) return this.drive.credit ? 'Right on time!' : 'Jump over the red hand'
    return 'Floral clock · Smack the key'
  }

  step(h: number): void {
    if (this.hand.state !== 'home') return
    const { s, drive } = this, t = s.time
    const person = s.events.pedestrian(), p = person?.pos
    const nearby = p && Math.abs(p.x - X) < 5 && Math.abs(p.z - Z) < 5
    const prev = drive.angle, paused = drive.paused, credit = drive.credit
    drive.step(t, h, nearby ? { x: p.x - X, y: p.y, z: p.z - Z, grounded: person.grounded } : undefined)
    const { angle } = drive
    this.hand.body.setNextKinematicRotation(Q.setFromAxisAngle(UP, -angle))
    if (s.eye.distanceToSquared(this.pivot) < 14 ** 2) {
      if (drive.paused && !paused && t - this.lastClack > .46) {
        this.lastClack = t
        s.sound.play('latch', { at: this.pivot, k: .58 })
      }
      const tick = Math.floor(angle * 60 / TAU)
      if (tick !== Math.floor(prev * 60 / TAU) && t - this.lastTick > .096) {
        this.lastTick = t
        s.sound.play('tick', { at: this.pivot, k: tick % 2 ? .35 : .28 })
      }
    }
    const age = drive.age(t)
    if (this.key.state === 'home' && (age < 1.18 || this.keyTop.rotation.y)) {
      this.turn(age < 1.18 ? Math.PI * Math.sin(Math.PI * age / 1.18) : 0)
    }
    if (drive.spinning(t) && Math.floor(angle * 12 / TAU) !== Math.floor(prev * 12 / TAU)) this.shed(angle)
    if (p && !credit && drive.credit) {
      s.sound.play('ding', { at: p })
      if (s.events.marked('skiptime')) return
      s.events.mark('skiptime')
      s.events.reward('Leap second', 1500)
    }
  }

  private shed(angle: number): void {
    const { s } = this
    const at = new THREE.Vector3(X + TIP * Math.sin(angle), HEIGHT, Z - TIP * Math.cos(angle))
    s.particles.burst('leaf', at, { n: this.drive.credit ? 9 : 5, speed: 1.31, size: .089, life: 1.63,
      push: { x: 1.9 * Math.cos(angle), y: 1.674, z: 1.9 * Math.sin(angle) }, color: petals })
  }
}
