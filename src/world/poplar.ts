import * as THREE from 'three'
import { makeRng, TAU } from '../core/math.ts'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape } from '../physics/thing.ts'
import { Wood } from './branches.ts'
import { type Crown, foliageMesh, layers, leaflet } from './canopy.ts'

const { cos, sin } = Math
const spray = leaflet(), heart = new THREE.IcosahedronGeometry(1, 0)
const foliage = new Map<string, Crown>()
const height = (kind: number): number => [8.72, 7.3, 6.86, 7.96][kind] ?? 8

/** A central leader and steep forks, closer together near the tip.
 * The hull, bare stems, clumps of foliage and snow share the same buds. */
function buds(kind: number, visit: (i: number, bud: THREE.Vector3, width: number, rise: number, angle: number) => void): void {
  const r = makeRng(31 + kind * 831), h = height(kind)
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, angle = 2.4 * i + r.range(-.28, .28)
    const y = i === 24 ? h - .51 : .44 + (h - 1.44) * t + r.range(-.21, .17)
    const side = (1 - t ** 2.3) * (.71 + .23 * sin(t * 5)) * r.range(.82, 1.08)
    const x = side * sin(angle) + .151 * sin(t * 4 + kind), z = side * cos(angle) + .175 * sin(t * 6 + kind)
    const width = (.52 + .26 * sin(t * 3.84)) * r.range(.84, 1.07)
    visit(i, new THREE.Vector3(x, y, z), width, width + .31 + r() * .32, angle)
  }
}

function forks(b: Batch, kind: number, snow?: number): void {
  const wood = new Wood(), h = height(kind)
  if (!snow) {
    const spine = Array.from({ length: 9 }, (_, i) =>
      new THREE.Vector3(.112 * sin(i * .49 + kind), (h + .3) * i / 8 - .47, .12 * sin(i * .73 + kind)))
    wood.grow(spine, [.17, .152, .126, .103, .086, .061, .043, .027, 0], 7)
  }
  buds(kind, (i, twig, _, dy, a) => {
    const at = new THREE.Vector3(0, Math.max(-.53, twig.y - dy * 1.77), 0)
    const heel = at.clone().lerp(twig, .36).add(new THREE.Vector3(sin(a) * .17, -.135, cos(a) * .17))
    const tip = twig.clone().add(new THREE.Vector3(.057 * sin(a), .64 * dy, .065 * cos(a)))
    wood.grow([at, heel, twig, tip], [.069, .052, .028, 0], 5, !!snow)
    if (!snow) for (const side of [-1, 1]) {
      const turn = a + side * 1.41 + .25 * cos(i)
      const end = heel.clone().lerp(twig, .81).add(new THREE.Vector3(sin(turn) * .37, .061, cos(turn) * .37))
      const up = end.clone().add(new THREE.Vector3(.134 * sin(turn), .53 * dy, .134 * cos(turn)))
      wood.grow([heel, end, up], [.025, .018, 0], 3)
    }
  })
  b.put(wood.geometry(), snow ?? 0x66453a, snow ? LOOK.matte : LOOK.wood)
}

/** Thin the same fans at a distance, keeping the outline of each fork.
 * Leaves lean out from the centre and get lighter above the canopy. */
function column(base: number, kind: number): THREE.Mesh {
  const key = `${base}-${kind}`, known = foliage.get(key)
  if (known) return foliageMesh(known)
  const fine = new Batch(), mid = new Batch(), far = new Batch(), last = new Batch()
  const core = [new Batch(), new Batch(), new Batch(), new Batch()] as const
  const r = makeRng(88657 + kind)
  buds(kind, (i, p, dx, dy, a) => {
    const green = new THREE.Color(base).offsetHSL(.023 * sin(i * .68), -.05, 0).multiplyScalar(.78 + .017 * i)
    for (const [batch, scale, tint] of [[core[0], .82, .61], [core[1], .87, .68], [core[2], .95, .77], [core[3], 1.03, .87]] as const) {
      batch.put(heart, green.clone().multiplyScalar(tint), LOOK.matte, p.x, p.y, p.z,
        { s: [dx * scale, dy * scale, dx * scale], rx: .13 * cos(a), ry: a, rz: -.15 * sin(a) })
    }
    for (let j = 0; j < 27; j++) {
      const u = (j + .5) / 27, angle = 2.4 * j + a
      const radius = dx * (.3 + .46 * sin(u * Math.PI)) * r.range(.87, 1.14)
      const x = p.x + sin(angle) * radius, y = p.y + dy * (u - .55) * 1.46, z = p.z + cos(angle) * radius
      const tone = green.clone().multiplyScalar(.6 + .75 * u + .21 * r())
      const length = r.range(.21, .41) * (.55 + dx), lean = r.range(-1.13, .19) - .34 * u
      for (let k = -1; k < 2; k++) {
        const turn = { ry: angle + .81 * k, rx: lean + .23 * k, rz: r.range(-.18, .18) - .34 * k }
        const tint = tone.clone().multiplyScalar(r.range(.8, 1.24))
        fine.put(spray, tint, LOOK.matte, x, y, z, { ...turn, s: length })
        if (k) continue
        mid.put(spray, tint, LOOK.matte, x, y, z, { ...turn, s: length * 1.34 })
        if (j % 3 === 1) far.put(spray, tint, LOOK.matte, x, y, z, { ...turn, s: length * 1.41 })
        if (j % 9 === 1) last.put(spray, tint, LOOK.matte, x, y, z, { ...turn, s: length * 1.46 })
      }
    }
  })
  const geo = { sprays: layers(fine, mid, far, last), core: layers(...core) }
  foliage.set(key, geo)
  return foliageMesh(geo)
}

export function poplar(kind: number, snow: number) {
  const points: THREE.Vector3[] = []
  buds(kind, (_, p, dx, dy) => {
    for (let j = 0; j < 6; j++) {
      const a = j * TAU / 6
      points.push(new THREE.Vector3(p.x + sin(a) * dx, p.y, p.z + cos(a) * dx))
    }
    points.push(p.clone().setY(p.y + dy), p.clone().setY(p.y - .67 * dy))
  })
  return {
    shape: { kind: 'hull', points } as Shape,
    crown: (base: number) => column(base, kind),
    wood: (ice?: number) => prototype(`poplar-wood-${kind}-${ice}`, b => forks(b, kind, ice)),
    caps: prototype('poplar-frost-' + kind, b => buds(kind, (_, p, dx, dy, a) => {
      b.put(heart, snow, LOOK.matte, p.x, p.y + dy * .68, p.z, { s: [dx * .88, dy * .39, dx * .98], ry: a })
    })),
  }
}
