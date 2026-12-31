import * as THREE from 'three'
import { makeRng, TAU } from '../core/math.ts'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import { boughs } from './canopy.ts'
import type { Site } from './context.ts'

/** The crown follows the seven actual forks. Retain the space for a
 * pedestrian underneath, even on the smaller street trees. */
export function canopyShape(size: number, kind: number): Shape {
  const points: THREE.Vector3[] = []
  boughs(size, kind, (x, y, z, r) => {
    for (let j = 0; j < 8; j++) {
      const a = j * TAU / 8
      const dx = Math.sin(a) * r, dz = Math.cos(a) * r
      points.push(new THREE.Vector3(x + dx, y, z + dz),
        new THREE.Vector3(x + .72 * dx, y + .64 * r, z + .72 * dz))
    }
    points.push(new THREE.Vector3(x, y + .87 * r, z), new THREE.Vector3(x, y - .74 * r, z))
  })
  return { kind: 'hull', points }
}

const blade = new THREE.BufferGeometry()
blade.setAttribute('position', new THREE.Float32BufferAttribute([-.032, 0, 0, .032, 0, 0, .01, .137, .021, -.028, .267, .117], 3))
blade.setIndex([0, 1, 2, 0, 2, 3])
blade.computeVertexNormals()
blade.setIndex([0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0])

/** Uneven mulch, root flares, grass and buttercups instead of a metal
 * grate in the pasture. The soil stays behind if the tree comes down. */
export function bed(s: Site, x: number, z: number, size: number): void {
  // Give each patch its own bounds. A root bed across the park no
  // longer draws 120 blades of grass or casts all of their shadows.
  const seed = Math.round(x * 313 + z * 87), variant = Math.abs(seed) % 6
  s.goods.of(`mulch-${size}-${variant}`, b => soil(b, variant, size, false),
    [x, 0, z], seed * .51, b => soil(b, variant, size, true), 'ground')
}

function soil(b: Batch, variant: number, size: number, far: boolean): void {
  const r = makeRng(517 + variant * 429)
  const disc = new THREE.CircleGeometry(.89, 15)
  const points = disc.getAttribute('position')
  for (let j = 1; j <= 15; j++) {
    const k = r.range(.76, 1.18)
    points.setXY(j, points.getX(j) * k, points.getY(j) * k)
  }
  points.setXY(16, points.getX(1), points.getY(1))
  b.at(0, 0, 0, r() * TAU, () => {
    b.put(disc, 0x526036, LOOK.grass, 0, -.009, 0, { rx: -Math.PI / 2, s: 1.37 })
    b.put(disc, 0x795635, LOOK.matte, 0, .003, 0, { rx: -Math.PI / 2, s: .811 })
    for (let i = 0; i < 30; i++) {
      const a = i * 2.392 + r() * .27, d = r.range(.37, 1.49)
      const px = Math.sin(a) * d, pz = Math.cos(a) * d
      const colour = r.pick([0x7c9939, 0x99b151, 0x94a941, 0xb3be57])
      for (let j = 0; j < 4; j++) {
        const scale = r.range(.21, .74)
        if (!far || j === 1 && !(i % 2)) b.put(blade, colour, [.75, 0, .14, 0], px, -.014, pz, { ry: j * 1.55 + a, s: scale })
      }
      if (i % 7 === 1) {
        if (!far) b.cyl(.007, .009, .172, px, .066, pz, 0x649036, LOOK.matte, 4)
        b.gem(.041, 0, px, .151, pz, i % 2 ? 0xffce39 : 0xffeec1, LOOK.paint, { s: [1, .74, 1] })
      }
    }
  }, size)
}

interface Branch {
  apple: THREE.Mesh
  loose: Thing
}

const COLOURS = [0xe53e21, 0xd62b1b, 0xfb5719]
const fruit = (b: Batch, i: number) => {
  b.spin([[0, -.072], [.06, -.093], [.098, -.048], [.116, .013], [.103, .063],
    [.062, .097], [.019, .087], [0, .069]], 0, 0, 0, COLOURS[i]!, LOOK.gloss, 11)
  b.cyl(.009, .013, .076, .009, .11, 0, 0x61331b, LOOK.wood, 6, { rz: -.24 })
  b.gem(.042, 0, .06, .146, .002, 0x789533, LOOK.paint, { s: [1.46, .42, .84], rz: .3 })
}

/** The apples move with the branch until the stem parts. Each one
 * becomes an ordinary physical, billable prop at that exact position. */
export class Crop {
  private readonly branches: Branch[] = []
  private readonly s: Site
  private harvested = 0
  private ripe = true

  constructor(s: Site, crown: THREE.Group, size: number, kind: number) {
    this.s = s
    const shoots = new Batch()
    boughs(size, kind, (x, y, z, r, n) => {
      if (n > 5 || (n + kind) % 2) return
      const i = this.branches.length
      const apple = prototype('apple' + i, b => fruit(b, i))
      const k = 1 + .38 * r / Math.hypot(x, z)
      const h = Math.min(.23, y - .931 * r)
      const u = x * k, v = z * k
      apple.position.set(u, h, v)
      shoots.pipe([[x, y, z], [.6 * x + .4 * u, h + .46, .6 * z + .4 * v],
        [u + .075, h + .268, v], [u + .016, h + .134, v]], .019, 0x69412c, LOOK.wood, 6)
      shoots.gem(.091, 0, u + .091, h + .24, v, 0x84a447, LOOK.paint, { s: [1.13, .39, .71], rz: .6 })
      crown.add(apple)
      const loose = s.add({
        name: 'Windfall apple', nature: 'loose', offstage: true, value: 11, cover: 'food',
        mass: .235, friction: .75, damping: 2.2, bounce: .38, at: [0, -36 - i, 0],
        shapes: [{ kind: 'ball', r: .119 }], object: apple.clone(),
        onStrike: (t, { by, at }) => {
          if (by?.spec.nature === 'fixed' && t.before.y < -4) s.sound.play('thud', { at, k: .31 })
          return 0
        },
      })
      loose.remove()
      this.branches.push({ apple, loose })
    })
    crown.add(shoots.mesh())
  }

  show(ripe: boolean): void {
    this.ripe = ripe
    for (const [i, { apple }] of this.branches.entries()) apple.visible = ripe && i >= this.harvested
  }

  reset(): void {
    this.harvested = 0
    this.show(this.ripe)
  }

  drop(t: Thing, all = false): void {
    if (!this.ripe) return
    const count = all ? this.branches.length : 1
    for (let i = 0; i < count; i++) {
      const pair = this.branches[this.harvested]
      if (!pair) return
      this.harvested++
      const { apple, loose } = pair, at = apple.getWorldPosition(new THREE.Vector3())
      const v = at.clone().sub(t.body.translation()).setY(0).normalize()
      apple.visible = false
      t.spec.object!.userData.stir++
      loose.appear(at)
      loose.body.setLinvel(v.multiplyScalar(.69 + i * .18).setY(-.5), true)
      loose.body.setAngvel({ x: 2.65, y: -3, z: 1.7 }, true)
      loose.sync()
      this.s.sound.play('paper', { at, k: .42 })
    }
  }
}
