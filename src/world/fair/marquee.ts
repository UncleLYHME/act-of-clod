import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { GOLD, IVORY, OCEAN, RED } from './wheelwork.ts'

export const ENTRY = 118.4
const AZURE = 0x0c6876, WINE = 0x87203b, BLUE = 0x11304b, GILT = 0xdd8628, GLOBE = 0xffe09d
const { PI, sin, cos } = Math
const across = { rx: PI / 2 }

function star(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? .447 : 1
    const x = r * sin(PI * i / 5), y = r * cos(PI * i / 5)
    if (i) shape.lineTo(x, y)
    else shape.moveTo(x, y)
  }
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, { depth: .118, bevelEnabled: false })
}
const STAR = star()

/** The front is the road side, facing north. Letters on the reverse
 * can still be read from the top of the wheel. */
export function marquee(s: Site): void {
  const g = new THREE.Group(), b = new Batch(), shapes: Shape[] = []
  const posts = 5.06
  const main = 5.54
  for (const side of [-1, 1]) {
    const x = posts * side
    b.cyl(.864, .923, .253, x, .126, 0, BLUE, LOOK.gloss, 16)
    b.cyl(.665, .748, .889, x, .589, 0, OCEAN, LOOK.gloss, 16)
    b.cyl(.561, .626, 4.922, x, 3.423, 0, IVORY, LOOK.paint, 18)
    for (let j = 0; j < 12; j++) {
      const theta = j * PI / 6, dx = sin(theta), dz = cos(theta)
      b.cyl(.061, .085, 3.898, x + dx * .564, 3.078, dz * .564, j % 2 ? RED : GILT, LOOK.gloss, 7)
    }
    for (const h of [.293, 1.056, 4.653, 5.387, 6.381]) {
      b.cyl(.739, .759, .128, x, h, 0, GOLD, LOOK.gloss, 16)
    }
    b.cyl(.813, .611, .654, x, 5.022, 0, AZURE, LOOK.gloss, 16)
    b.cyl(.753, .756, 1.067, x, 5.867, 0, RED, LOOK.gloss, 16)
    b.cyl(.142, .767, 1.218, x, 7.042, 0, AZURE, LOOK.gloss, 12)
    b.gem(.284, 1, x, 7.813, 0, GLOBE, LOOK.lamp)
    shapes.push({ kind: 'post', r: .68, h: 6.447, at: [x, 3.224, 0] },
      { kind: 'post', r: .81, h: 1.052, at: [x, .526, 0] },
      { kind: 'post', r: .445, h: 1.495, at: [x, 7.197, 0] })
    for (const e of [-1, 1]) {
      b.cyl(.481, .48, .122, x, 5.878, e * .75, BLUE, LOOK.gloss, 14, across)
      b.put(STAR, GOLD, LOOK.glow, x, 5.89, e * .816, { s: .427, ry: e > 0 ? 0 : PI })
    }
    for (let j = 0; j < 9; j++) b.gem(.085, 0, x, 1.431 + j * .359, -.699, GLOBE, LOOK.lamp)
    const brace = side * 4.572
    b.box(.282, 2.371, .285, brace - side * .599, 4.129, 0, RED, LOOK.gloss, .041, { rz: side * .822 })
    b.box(.233, 2.26, .313, brace - side * .599, 4.257, 0, GOLD, LOOK.gloss, .023, { rz: side * .822 })
    shapes.push({ kind: 'hull', points: [-.151, .151].flatMap(z => [
      new THREE.Vector3(side * 4.492, 3.194, z), new THREE.Vector3(side * 4.492, 4.76, z),
      new THREE.Vector3(side * 3.12, 4.76, z),
    ]) })
  }
  b.box(9.345, 1.662, .67, 0, main, 0, WINE, LOOK.paint, .073)
  b.box(9.19, 1.487, .749, 0, main, 0, GOLD, LOOK.gloss, .056)
  b.box(8.973, 1.394, .78, 0, main, 0, RED, LOOK.gloss, .054)
  b.box(7.334, .215, .616, 0, 6.387, 0, GILT, LOOK.gloss, .045)
  b.box(6.864, .173, .581, 0, 6.552, 0, BLUE, LOOK.gloss, .044)
  b.box(5.86, .115, .562, 0, 6.667, 0, GOLD, LOOK.glow, .03)
  shapes.push({ kind: 'box', half: [4.674, .828, .394], at: [0, main, 0] },
    { kind: 'box', half: [3.488, .194, .314], at: [0, 6.539, 0] })
  for (const e of [-1, 1]) {
    for (let i = -15; i <= 15; i++) b.gem(.065, 0, i * .274, main + .612 * e, -.419, GLOBE, LOOK.lamp)
    const text = sign([e < 0 ? 'F O L L Y   F A I R' : 'C O M E   A G A I N'], 8.218, 1.107,
      { bg: '#aa1830', ink: '#fff5ce', res: 116, backlit: true })
    text.position.set(0, main, .398 * e)
    text.rotation.y = e < 0 ? PI : 0
    g.add(text)
  }
  // A fluted sunrise behind a five-point enamel star.
  for (let i = -5; i <= 5; i++) {
    const a = i * .249, d = i % 2 === 0 ? 2.07 : 1.772
    b.box(.187, d, .247, d * sin(a) * .5, 6.304 + d * cos(a) * .5, 0, GOLD, LOOK.gloss, .03, { rz: -a })
  }
  b.cyl(1.094, 1.094, .672, 0, 6.683, 0, BLUE, LOOK.gloss, 28, across)
  b.cyl(.915, .915, .719, 0, 6.683, 0, AZURE, LOOK.gloss, 28, across)
  b.put(STAR, GLOBE, LOOK.glow, 0, 6.75, -.367, { ry: PI, s: .755 })
  for (let i = -9; i <= 9; i++) b.gem(.072, 0, Math.sin(i * .211) * .996, 6.683 + Math.cos(i * .211) * .996, -.351, GLOBE, LOOK.lamp)
  shapes.push({ kind: 'post', r: 1.17, h: .715, axis: 'z', at: [0, 6.751, 0] })
  g.add(b.mesh())
  s.add({ name: 'Folly Fair', cover: 'building', nature: 'fixed', at: [0, 0, ENTRY], shapes, object: g, value: 850 })
}
