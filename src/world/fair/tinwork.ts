import * as THREE from 'three'
import { Batch, prototype } from '../../gfx/batch.ts'
import { notice, sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { dressBooth } from './booth.ts'
import { GOLD, IVORY, OCEAN, RED } from './wheelwork.ts'

export const ALLEY = { x: 11.7, z: 133.47, shelf: 1.108, depth: 3.37, step: 1.625, height: .398, radius: .161, tee: -.048 }
const { shelf, depth, step, height, radius, tee } = ALLEY
const INK = 0x142038, SEA = 0x147977, WOOD = 0x884033, TIN = 0xbfc4c5, BRASS = 0xc87828
const { PI, sin, cos } = Math
const upright = { rx: PI / 2 }

export function can(gold: boolean): THREE.Mesh {
  return prototype(gold ? 'champion can' : 'carnival can', b => {
    const body = gold ? 0xffbd18 : 0xeb3347
    b.cyl(radius - .006, radius - .006, height - .012, 0, 0, 0, body, LOOK.gloss, 20)
    for (const e of [-1, 1]) {
      b.cyl(radius, radius, .023, 0, (height / 2 - .012) * e, 0, gold ? BRASS : TIN, LOOK.metal, 20)
      b.cyl(radius - .003, radius - .003, .038, 0, .135 * e, 0, gold ? INK : IVORY, LOOK.paint, 20)
      b.cyl(.119, .119, .004, 0, height / 2 * e, 0, 0x9b9891, LOOK.metal, 15)
    }
    b.cyl(.102, .102, .033, 0, 0, -.147, gold ? RED : IVORY, LOOK.paint, 15, upright)
    b.cyl(.068, .068, .013, 0, 0, -.167, gold ? IVORY : RED, LOOK.paint, 15, upright)
    b.cyl(.032, .032, .01, 0, 0, -.176, gold ? RED : IVORY, LOOK.paint, 10, upright)
  })
}

export function ball(): THREE.Mesh {
  return prototype('alley ball', b => {
    // Two figure-of-eight panels joined with one continuous seam.
    b.put(new THREE.SphereGeometry(.155, 26, 19), 0xffefd2, LOOK.matte)
    const line = (a: number) => new THREE.Vector3(.8 * cos(a) + .2 * cos(3 * a), .8 * sin(a) - .2 * sin(3 * a),
      .8 * sin(2 * a)).applyEuler(new THREE.Euler(.34, .213, -.89))
    const seam = Array.from({ length: 73 }, (_, i) => line(i * PI / 36).multiplyScalar(.154).toArray())
    b.pipe(seam, .0021, 0xaa725a, LOOK.matte, 96)
    const up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i < 72; i++) {
      const a = (i + .5) * PI / 36, n = line(a)
      const along = line(a + .001).sub(line(a - .001)).normalize()
      const across = n.clone().cross(along)
      for (const e of [-1, 1]) {
        const d = across.clone().multiplyScalar(e).addScaledVector(along, -.55).normalize()
        const p = n.clone().multiplyScalar(.154).addScaledVector(d, .0057)
        const { x: rx, y: ry, z: rz } = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d))
        b.cyl(.00173, .00173, .0114, p.x, p.y, p.z, RED, LOOK.paint, 4, { rx, ry, rz })
      }
    }
  })
}

function title(group: THREE.Group, mesh: THREE.Mesh, x: number, y: number, z: number): void {
  mesh.rotation.y = PI
  mesh.position.set(x, y, z)
  group.add(mesh)
}

export function alley(s: Site) {
  const g = new THREE.Group(), b = new Batch()
  const shapes: Shape[] = []
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
    b.box(w, h, d, x, y, z, color, LOOK.paint, .02)
    shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2], at: [x, y, z] })
  }
  block(6.98, 3.34, .166, 0, 1.67, 4.692, SEA)
  block(7.332, .182, 5.582, 0, 3.45, 2.153, RED)
  block(7, .777, .63, 0, .3885, .241, SEA)
  block(7.11, .111, .87, 0, .832, .226, WOOD)
  block(6.82, shelf, .491, 0, shelf / 2, depth, INK)
  b.box(6.805, .114, .495, 0, shelf - .053, depth, GOLD, LOOK.metal, .009)
  for (const e of [-1, 1]) {
    block(.157, 3.37, 4.884, 3.416 * e, 1.685, 2.32, SEA)
    block(.166, 3.37, .195, 3.416 * e, 1.685, -.199, RED)
    block(.1, 1.116, 4.019, step / 2 * e, .558, 2.599, OCEAN)
  }
  block(5.366, .875, .234, 0, 3.806, -.437, RED)
  title(g, sign(['TIN CAN ALLEY'], 4.945, .62, { bg: '#b22838', ink: '#ffeed1', backlit: true }), 0, 3.807, -.563)
  for (let i = -1; i <= 1; i++) {
    const x = i * step
    b.cyl(.12, .175, .151, x, .957, tee, BRASS, LOOK.metal, 16)
    b.cyl(.164, .19, .057, x, 1.047, tee, GOLD, LOOK.metal, 18)
    b.cyl(.151, .15, .019, x, 1.078, tee, INK, LOOK.rubber, 18)
    b.box(1.456, .658, .066, x, .387, -.093, INK, LOOK.paint, .038)
    title(g, sign(['SMACK', 'THE BALL'], 1.374, .603, { bg: '#142038', ink: '#ffdb7a', res: 148 }),
      x, .387, -.134)
  }
  const score = notice(['GOLD   0 / 3'], 3.55, .526, { bg: '#142038', ink: '#ffe674', res: 157, backlit: true })
  title(g, score.face(), 0, 2.624, 4.513)
  dressBooth(g, step, depth - .282)
  g.add(b.mesh())
  s.add({ name: 'Tin Can Alley', at: [ALLEY.x, 0, ALLEY.z], object: g, nature: 'fixed', cover: 'street', value: 370, shapes })
  return score
}
