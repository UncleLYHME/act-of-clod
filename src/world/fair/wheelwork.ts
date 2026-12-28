import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { Batch, fine } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import { notice } from '../../gfx/signs.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { AXLE, SPACING, WHEEL } from './revolution.ts'

export const IVORY = 0xffedd1, RED = 0xce293d, OCEAN = 0x13567b, GOLD = 0xf7af32
const INK = 0x152d46, IRON = 0x516578, BULB = 0xffdc85
const { PI, sin, cos, hypot, atan2 } = Math
const { z, radius, pods } = WHEEL
const SPAN = 1.526, RIM = radius - .18, INNER = RIM - .602
const tube: Look = [.23, .04, .86, 0]
const facing = { rx: PI / 2 }

function beam(b: Batch, z: number, x1: number, y1: number, x2: number, y2: number,
  width: number, d: number, color: number, look: Look = LOOK.paint): void {
  b.box(hypot(x2 - x1, y2 - y1) + width * .4, width, d, (x1 + x2) * .5, (y1 + y2) * .5,
    z, color, look, 0, { rz: atan2(y2 - y1, x2 - x1) })
}

function truss(b: Batch, steel: Batch, z: number): void {
  const side = Math.sign(z)
  for (const r of [RIM, INNER]) b.ring(r, .081, 0, 0, z, r === RIM ? 0xff304e : 0x53d3ee, tube, {}, 96)
  for (let i = 0; i < pods; i++) {
    const a = i * SPACING, x = sin(a), y = -cos(a)
    const bar = (from: number, t: number, to: number, u: number, w: number, color: number, k = 0) => {
      const x1 = from * sin(t), y1 = -from * cos(t), x2 = to * sin(u), y2 = -to * cos(u)
      beam(b, z + k * side, x1, y1, x2, y2, w, w, color)
      // Behind the lamps the same slender beams can catch a flying
      // limb. Keep the open wedges between spokes clear.
      beam(steel, z + k * side, x1, y1, x2, y2, w, w, color)
    }
    // Fork the spokes either side of the windows. The view through
    // the centre of the car stays open even at top dead centre.
    for (const e of [-1, 1]) {
      bar(1.085, a + e * .242, INNER, a + e * .118, .085, RED)
      beam(b, z + .062 * side, 1.28 * sin(a + e * .242), -1.28 * cos(a + e * .242),
        (INNER - .108) * sin(a + e * .118), -(INNER - .108) * cos(a + e * .118), .052, .042,
        i % 2 ? 0xff5b48 : 0xffaf3c, tube)
      bar(INNER, a + e * .047, radius, a, .093, IVORY)
      bar(1.04, a - e * 1.1, INNER, a + e * .159, .036, IRON, .053)
    }
    for (let j = 0; j < 6; j++) {
      const q = SPACING / 6, u = a + j * q
      bar(j % 2 ? INNER : RIM, u, j % 2 ? RIM : INNER, u + q, .068, j % 2 ? RED : IVORY, .014)
      if (j % 2 === 0) bar(INNER, u, RIM, u, .073, OCEAN, -.048)
      b.gem(.099, 0, RIM * sin(u), -RIM * cos(u), z + side * .133, BULB, LOOK.glow)
    }
    // The bearing sockets belong to the rim. The loose pin clears
    // both cheeks and cannot get wedged between the moving forks.
    b.cyl(.138, .138, .116, radius * x, radius * y, z - .155 * side, INK, LOOK.metal, 10, facing)
    b.cyl(.29, .29, .309, radius * x, radius * y, z, OCEAN, LOOK.gloss, 10, facing)
    b.cyl(.17, .17, .101, radius * x, radius * y, z + .162 * side, GOLD, LOOK.metal, 9, facing)
    b.gem(.108, 1, radius * x, radius * y, z + .214 * side, BULB, LOOK.lamp)
  }
}

/** Twin rims turn about a stationary bearing. A strand of bright bulbs
 * runs over a dimmer row on the perimeter without needing point lights. */
export class Wheelwork {
  readonly rotor = new THREE.Group()
  private readonly chase: THREE.Mesh
  private readonly spokes: Thing
  private readonly axis = new THREE.Vector3(0, 0, 1)
  private readonly swivel = new THREE.Quaternion()

  constructor(s: Site) {
    const g = this.rotor, bulbs = new Batch(), rim = new Batch(), steel = new Batch(), shapes: Shape[] = []
    g.position.set(0, AXLE, z)
    for (const e of [-1, 1]) {
      const at = e * SPAN
      fine(() => truss(rim, steel, at))
      for (const r of [RIM, INNER]) {
        shapes.push({ kind: 'mesh', geometry: new THREE.TorusGeometry(r, .095, 5, 72).translate(0, AXLE, at) })
      }
      for (let i = 0; i < pods; i++) {
        for (let j = 0; j < 3; j++) {
          const a = SPACING * i + j * TAU / 72
          bulbs.gem(.178 - j * .019, 1, sin(a) * RIM, -cos(a) * RIM, at + .15 * e,
            j === 0 ? 0xfff3be : 0xff8525, LOOK.lamp)
        }
      }
    }
    this.chase = bulbs.mesh(false)
    g.add(rim.mesh(), this.chase)
    s.scene.add(g)
    bearings(s, shapes)
    // The axle is anchored to the ground, even in an explosion. Drive
    // its spokes kinematically so a hit picks up the local rim velocity.
    this.spokes = s.add({
      name: 'Skywheel spokes', nature: 'fixed', at: [0, AXLE, z], mass: 2300,
      cover: 'street', value: 720, shapes: [{ kind: 'mesh', geometry: steel.bake() }],
    })
    this.reset()
  }

  reset(): void {
    this.spokes.stand(this.spokes.home.p)
    this.turn(0)
  }

  turn(angle: number): void {
    this.spokes.body.setNextKinematicRotation(this.swivel.setFromAxisAngle(this.axis, angle))
  }

  draw(angle: number, time: number): void {
    this.rotor.rotation.z = angle
    this.chase.rotation.z = Math.floor(time * 6 % 6) * TAU / 72
  }
}

/** Riveted A frames, concrete feet and the hub enamel. */
function bearings(s: Site, shapes: Shape[]): void {
  const b = new Batch(), g = new THREE.Group()
  b.cyl(.74, .74, 5.72, 0, AXLE, 0, IRON, LOOK.metal, 28, facing)
  shapes.push({ kind: 'post', r: 1.337, axis: 'z', h: 5.95, at: [0, AXLE, 0] })
  for (const e of [-1, 1]) {
    const at = 2.324 * e
    for (const side of [-1, 1]) {
      const x = side * 7.61
      b.box(2.23, .93, 1.75, x, .465, at, 0x817d74, LOOK.paving, .039)
      b.box(2.35, .167, 1.83, x, .968, at, INK, LOOK.paint, .039)
      shapes.push({ kind: 'box', half: [1.16, .52, .93], at: [x, .52, at] })
      const points = []
      for (const u of [-1, 1]) {
        beam(b, at, x + u * .679, 1, u * .261, AXLE, .212, .53, OCEAN)
        beam(b, at + .27 * e, x + u * .679, .977, u * .261, AXLE, .102, .041, IVORY)
        for (const v of [-1, 1]) {
          points.push(new THREE.Vector3(x + u * .749, 1, at + v * .267), new THREE.Vector3(u * .34, AXLE, at + v * .267))
        }
      }
      shapes.push({ kind: 'hull', points })
      for (let j = 0; j < 15; j++) {
        const t = j / 15, q = (j + 1) / 15, d = j % 2 ? 1 : -1
        const x1 = x * (1 - t) + d * (.679 - .418 * t), y1 = 1 + t * (AXLE - 1)
        const x2 = x * (1 - q) - d * (.679 - .418 * q), y2 = 1 + q * (AXLE - 1)
        beam(b, at, x1, y1, x2, y2, .119, .32, OCEAN)
        b.gem(.09, 1, x1, y1, at + e * .312, BULB, tube)
      }
    }
    const hub = e * 2.84
    b.cyl(1.76, 1.76, .49, 0, AXLE, hub, OCEAN, LOOK.gloss, 42, facing)
    b.cyl(1.503, 1.503, .095, 0, AXLE, hub + e * .265, RED, LOOK.gloss, 42, facing)
    b.ring(1.53, .057, 0, AXLE, hub + e * .317, GOLD, LOOK.gloss, {}, 40)
    for (let j = 0; j < 21; j++) {
      const a = j * TAU / 21
      b.gem(.092, 1, sin(a) * 1.64, AXLE + cos(a) * 1.64, hub + e * .241, BULB, LOOK.lamp)
    }
    for (let j = 0; j < 5; j++) {
      const a = TAU * j / 5
      beam(b, hub + .329 * e, 1.322 * sin(a), AXLE + 1.322 * cos(a),
        1.322 * sin(a + TAU * .4), AXLE + 1.322 * cos(a + TAU * .4), .138, .08, IVORY, LOOK.lamp)
    }
    b.box(7.32, 1.326, .273, 0, AXLE - 2.7, hub, OCEAN, LOOK.gloss, .115)
    const name = notice(['SKYWHEEL'], 6.98, 1.127, { bg: '#12496a', ink: '#fff2be', border: '#ffb549', backlit: true, res: 81 }).face()
    name.position.set(0, AXLE - 2.7, hub + .143 * e)
    name.rotation.y = e < 0 ? PI : 0
    g.add(name)
    shapes.push({ kind: 'box', half: [3.66, .666, .14], at: [0, AXLE - 2.7, hub] })
  }
  g.add(b.mesh())
  s.add({ name: 'Skywheel', at: [0, 0, z], object: g, nature: 'fixed', cover: 'street', value: 3100, shapes })
}
