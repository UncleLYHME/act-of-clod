import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { MILL } from './smock.ts'

const PINE = 0xbd7342, RED = 0xb9362a, IVORY = 0xffefc7, CHAR = 0x433033
const axle = { rx: Math.PI / 2 }, forward = new THREE.Vector3(0, 0, 1)
const { x, z, tilt, hub, spindle } = MILL
const yaw = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, Math.PI, 0, 'YXZ'))

/** One twisted sailcloth panel. The trailing edge bellies out between
 * the ribs, and the last two ladder bays are open to the wind. */
function canvas(reverse: boolean): THREE.BufferGeometry {
  const plane = new THREE.PlaneGeometry(1, 1, 4, 12)
  const p = plane.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + .5, v = p.getY(i) + .5
    p.setXYZ(i, .063 + 1.17 * u, 2.612 + 6.011 * v,
      .073 + (.269 - .181 * v) * u + .063 * Math.sin(u * Math.PI))
  }
  if (reverse) {
    const index = plane.index!
    for (let i = 0; i < index.count; i += 3) {
      const first = index.getX(i)
      index.setX(i, index.getX(i + 2))
      index.setX(i + 2, first)
    }
  }
  plane.computeVertexNormals()
  return plane
}

function rotor(s: Site): Thing {
  const b = new Batch(), cloth = canvas(false), back = canvas(true), shapes: Shape[] = []
  const trailing = new THREE.BoxGeometry(.101, 7.398, .119).rotateX(-.03)
  const ribs = Array.from({ length: 13 }, (_, j) => {
    const y = 2.508 + .602 * j, pitch = .204 - .024 * (y - 2.612)
    const rib = new THREE.BoxGeometry(1.727 * Math.hypot(1, pitch), .079, .086).rotateY(-Math.atan(pitch))
    return { y, rib, height: .041 + pitch * .447 }
  })
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, turn = { rz: a }
    const u = Math.cos(a), v = Math.sin(a)
    const spar = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
      b.box(w, h, d, u * x - v * y, u * y + v * x, z, c, LOOK.wood, 0, turn)
    spar(.239, 9.915, .226, 0, 4.954, 0, RED)
    spar(.257, 1.16, .251, 0, .99, 0, CHAR)
    spar(.094, 7.386, .103, -.328, 6.134, .039, IVORY)
    b.put(trailing, RED, LOOK.wood, u * 1.248 - v * 6.134, u * 6.134 + v * 1.248, .21, turn)
    for (const [j, { y, rib, height }] of ribs.entries()) {
      b.put(rib, j % 2 ? PINE : RED, LOOK.wood, u * .447 - v * y, u * y + v * .447, height, turn)
      spar(.271, .112, .262, 0, y, 0, IVORY)
    }
    b.put(cloth, IVORY, LOOK.matte, 0, 0, 0, turn)
    // Two opposing faces keep the woven fabric visible from the yard.
    b.put(back, 0xd8c296, LOOK.matte, 0, 0, -.018, turn)
    const points: THREE.Vector3[] = []
    for (const x of [-.362, 1.29]) for (const y of [2.49, 9.83]) for (const z of [-.041, .247]) {
      points.push(new THREE.Vector3(u * x - v * y, v * x + u * y, z))
    }
    shapes.push({ kind: 'hull', points })
  }
  b.cyl(.316, .421, 3.481, 0, 0, -1.56, CHAR, LOOK.wood, 14, axle)
    .cyl(.617, .637, .498, 0, 0, 0, RED, LOOK.paint, 16, axle)
    .cyl(.52, .52, .068, 0, 0, .258, IVORY, LOOK.gloss, 16, axle)
    .ball(.324, 0, 0, .226, 0xe7a72b, LOOK.metal)
  for (let i = 0; i < 8; i++) b.cyl(.038, .038, .045, .425 * Math.sin(i * .7854), .425 * Math.cos(i * .7854), .309, CHAR, LOOK.metal, 7, axle)
  shapes.push({ kind: 'post', r: .349, h: 3.536, axis: 'z', at: [0, 0, -1.4] },
    { kind: 'box', half: [.117, 2.55, .115] }, { kind: 'box', half: [2.55, .117, .115] })
  return s.add({ name: 'Windmill sails', at: [x, spindle, z - hub], nature: 'moved', grip: Infinity, wilful: true,
    cover: 'building', mass: 450, value: 460, shapes, object: b.mesh() })
}

export class Sails {
  readonly body: Thing
  private readonly q = new THREE.Quaternion()
  angle = .644
  speed = .476
  constructor(s: Site) { this.body = rotor(s) }

  reset(): void {
    this.angle = .644
    this.speed = .476
    this.q.setFromAxisAngle(forward, this.angle).premultiply(yaw)
    this.body.body.setRotation(this.q, true)
    this.body.body.setNextKinematicRotation(this.q)
    this.body.sync()
  }

  step(h: number, time: number, load: number): void {
    if (this.body.state !== 'home') return
    const wind = .58 + .114 * Math.sin(time * .33) + .051 * Math.sin(time * 1.23)
    this.speed += (wind - .195 * load - this.speed) * (1 - Math.exp(-h * 1.6))
    this.angle += h * this.speed
    this.q.setFromAxisAngle(forward, this.angle).premultiply(yaw)
    this.body.body.setNextKinematicRotation(this.q)
  }
}
