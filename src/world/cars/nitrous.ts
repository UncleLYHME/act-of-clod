import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

/** A transverse bottle in the shallow part of the boot, just behind
 * the first aid kit. The bottle stays bolted down when the hatch lifts. */
export function bottle(): THREE.Mesh {
  return prototype('nitrous bottle', b => {
    const blue = 0x0875dd, ink = 0x21283a, steel = 0xd3d9da, brass = 0xffb926
    const across = { rz: -Math.PI / 2 }, y = .215, z = -1.477
    b.box(.587, .023, .167, -.057, .14, z, ink, LOOK.rubber, .01)
    b.spin([[.039, -.294], [.065, -.286], [.078, -.258], [.078, .205], [.071, .223],
      [.042, .249], [.024, .253]], 0, y, z, blue, LOOK.gloss, 24, across)
    b.cyl(.042, .042, .014, -.296, y, z, blue, LOOK.metal, 20, across)
    for (const x of [-.199, .137]) {
      b.cyl(.083, .083, .039, x, y, z, ink, LOOK.rubber, 20, across)
      b.cyl(.085, .085, .019, x, y, z, steel, LOOK.metal, 20, across)
      b.box(.037, .04, .028, x, .165, z - .069, steel, LOOK.metal, .004)
    }
    b.cyl(.079, .079, .127, -.033, y, z, 0xfff0c7, LOOK.paint, 24, across)
    for (const d of [-1, 0, 1]) b.box(.019, .085, .008, -.033 + .032 * d, y, z - .08, blue, LOOK.paint, 0, { rz: -.31 })
    b.cyl(.021, .021, .071, .28, y, z, brass, LOOK.metal, 10, across)
    b.box(.064, .051, .044, .322, y, z, brass, LOOK.metal, .007)
    b.cyl(.013, .013, .047, .323, y + .037, z, steel, LOOK.metal, 8)
    b.cyl(.043, .043, .014, .323, y + .061, z, 0xdb3825, LOOK.enamel, 12)
    b.pipe([[.349, y, z], [.387, y, z + .005], [.399, .194, z + .066], [.386, .159, -1.22]], .011, ink, LOOK.rubber, 8)
  })
}

/** A single short jet follows the car in use. The hot centre and
 * cooler blue tips overlap as the pulse length changes. */
export function flare(): THREE.Mesh {
  const mesh = prototype('nitrous flare', b => {
    const along = { rx: Math.PI / 2 }
    b.cyl(.045, .103, .24, 0, 0, -.105, 0xe9ffff, LOOK.lamp, 9, along)
    b.cyl(.103, .018, .33, 0, 0, -.385, 0x64eeff, LOOK.lamp, 9, along)
    b.cyl(.052, .002, .353, 0, 0, -.611, 0x308dff, LOOK.glow, 7, along)
    for (const d of [-1, 1]) {
      b.cyl(.043, .002, .357, .067 * d, .008 * d, -.328, 0x0085ff, LOOK.glow, 6, { ...along, ry: .143 * d })
    }
  })
  mesh.castShadow = mesh.receiveShadow = false
  return mesh
}
