import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'

const RIM = .452
/** A heavy bell and a light tongue on separate pivots. Only the relative
 * angle is constrained. A fresh tug adds momentum to the current swing. */
export class Swing {
  shell = 0
  tongue = 0
  private shellSpeed = 0
  private tongueSpeed = 0
  private elapsed = Infinity
  private sounded = 0
  private side = 1
  get moving(): boolean { return this.elapsed < 6 }
  get rope(): number {
    return this.moving ? Math.sin(Math.min(1, this.elapsed / .34) * Math.PI) : 0
  }

  stop(): void {
    this.elapsed = Infinity
    this.tongue = this.shell = this.shellSpeed = this.tongueSpeed = 0
    this.sounded = 0
    this.side = 1
  }

  pull(force: number): boolean {
    if (this.elapsed < .4) return false
    // Give the clapper room to cross the mouth on a repeat swing.
    this.side = this.tongue > this.shell ? 1 : -1
    this.shellSpeed = clamp(this.shellSpeed + this.side * (1.12 + .035 * force), -1.64, 1.64)
    this.tongueSpeed = -this.side * clamp(4.15 + force * .19, 4.3, 7)
    this.sounded = 0
    this.elapsed = 0
    return true
  }

  /** Fixed physics ticks. A clapper strike returns the strength of the note. */
  step(h: number): number {
    if (!this.moving) return 0
    this.elapsed += h
    if (!this.moving) { this.stop(); return 0 }
    this.shellSpeed -= (12.8 * Math.sin(this.shell) + this.shellSpeed * 1.72) * h
    this.tongueSpeed -= (9.4 * Math.sin(this.tongue) + this.tongueSpeed * .93) * h
    this.shell += h * this.shellSpeed
    this.tongue += h * this.tongueSpeed
    if (Math.abs(this.shell) > .32) {
      this.shell = Math.sign(this.shell) * .32
      this.shellSpeed *= -.37
    }
    const gap = this.tongue - this.shell
    if (Math.abs(gap) < RIM) return 0
    this.tongue = this.shell + Math.sign(gap) * RIM
    const closing = this.tongueSpeed - this.shellSpeed
    if (closing * gap <= 0) return 0
    this.shellSpeed += closing * .057
    this.tongueSpeed -= closing * 1.39
    if (this.sounded || Math.abs(closing) < .55) return 0
    return this.sounded = clamp(Math.abs(closing) * .205, .56, 1.1)
  }
}

const CROSS = { rx: Math.PI / 2 }
const BRONZE = 0xb87531, BRASS = 0xe5ab48, IRON = 0x493638, OAK = 0x744328
export const PULL = 1.115

/** The trunnions are above the crown. The handle hangs from the fixed
 * crossbeam, where it can be pulled again while the casting is turning. */
export class Peal {
  readonly swing = new Swing()
  readonly root = new THREE.Group()
  readonly hinge = new THREE.Group()
  readonly clapper = new THREE.Group()
  private readonly cord = new THREE.Group()

  constructor() {
    const { root, hinge, clapper, cord } = this
    root.userData.stir = 0
    const bronze = prototype('town-bell', b => {
      b.spin([[0, .88], [.43, .84], [.51, .6], [.63, .1], [.76, -.44], [.98, -.94],
        [1.086, -.94], [1.041, -.79], [.83, -.39], [.69, .22], [.58, .64], [.44, .88], [0, .93]],
      0, .47, 0, BRONZE, LOOK.metal, 44)
      for (const [r, y] of [[.595, 1.063], [.651, .862], [.955, -.156], [1.043, -.326]] as const)
        b.ring(r, .033, 0, y, 0, BRASS, LOOK.metal, CROSS, 42)
      b.ring(1.05, .044, 0, -.45, 0, 0xe2a953, LOOK.metal, CROSS, 42)
      for (let i = 0; i < 16; i++) {
        const a = Math.PI * i / 8
        b.at(Math.sin(a) * .727, .48, Math.cos(a) * .727, a, () => {
          b.box(.117, .117, .048, 0, 0, 0, BRASS, LOOK.metal, .014, { rz: Math.PI / 4 })
          b.ball(.027, 0, -.153, .043, BRASS, LOOK.metal)
        })
      }
      b.box(.85, .24, .36, 0, 1.53, 0, IRON, LOOK.metal, .035)
      for (const e of [-1, 1]) b.box(.09, .46, .4, e * .24, 1.45, 0, BRASS, LOOK.metal, .016)
    })
    hinge.position.y = 1.59
    bronze.position.y = -1.59
    hinge.add(bronze)
    clapper.position.y = 1.27
    clapper.add(prototype('clapper', b => {
      b.cyl(.058, .084, 1.68, 0, -.84, 0, IRON, LOOK.metal, 12)
      b.ball(.201, 0, -1.684, 0, 0x593833, LOOK.metal)
      b.cyl(.074, .107, .265, 0, -1.945, 0, IRON, LOOK.metal, 14)
      b.cyl(.124, .134, .048, 0, -2.098, 0, BRASS, LOOK.metal, 14)
    }))
    root.add(prototype('bell-yoke', b => {
      b.box(.285, .28, 2.72, 0, 1.795, 0, OAK, LOOK.wood, .045)
      for (const e of [-1, 1]) {
        b.cyl(.075, .088, .52, 0, 2.021, e * .832, IRON, LOOK.metal, 10)
        b.box(.32, .36, .12, 0, 1.784, e * .832, BRASS, LOOK.metal, .018)
        b.cyl(.112, .112, .69, 0, 1.59, e * .496, IRON, LOOK.metal, 10, CROSS)
      }
      b.cyl(.079, .08, 2.23, 0, .496, PULL, 0xe4be82, LOOK.matte, 10, { s: [.36, 1, .36] })
      b.ring(.096, .024, 0, 1.608, PULL, BRASS, LOOK.metal, {}, 12)
    }), hinge, clapper, cord)
    cord.position.set(0, 1.52, PULL)
    cord.add(prototype('bell-pull', b => {
      b.cyl(.034, .034, 1.22, 0, -1.555, 0, 0xe1b773, LOOK.matte, 8)
      b.cyl(.054, .063, .52, 0, -2.35, 0, 0xd53927, LOOK.paint, 10)
      for (const y of [-2.093, -2.14, -2.533, -2.587]) b.cyl(.069, .069, .036, 0, y, 0, 0xffdb8e, LOOK.glow, 10)
      b.ring(.129, .028, 0, -2.733, 0, 0xffb122, LOOK.metal, {}, 22)
    }))
  }

  pose(): void {
    this.hinge.rotation.z = this.swing.shell
    this.clapper.rotation.z = this.swing.tongue
    this.cord.position.y = 1.52 - .246 * this.swing.rope
    this.cord.rotation.z = this.swing.shell * .069
    this.root.userData.stir++
  }
}
