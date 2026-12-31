import * as THREE from 'three'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { Net } from './net.ts'
import type { Site } from './context.ts'

/** The five-a-side pitch fits between the back of Town Hall and the north road. */
export const FIELD = { z: -129, length: 16, width: 9, post: 2.6, bar: 2.4, radius: .17, tube: .07 }
const { radius, length, post, bar, tube } = FIELD
export const SCHOOL_FIELD = { x: 904, z: -97 }
const HOME = { x: 0, z: FIELD.z }

/** The balls only stay in play within 26 m of their own centre. */
export function pitchAt<T>(town: { pitch: T; schoolPitch?: T }, p: { x: number }): T {
  return p.x > SCHOOL_FIELD.x / 2 && town.schoolPitch ? town.schoolPitch : town.pitch
}

export function aimPitch<T extends { aim(yaw?: number): void }>(town: { pitch: T; schoolPitch?: T }, p: { x: number }, yaw?: number) {
  const match = pitchAt(town, p)
  town.pitch.aim(match === town.pitch ? yaw : undefined)
  town.schoolPitch?.aim(match === town.schoolPitch ? yaw : undefined)
}

/** A goal only when the whole ball has gone through the mouth, from the
 * field side. Interpolate at the line even on a very hard shot. */
export function crossed(a: THREE.Vector3, b: THREE.Vector3, centre = HOME): -1 | 0 | 1 {
  const side = b.x > centre.x ? 1 : -1, line = centre.x + side * (length + radius)
  if ((b.x - line) * side < 0 || (a.x - line) * side >= 0) return 0
  const t = (line - a.x) / (b.x - a.x)
  const y = a.y + t * (b.y - a.y), z = a.z + t * (b.z - a.z) - centre.z
  return Math.abs(z) + radius < post - tube && y >= 0 && y + radius < bar - tube ? side : 0
}

/** Twelve stitched pentagons on an ivory ball. Their centres are the
 * vertices of an icosahedron. The seams join at the thirds of each edge. */
function leather(b: Batch): void {
  const skin = new THREE.IcosahedronGeometry(radius, 4)
  skin.computeVertexNormals()
  b.put(skin, 0xfff8e3, LOOK.gloss)
  const v = new THREE.IcosahedronGeometry(1, 0).getAttribute('position')
  const edges = new Set<string>(), ink = 0x24253a
  const seam = (a: THREE.Vector3, c: THREE.Vector3) => {
    const id = a.clone().add(c).toArray().map(n => Math.round(n * 100)).join()
    if (edges.has(id)) return
    edges.add(id)
    b.pipe([a.toArray(), a.clone().add(c).setLength(radius + .001).toArray(), c.toArray()], .002, ink, LOOK.matte, 4)
  }
  const patches: number[] = []
  for (let i = 0; i < v.count; i += 3) {
    const p = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(v, i + j))
    for (let j = 0; j < 3; j++) {
      const a = p[j]!, c = p[(j + 1) % 3]!, d = p[(j + 2) % 3]!
      const point = (dir: THREE.Vector3) => dir.clone().normalize().multiplyScalar(radius + .002)
      const u = point(a.clone().lerp(c, 1 / 3)), w = point(a.clone().lerp(d, 1 / 3))
      seam(u, point(a.clone().lerp(c, 2 / 3)))
      // Subdivide twice so the patches sit on the ball instead of cutting through it.
      const fill = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, n: number): void => {
        if (!n) { patches.push(...x.toArray(), ...y.toArray(), ...z.toArray()); return }
        const xy = point(x.clone().add(y)), xz = point(x.clone().add(z)), yz = point(y.clone().add(z))
        fill(x, xy, xz, n - 1); fill(xy, y, yz, n - 1); fill(xz, yz, z, n - 1); fill(xy, yz, xz, n - 1)
      }
      fill(point(a), u, w, 2)
    }
  }
  const top = new THREE.BufferGeometry()
  top.setAttribute('position', new THREE.Float32BufferAttribute(patches, 3))
  top.computeVertexNormals()
  b.put(top, ink, LOOK.rubber)
}

export function football(s: Site, centre = HOME): Thing {
  const ball = s.add({ name: 'Match ball', cover: 'street', value: 260, nature: 'loose', wilful: true,
    at: [centre.x, radius + .004, centre.z], mass: .56, friction: .5, bounce: .66, damping: .79,
    footprint: { patches: [{ at: [0, 0, 0], rest: radius, diameter: 4 * radius }] },
    shapes: [{ kind: 'ball', r: radius }], object: prototype('match-ball', leather) })
  ball.body.enableCcd(true)
  return ball
}

const WHITE = 0xfff9e4

/** Real posts, crossbar and a pocket deep enough to catch a shot. */
export function goal(s: Site, side: number, centre = HOME): { frame: Thing; net: Net } {
  const goal = new THREE.Group(), h = bar / 2, depth = 1.68
  const net = new Net(post * 2, bar, depth)
  const metal = new Batch().cyl(tube, tube, post * 2 + .14, 0, h, 0, WHITE, LOOK.gloss, 12, { rz: Math.PI / 2 })
  for (const e of [-1, 1]) {
    const x = e * post
    metal.cyl(tube, tube, bar, x, 0, 0, WHITE, LOOK.gloss, 12)
    metal.box(.075, .075, depth, x, -h + .045, -depth / 2, WHITE, LOOK.paint, 0)
    metal.box(.064, bar, .064, x, 0, -depth, WHITE, LOOK.paint, 0)
    metal.box(.064, .064, depth, x, h, -depth / 2, WHITE, LOOK.paint, 0)
  }
  goal.add(metal.mesh(), net.mesh)
  const frame = s.add({ name: 'Goalposts', cover: 'street', value: 420, nature: 'bolted', at: [centre.x + side * length, h, centre.z],
    ry: -side * Math.PI / 2, mass: 32, grip: 85, object: goal, onKnock: t => s.sound.play('twang', { at: t.home.p }),
    shapes: [
      { kind: 'post', r: tube, h: bar, at: [-post, 0, 0] }, { kind: 'post', r: tube, h: bar, at: [post, 0, 0] },
      { kind: 'post', r: tube, h: 2 * post, at: [0, h, 0], axis: 'x' },
      { kind: 'box', half: [post, h, .032], at: [0, 0, -depth] },
      { kind: 'box', half: [post, .024, depth / 2], at: [0, h, -depth / 2] },
      { kind: 'box', half: [.024, h, depth / 2], at: [-post, 0, -depth / 2] },
      { kind: 'box', half: [.024, h, depth / 2], at: [post, 0, -depth / 2] },
    ] })
  return { frame, net }
}
