import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { Batch, fine } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { DISC } from './spin.ts'
import { MILK, NAVY, RED, SEA, SUN } from './teeter.ts'

const { boss, deck, x, z, radius, line } = DISC
const { sin, cos, PI } = Math
const IRON = 0xa1acb1, BOOT = 0x262d36, flat = { rx: PI / 2 }

/** Rubber safety surfacing. The broken line marks the edge of the
 * plate, the gold line measures the landing, in metres from the hub. */
export function circle(s: Site): void {
  const b = s.scenery
  b.at(x, 0, z, 0, () => {
    const ring = (r: number, width: number, colour: number, a = 0, f = TAU) =>
      b.put(new THREE.RingGeometry(r - width / 2, r + width / 2, f === TAU ? 64 : 4, 1, a, f), colour, LOOK.matte, 0, .01, 0, { rx: -PI / 2 })
    fine(() => {
      b.cyl(DISC.pad - .002, DISC.pad, .031, 0, -.027, 0, NAVY, LOOK.asphalt, 64)
      b.cyl(5.04, 5.04, .031, 0, -.021, 0, 0x398486, LOOK.asphalt, 64)
      b.cyl(line, line, .031, 0, -.014, 0, 0xb95b3b, LOOK.asphalt, 56)
    })
    ring(line, .145, SUN)
    ring(5.045, .064, MILK)
    for (let j = 0; j < 28; ++j) ring(2.53, .084, MILK, j * TAU / 28, .103)
    for (let j = 0; j < 12; j++) b.at(0, 0, 0, j * TAU / 12, () => {
      for (const e of [-1, 1]) {
        b.box(.42, .018, .144, .155 * e, 0, 4.061, MILK, LOOK.matte, 0, { ry: .564 * e })
        b.box(.42, .018, .144, .155 * e, 0, 4.427, SUN, LOOK.matte, 0, { ry: .564 * e })
      }
    })
  })
}

/** The scalloped middle is the pump. The rails are narrow enough
 * to swing a hand through, with a solid post at each end. */
export function rotor() {
  const frame = new THREE.Group(), b = new Batch(), cap = new Batch(), lights = new Batch()
  const shapes: Shape[] = [
    // The shallow rolled edge lets a walking capsule step on from
    // all directions, even between two passing rails.
    { kind: 'hull', points: Array.from({ length: 40 }, (_, i) => {
      const a = i * TAU / 40
      return [new THREE.Vector3(radius * sin(a), deck - DISC.lip, radius * cos(a)),
        new THREE.Vector3((radius - DISC.lip) * sin(a), deck, (radius - DISC.lip) * cos(a))]
    }).flat() },
    { kind: 'post', r: boss, h: 1.167, at: [0, deck + .5835, 0] },
  ]
  fine(() => {
    b.cyl(radius - .161, radius, .164, 0, deck - .104, 0, NAVY, LOOK.metal, 40)
    b.cyl(radius - DISC.lip, radius - .143, .044, 0, deck - .022, 0, SEA, LOOK.paint, 40)
    b.ring(radius - .165, .022, 0, deck - .026, 0, IRON, LOOK.metal, flat, 40)
    b.spin([[.778, deck], [.812, .364], [.767, .552], [.753, 1.125], [.812, 1.201],
      [.824, 1.268], [.739, 1.316], [0, 1.316]], 0, 0, 0, NAVY, LOOK.gloss, 28)
    b.cyl(.803, .803, .078, 0, .467, 0, SUN, LOOK.gloss, 28)
    b.cyl(.786, .799, .136, 0, 1.078, 0, IRON, LOOK.metal, 28)
    cap.spin([[.668, -.091], [.81, -.078], [.85, -.031], [.842, .048],
      [.802, .095], [.644, .122], [.355, .133], [0, .133]], 0, 0, 0, RED, LOOK.gloss, 32)
    cap.ring(.564, .021, 0, .118, 0, MILK, LOOK.paint, flat, 29)
  })
  cap.cyl(.312, .327, .043, 0, .133, 0, SUN, LOOK.metal, 21)
  cap.cyl(.161, .159, .055, 0, .152, 0, NAVY, LOOK.metal, 12)
  cap.cyl(.077, .088, .079, 0, .176, 0, IRON, LOOK.metal, 6)
  for (let j = 0; j < 16; j++) {
    const a = TAU * j / 16
    const sinA = sin(a), cosA = cos(a)
    b.cyl(.034, .041, .021, 2.012 * sinA, deck + .006, 2.012 * cosA, IRON, LOOK.metal, 6)
    b.box(.214, .095, .056, .774 * sinA, .899, .774 * cosA, BOOT, LOOK.rubber, .016, { ry: a })
    lights.box(.177, .062, .04, .79 * sinA, .9, .79 * cosA, 0x81ff85, LOOK.lamp, .017, { ry: a })
    lights.box(.421, .052, .04, (radius - .074) * sinA, deck - .114, (radius - .074) * cosA, 0x81ff85, LOOK.lamp, .012, { ry: a })
    cap.box(.096, .083, .059, .834 * sinA, 0, .834 * cosA, 0xc03324, LOOK.gloss, .014, { ry: a })
    if (j % 4 !== 2) continue
    b.at(0, 0, 0, a, () => {
      b.pipe([[0, deck, .992], [0, 1.036, .992], [0, 1.221, 1.044], [0, 1.282, 1.174],
        [0, 1.282, 1.72], [0, 1.217, 1.856], [0, 1.029, 1.902], [0, deck, 1.902]], .04, IRON, LOOK.metal, 20)
      b.cyl(.058, .058, .553, 0, 1.283, 1.447, RED, LOOK.gloss, 12, flat)
      for (const d of [.992, 1.902]) {
        b.cyl(.079, .121, .09, 0, deck + .047, d, BOOT, LOOK.rubber, 11)
        b.cyl(.055, .055, .085, 0, .871, d, SUN, LOOK.gloss, 9)
        shapes.push({ kind: 'post', r: .05, h: .936, at: [d * sinA, deck + .468, d * cosA] })
      }
      b.box(.057, .018, 1.877, 0, deck + .001, 1.201, MILK, LOOK.matte, 0)
    })
    shapes.push({ kind: 'box', half: [.056, .092, .465], at: [1.447 * sinA, 1.251, 1.447 * cosA], ry: a })
  }
  const handle = cap.mesh(), ready = lights.mesh()
  handle.position.y = 1.31
  frame.add(b.mesh(), handle, ready)
  return { frame, shapes, handle, ready }
}
