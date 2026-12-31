import * as THREE from 'three'
import type { FreeEnd } from './breakaway.ts'
import { Batch, prototype } from '../../gfx/batch.ts'
import { LOOK, surface } from '../../gfx/surface.ts'

export const LENGTH = 5.6
const DARK = 0x202337, GREEN = 0x198064, BRASS = 0xf4b536, STEEL = 0xc2cccc
const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), dir = new THREE.Vector3()
const end = new THREE.Vector3(), centre = new THREE.Vector3(), scale = new THREE.Vector3()
const q = new THREE.Quaternion(), matrix = new THREE.Matrix4()
const SPANS = 20

/** Grip at the origin, spout along -Z. The brass swivel is the first
 * link of the hose, so the rubber follows the wrist round a corner. */
export function nozzle(): THREE.Mesh {
  return prototype('fuel nozzle', b => {
    b.pipe([[0, .102, -.074], [0, .143, -.194], [0, .143, -.356]], .025, STEEL, LOOK.metal, 10)
    b.cyl(.037, .037, .027, 0, .143, -.262, DARK, LOOK.rubber, 10, { rx: Math.PI / 2 })
    b.box(.123, .13, .23, 0, .102, -.055, GREEN, LOOK.gloss, .051, { rx: .19 })
      .box(.126, .042, .164, 0, .1, -.046, BRASS, LOOK.paint, .017, { rx: .19 })
      .cyl(.04, .041, .227, 0, -.015, 0, DARK, LOOK.rubber, 10, { rx: -.38 })
      .cyl(.047, .043, .08, 0, -.137, .049, BRASS, LOOK.metal, 10, { rx: -.38 })
    b.pipe([[0, .06, -.13], [0, -.092, -.072], [0, -.115, .044]], .02, GREEN, LOOK.gloss, 8)
      .box(.045, .114, .019, 0, -.002, -.055, STEEL, LOOK.metal, .008, { rx: -.26 })
  })
}

/** All four hoses use one draw. The reel takes up slack as the line
 * stretches. The idle loop hangs clear of the base and the pavement. */
export class Hoses extends THREE.InstancedMesh {
  constructor() {
    const rubber = new Batch().cyl(.03, .03, 1, 0, 0, 0, DARK, LOOK.rubber, 8)
    super(rubber.bake(), surface(), 4 * SPANS)
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.castShadow = this.receiveShadow = true
  }

  span(start: THREE.Vector3, handle: THREE.Mesh, side: number, paving: number, loose?: FreeEnd): void {
    if (loose) end.copy(loose.tip)
    else end.set(0, -.17, .064).applyQuaternion(handle.quaternion).add(handle.position)
    const distance = start.distanceTo(end)
    const low = paving + .023
    const droop = Math.min(1, Math.sqrt(Math.max(0, LENGTH - distance)) * .56)
    const bow = side * (.11 + .21 * (1 - THREE.MathUtils.smoothstep(distance, .4, 2)))
    a.copy(start)
    for (let i = 1; i <= SPANS; i++) {
      const t = i / SPANS, loop = 4 * t * (1 - t)
      b.lerpVectors(start, end, t)
      if (loose) {
        // Hermite curve from the reel to the direction of the jet.
        const inwards = t * (1 - t) ** 2, outwards = t * t * (t - 1)
        b.lerpVectors(start, end, t * t * (3 - 2 * t))
        b.x += side * inwards * 3
        b.y -= inwards * 4.26
        b.addScaledVector(loose.velocity, outwards * .39)
        b.y = Math.max(low, b.y)
      } else {
        b.y = Math.max(low, b.y - droop * loop)
        b.x += bow * loop * droop
        b.z += .12 * Math.sin(t * 2 * Math.PI) * droop
      }
      dir.subVectors(b, a)
      const length = dir.length()
      q.setFromUnitVectors(up, dir.normalize())
      this.setMatrixAt(this.count++, matrix.compose(centre.lerpVectors(a, b, .5), q, scale.set(1, length + .009, 1)))
      a.copy(b)
    }
  }
}
