import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { keepWithParent } from '../../gfx/pool.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import { RAPIER } from '../../physics/physics.ts'
import type { Thing, Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { YARD } from '../layout.ts'

const WHITE = 0xfff3da, INK = 0x202936, RED = 0xda2926, LEMON = 0xffb022, STEEL = 0x939ea7
const LEN = 3.341, HALF = LEN * .5, SIDE = 3.636, AHEAD = 2.513
const PIVOT = new THREE.Vector3(.222, 1.071, .134)
const UP = Math.PI / 2 - .036, FORE = { rx: Math.PI / 2 }
const POINT = new THREE.Vector3(), FLAT = new THREE.Quaternion()
const SWEEP = new RAPIER.Cuboid(.28, 1.68, HALF + .079)
const MAST = -.16
const lamps = [[MAST, 1.819], [MAST - .242, 2.176], [MAST + .242, 2.176]] as const

/** Traffic keeps left. Each arm guards the incoming lane. The outward
 * lane stays open so that a driver on the rails can always leave. */
function arm() {
  return prototype('short-line-boom', b => {
    b.box(LEN, .119, .079, HALF, 0, 0, WHITE, LOOK.gloss, .011)
    for (let i = 0; i < 5; i++) {
      b.box(.328, .126, .085, .551 + .647 * i, 0, 0, RED, LOOK.gloss, .008)
    }
    b.box(.212, .21, .138, .1, 0, 0, INK, LOOK.gloss, .021)
      .box(.081, .133, .093, LEN, 0, 0, INK, LOOK.rubber, .009)
    for (const x of [.865, 2.164, 3.286]) {
      b.box(.087, .048, .067, x, .078, 0, INK, LOOK.metal, .008)
        .ball(.042, x, .103, 0, 0x92211c, LOOK.gloss)
    }
  })
}

function mast(shapes: Shape[]) {
  const frame = prototype('short-line-signal', b => {
    b.box(.793, .112, .792, 0, .045, -.078, 0x7d7772, LOOK.plaster, .018)
      .box(.512, 1.244, .532, 0, .699, -.112, LEMON, LOOK.gloss, .049)
      .box(.522, .123, .54, 0, .177, -.112, INK, LOOK.rubber, .027)
      .box(.529, .098, .55, 0, 1.326, -.112, INK, LOOK.metal, .026)
      .box(.35, .498, .105, -.051, 1.148, .197, INK, LOOK.paint, .017)
      .ring(.125, .017, -.051, 1.217, .254, WHITE, LOOK.paint, {}, 16)
      .cyl(.122, .122, .262, PIVOT.x, PIVOT.y, .131, INK, LOOK.metal, 13, FORE)
      .cyl(.067, .067, .064, PIVOT.x, PIVOT.y, .259, STEEL, LOOK.metal, 11, FORE)
      .cyl(.068, .077, 1.918, MAST, 2.13, -.301, INK, LOOK.metal, 10)
      .cyl(.117, .132, .11, MAST, 1.417, -.301, STEEL, LOOK.metal, 11)
      .box(.966, .439, .066, MAST, 2.176, -.248, INK, LOOK.paint, .035)
    for (const [x, y] of lamps) {
      b.cyl(.207, .193, .104, x, y, -.198, INK, LOOK.matte, 16, FORE)
        .ring(.188, .009, x, y, -.146, WHITE, LOOK.paint, {}, 16)
        .cyl(.144, .161, .069, x, y, -.128, 0x2c2023, LOOK.rubber, 17, FORE)
        .box(.287, .038, .214, x, y + .146, -.099, INK, LOOK.metal, .014, { rx: .072 })
    }
    b.cyl(.143, .121, .176, MAST, 2.478, -.35, STEEL, LOOK.metal, 12)
      .ball(.142, MAST, 2.553, -.35, STEEL, LOOK.metal, { s: [1, .51, 1] })
    for (const e of [-1, 1]) {
      const z = -.179 + e * .032, turn = e * .501
      b.box(1.398, .173, .063, MAST, 2.961, z, RED, LOOK.gloss, .015, { rz: turn })
        .box(1.321, .092, .067, MAST, 2.961, z, WHITE, LOOK.glow, .005, { rz: turn })
    }
  })
  shapes.push({ kind: 'box', half: [.259, .669, .273], at: [0, .699, -.112] },
    { kind: 'box', half: [.175, .251, .054], at: [-.051, 1.148, .197] },
    { kind: 'post', r: .118, h: .091, axis: 'z', at: [-.051, 1.217, .286] },
    { kind: 'post', r: .122, h: .285, axis: 'z', at: [PIVOT.x, PIVOT.y, .142] },
    { kind: 'post', r: .081, h: 1.857, at: [MAST, 2.119, -.301] },
    { kind: 'box', half: [.472, .208, .151], at: [MAST, 2.176, -.161], massless: true },
    { kind: 'post', r: .201, h: .243, axis: 'z', at: [MAST, 1.819, -.148] })
  for (const e of [-1, 1]) {
    const points: THREE.Vector3[] = []
    for (const x of [-.699, .699]) for (const y of [-.086, .086]) for (const z of [-.032, .032]) {
      const c = Math.cos(.501), sn = e * Math.sin(.501)
      points.push(new THREE.Vector3(MAST + x * c - y * sn, 2.961 + x * sn + y * c, z - .179 + e * .032))
    }
    shapes.push({ kind: 'hull', points })
  }
  return frame
}

export class Barrier {
  readonly post: Thing
  private readonly s: Site
  private readonly boom = arm()
  private readonly button = prototype('short-line-test', b => b.cyl(.11, .117, .081, 0, 0, 0, RED, LOOK.gloss, 16, FORE))
  private readonly lights = lamps.map(([x, y], i) => {
    const lens = keepWithParent(prototype('short-line-light' + i, b => b.cyl(.137, .137, .032, 0, 0, 0, i ? 0xff221a : 0xffb614, LOOK.lamp, 17, FORE)))
    lens.position.set(x, y, -.086)
    return lens
  })
  private readonly markers = prototype('boom-lights', b => {
    for (const x of [.865, 2.164, 3.286]) b.ball(.047, x, .105, 0, 0xff2211, LOOK.lamp)
  })
  private readonly check: THREE.Vector3
  private pressed = -1
  private signal = -2
  private angle = -1

  constructor(s: Site, x: number, side: number, call: () => void) {
    this.s = s
    const root = new THREE.Group(), shapes: Shape[] = []
    root.userData.stir = 0
    const label = sign(['TEST'], .276, .123, { ink: '#171d26', bg: '#ffd459', res: 365 })
    label.position.set(-.051, .983, .251)
    this.button.position.set(-.051, 1.217, .288)
    root.add(mast(shapes), this.boom, this.button, label, ...this.lights)
    this.boom.position.copy(PIVOT)
    this.boom.add(this.markers)
    shapes.push({ kind: 'box', half: [HALF, .069, .052], massless: true })
    this.post = s.add({
      name: 'Level crossing', nature: 'bolted', cover: 'street', value: 480, mass: 114, grip: 216,
      object: root, at: [x + side * AHEAD, 0, YARD + side * SIDE], ry: side * Math.PI / 2, shapes,
      onSmack: (t, hit) => {
        if (t.state !== 'home') return
        const d = POINT.copy(hit.at).sub(t.home.p).applyQuaternion(FLAT.copy(t.home.q).invert())
        if (d.z < .168 || Math.abs(d.x + .051) > .146 || Math.abs(d.y - 1.217) > .138) return
        this.pressed = s.time
        s.sound.play('tick', { at: t.home.p })
        call()
      },
      onKnock: t => {
        if (t.state === 'home') { t.knocked = false; return }
        s.sound.play('snap', { at: t.body.translation() })
      },
    })
    this.check = new THREE.Vector3(PIVOT.x + HALF, 2.474, PIVOT.z).applyQuaternion(this.post.home.q).add(this.post.home.p)
    this.reset()
  }
  get working(): boolean { return this.post.state === 'home' }
  obstructed(): boolean {
    return this.working && !!this.s.physics.world.intersectionWithShape(this.check, FLAT.identity(), SWEEP,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.post.body)
  }
  reset(): void {
    this.pressed = -1
    this.set(0, -1)
  }
  set(closed: number, light: number): void {
    const { post, boom, button } = this
    if (!this.working) light = -1
    const t = this.s.time - this.pressed
    const depth = .288 - .047 * Math.max(0, Math.min(t / .032, 1 - (t - .037) / .186))
    const angle = UP * (1 - THREE.MathUtils.smoothstep(closed, 0, 1))
    if ((!this.working || angle === this.angle) && light === this.signal && depth === button.position.z) return
    if (this.working && angle !== this.angle) {
      boom.rotation.z = this.angle = angle
      const bar = post.colliders.at(-1)!
      bar.setRotationWrtParent(boom.quaternion)
      bar.setTranslationWrtParent(POINT.set(HALF, 0, 0).applyQuaternion(boom.quaternion).add(PIVOT))
    }
    this.signal = light
    button.position.z = depth
    this.lights.forEach((lens, i) => { lens.visible = light === i })
    this.markers.visible = light === 1
    post.spec.object!.userData.stir++
  }
}
