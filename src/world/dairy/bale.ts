import * as THREE from 'three'
import { clamp, makeRng, TAU } from '../../core/math.ts'
import { prototype, type Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Spot } from '../props.ts'

const HAY = [0xeed390, 0xc8b475, 0xffe6a9, 0xb6b167, 0xd1a55f] as const
const FLAT = { rz: -Math.PI / 2 }, AXLE = { ry: Math.PI / 2 }
const { sin, cos } = Math

/** Loose ends fray around the cut and a few stalks slip out of the
 * binding. Small tapered strips grow out of the surface at both ends. */
function straw(b: Batch): void {
  const r = makeRng(311)
  for (const tint of HAY) {
    const p: number[] = [], triangles: number[] = []
    for (let i = 0; i < 116; i++) {
      const angle = r() * TAU, length = r.range(.065, .227), w = r.range(.0026, .006)
      const side = r() > .5 ? 1 : -1
      const wall = i % 2 === 0
      const rad = wall ? .75 : i % 3 ? r.range(.088, .71) : r.range(.655, .723)
      const x = wall ? r.range(-.588, .588) : .65 * side
      const curl = r.range(-.1, .1), lift = i % 9 ? r.range(.003, .011) : r.range(.013, .032)
      const start = p.length / 3
      for (const f of [0, .46, 1]) {
        const a = angle + f * length / rad, flare = f === 0 ? -.052 : f === 1 ? lift * .62 : lift
        for (const e of [-1, 1]) {
          const delta = e * w * (1 - .82 * f) + curl * f
          const u = x + (wall ? delta : flare * side)
          const d = rad + (wall ? flare : delta)
          p.push(u, cos(a) * d, sin(a) * d)
        }
      }
      for (const j of [start, start + 2]) {
        triangles.push(j, j + 2, j + 1, j + 2, j + 3, j + 1)
        triangles.push(j + 1, j + 2, j, j + 1, j + 3, j + 2)
      }
    }
    const strip = new THREE.BufferGeometry()
    strip.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    strip.setIndex(triangles)
    // Use the direction of the bundle to shade loose ends too. A straw
    // lit like a thin mirror will flash every half-turn.
    const n = p.slice()
    for (let j = 0; j < n.length; j += 3) n[j] = Math.abs(n[j]!) > .615 ? Math.sign(n[j]!) : 0
    strip.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
    b.put(strip, tint, LOOK.matte)
  }
}

function binding(b: Batch): void {
  const section = [[0,-.613],[.129,-.642],[.403,-.647],[.67,-.65],[.724,-.642],[.754,-.594],
    [.752,-.449],[.736,-.407],[.749,-.363],[.754,-.17],[.746,.141],[.755,.363],
    [.736,.407],[.748,.448],[.754,.598],[.724,.642],[.669,.65],[.366,.649],[.178,.645],[0,.614]]
  // The trapped band stays round. Outside it, the loose end of the
  // roll splays out in little bunches. Match up the vertices at 0/2π.
  const roll = new THREE.LatheGeometry(section.map(([r, h]) => new THREE.Vector2(r, h)), 40)
  const v = roll.getAttribute('position')
  for (let i = 0; i < v.count; ++i) {
    const angle = Math.atan2(v.getX(i), v.getZ(i))
    const x = v.getY(i), edge = clamp((Math.abs(x) - .46) * 6)
    const flare = edge * Math.hypot(v.getX(i), v.getZ(i)) * (.022 * sin(11 * angle + x) + .017 * cos(5 * angle))
    const d = 1 + flare
    v.setXYZ(i, v.getX(i) * d, x + flare * sin(7 * angle + x), v.getZ(i) * d)
  }
  b.put(roll, 0xe8ce82, LOOK.straw, 0, 0, 0, FLAT)
  straw(b)
  for (const side of [-1, 1]) {
    const x = .407 * side
    b.ring(.745,.011,x,0,0,0x684e33,LOOK.matte,AXLE,40)
    b.ring(.749,.008,x,0,0,0x9fc4a2,LOOK.matte,AXLE,40)
    b.ball(.022,x,.75,0,0x678478,LOOK.matte,{s:[1.5,.75,1.25]})
    b.pipe([[x,.75,0],[x-.031,.755,.064],[x-.066,.743,.169]],.007,0x6a9077,LOOK.matte,5)
  }
}

export function hay(s: Site, [x, z]: Spot): void {
  let last = -1
  function scatter(at: THREE.Vector3, k: number) {
    if (s.time - last < .109) return
    last = s.time
    s.sound.play('chaff', { at, k })
    s.particles.burst('leaf', at, { n: Math.round(4 + k * 11), speed: .8 + k, size: .04,
      color: HAY, spread: .105, life: .639, push: { x: 0, y: .76, z: 0 } })
    if (k > .58) s.particles.burst('puff', at, { n: 5, speed: .67, size: .104, spread: .145, life: .62, color: 0xf3d8a1 })
  }
  const bale: Thing = s.add({
    // The bottom is pressed into the turf until a sideways shove sets
    // it rolling. A pair of feet on top should not provide that shove.
    name: 'Hay, round', cover: 'food', value: 190, nature: 'bolted', at: [x,.75,z], ry: s.rng() * 3,
    mass: 126, grip: 27, handImpulse: 2.95, bounce: .23, friction: .83, damping: 1.04,
    shapes: [{ kind: 'post', r: .75, h: 1.3, axis: 'x' }],
    // Along the axle, so the shade rolls with the cylinder at any angle.
    footprint: { patches: [-.47, 0, .47].map(u => ({ at: [u, 0, 0] as const, rest: .75, diameter: 1.58, strength: .85 })) },
    debris: { bit: 'crumb', color: HAY, n: 16 }, object: prototype('hay', binding),
    onSmack: (_, { at }) => scatter(at, .88),
    onStrike: (t, { at, by, v, speed }) => {
      // The same contact is reported from both sides.
      if (by?.name === t.name && by.id < t.id) return 0
      // Use the bumper, wall or ground where it meets the roll. For a
      // limb or blast, pick the surface facing the source.
      const roll = t.colliders[0]!
      let hit
      if (by) for (const part of by.colliders) {
        hit = roll.contactCollider(part, .13)?.point1
        if (hit) break
      }
      // Blasts supply the centre of the bale and an outward velocity.
      // Trace back up the incoming direction before finding the surface.
      const blast = !by && at.distanceToSquared(t.body.translation() as THREE.Vector3) < 1e-8
      const source = blast ? at.clone().addScaledVector(v.clone().normalize(), -2) : at
      hit ??= roll.projectPoint(source, false)?.point
      if (hit) scatter(new THREE.Vector3(hit.x, hit.y, hit.z), clamp(speed / 9, .38, 1))
      return 0
    },
    onLand: (p, speed) => {
      if (speed < 1) return
      const hit = bale.colliders[0]!.projectPoint(p, false)?.point
      if (hit) scatter(new THREE.Vector3(hit.x, hit.y, hit.z), clamp(speed / 12, .24, .72))
    },
    onTread: (p, k) => scatter(p, .64 * k),
    onReset: () => { last = -1 },
  })
}
