import * as THREE from 'three'
import { TAU } from '../core/math.ts'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'

const BILL = 0xf39a31, TIP = 0xc96728, DOWN = 0xffdb64, CREAM = 0xffe9bc, BROWN = 0x6c402e

/** A folded wing, a stripe through the eye and the blue panel on the mother. */
function feathers(small: boolean): THREE.Mesh {
  return prototype(small ? 'duckling' : 'mother', b => {
    const pale = small ? DOWN : CREAM, back = small ? BROWN : 0x9e613e
    b.ball(.31, 0, .377, 0, pale, LOOK.matte, { s: [.87, .88, 1.38] })
    b.ball(.26, 0, .47, -.086, back, LOOK.matte, { s: [.99, .78, 1.44] })
    b.ball(.15, 0, .52, -.401, back, LOOK.matte, { s: [.88, .48, 1.2], rx: .42 })
    b.ball(.154, 0, .63, .205, pale, LOOK.matte, { s: [1, 1.46, 1], rx: .4 })
    for (const side of [-1, 1]) {
      const wing = (x: number, y: number, z: number, w: number, h: number, d: number, color: number): void => {
        b.ball(.1, x * side, y, z, color, LOOK.matte, { s: [w, h, d], rx: .2, ry: side * .23 })
      }
      wing(.209, .439, -.079, .81, 1.65, 3.33, back)
      wing(.254, .437, -.108, .48, .94, 2.39, small ? 0x9b592b : 0xe2ad6c)
      if (!small) {
        wing(.253, .407, -.146, .48, .49, 1.88, CREAM)
        wing(.26, .417, -.133, .48, .39, 1.38, 0x27509d)
      }
    }
    b.ball(.212, 0, .819, .27, pale, LOOK.matte, { s: [1.02, 1, 1.03] })
    b.ball(.214, 0, .907, .247, BROWN, LOOK.matte, { s: [.988, .71, 1], rx: .17 })
    b.ball(.132, 0, .772, .512, TIP, LOOK.matte, { s: [1, .32, 1.18] })
    b.ball(.136, 0, .804, .504, BILL, LOOK.gloss, { s: [1, .33, 1.22] })
    for (const side of [-1, 1]) {
      b.ball(.036, side * .198, .832, .252, BROWN, LOOK.matte, { s: [.54, .97, 3.55], ry: side * .06 })
      b.ball(.047, side * .165, .843, .395, 0x241723, LOOK.gloss)
      b.ball(.013, side * .186, .86, .432, 0xfff8da, LOOK.glow)
      b.ball(.011, side * .049, .841, .544, TIP, LOOK.matte)
    }
  })
}

function foot(): THREE.Mesh {
  return prototype('webbed foot', b => {
    b.cyl(.029, .033, .183, 0, .117, 0, TIP, LOOK.matte, 8)
    b.ball(.09, 0, .026, .046, BILL, LOOK.matte, { s: [1, .29, 1.34] })
    for (let i = -1; i <= 1; i++) b.ball(.03, i * .056, .029, .116, BILL, LOOK.matte, { s: [1, .8, 2.87], ry: i * .41 })
  })
}

export class Duck {
  readonly root = new THREE.Group()
  private readonly body: THREE.Mesh
  private readonly feet = [foot(), foot()]
  private readonly size: number
  private travelled = 0

  constructor(small: boolean) {
    this.size = small ? .45 : 1
    this.body = feathers(small)
    const bird = new THREE.Group()
    bird.scale.setScalar(this.size)
    bird.position.y = -.49
    bird.add(this.body, ...this.feet)
    this.root.add(bird)
    this.start(0)
  }

  start(offset: number): void {
    this.travelled = offset
    this.advance(0)
  }

  /** The smaller feet take more steps over the same distance. */
  advance(metres: number): void {
    this.travelled += metres
    const stride = .54, phase = this.travelled * TAU / (stride * this.size)
    this.body.rotation.z = .076 * Math.cos(phase)
    this.body.position.y = .026 * Math.sin(phase) ** 2
    this.feet.forEach((shoe, i) => {
      const t = (phase / TAU + i * .5) % 1, u = 2 * t - 1
      // Plant for half a cycle. Return with the same velocity at each end.
      const reach = u < 0 ? 0 : u * u * (3 - 2 * u)
      const lift = u < 0 ? 0 : Math.sin(u * Math.PI)
      shoe.position.set(i ? -.105 : .105, .097 * lift, (.25 - t + reach) * stride)
      shoe.rotation.x = lift * .32
    })
  }
}
