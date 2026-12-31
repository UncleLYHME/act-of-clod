import { Group, Vector3 } from 'three'
import { prototype } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import { FEET } from '../../life/actor.ts'
import type { Site } from '../context.ts'
import { DECK, QUAY, SOUTH } from '../harbour/chart.ts'
import { ranks as stops } from '../city/calls.ts'
import { Bay } from '../ices/bays.ts'
import { journey } from './journey.ts'
import { CROSS, LOOP } from '../layout.ts'
import { letter } from '../plates.ts'
import type { Yards } from '../streets/yards.ts'

const INK = 0x192735, AMBER = 0xffbb24, MILK = 0xffefd3
const EDGE = LOOP.half + 1.98
const turn = Math.PI / 2
const MERGE = 12.1, TURN_IN = 4.8

/** Face with the traffic. The pavement is on the passenger side. */
export class Rank extends Bay {
  readonly quay = !this.street && this.z < LOOP.north
  // On the quay cover the old yellow line and the .041 m drain grate.
  readonly asphalt = this.quay ? .047 : .023
  readonly queue = this.pavement(-1.7)
  readonly exit = this.pavement(1.59)

  private pavement(along: number) {
    const point = this.point(this.quay ? 4.92 : 4.07, along)
    return point.setY(FEET + this.ground(point.z))
  }

  /** The last three metres to the ferry are the sloped quay itself. */
  ground(z: number): number {
    if (!this.quay) return .025
    const ramp = (z - SOUTH - QUAY.width) / QUAY.ramp
    return Math.max(this.asphalt, DECK - Math.max(0, ramp) * (DECK + .056))
  }

  private lane(along: number) {
    return this.point(LOOP.lane - (this.quay ? LOOP.north - this.z : EDGE), along)
  }

  /** Join the ring in the direction of travel. Without the intermediate
   * bearings, the shortest path cuts across the inside lane on every bend. */
  private ring(at: { x: number; z: number }): Vector3[] | undefined {
    const from = RANKS[(RANKS.indexOf(this) + RANKS.length - 1) % RANKS.length]!
    const vertical = Math.abs(this.x) > LOOP.x
    const cx = Math.sign(vertical ? this.x : from.x) * (LOOP.x - LOOP.bend)
    const cz = (vertical ? from.z : this.z) < 0 ? LOOP.north + LOOP.bend : LOOP.south - LOOP.bend
    const radius = LOOP.bend + LOOP.lane
    const bends = Array.from({ length: 6 }, (_, i) => {
      const angle = from.yaw - turn * i / 5
      return new Vector3(cx + radius * Math.cos(angle), .88, cz - radius * Math.sin(angle))
    })
    const entry = this.lane(-MERGE)
    if (Math.hypot(at.x - from.x, at.z - from.z) < 7.2) return [from.lane(MERGE), ...bends, entry]
    // After overtaking or getting back into the car, rejoin ahead of
    // the bonnet. Only use the remainder of this leg of the circuit.
    const lane = [from.lane(0), ...bends, entry]
    let best = 8, next = 0, along = 0
    for (let i = 1; i < lane.length; ++i) {
      const a = lane[i - 1]!, b = lane[i]!, dx = b.x - a.x, dz = b.z - a.z
      const t = Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz)))
      const gap = Math.hypot(at.x - a.x - dx * t, at.z - a.z - dz * t)
      if (gap < best) { best = gap; next = i; along = t }
    }
    if (!next) return
    let start = lane[next - 1]!.clone().lerp(lane[next]!, along)
    let lead = 7
    while (next < lane.length) {
      const end = lane[next]!, length = start.distanceTo(end)
      if (length > lead + 1) return [start.lerp(end, lead / length), ...lane.slice(next)]
      if (length >= lead) return lane.slice(next)
      lead -= length
      start = end
      next++
    }
    return [entry]
  }

  override approach(at: { x: number; z: number }): Vector3[] {
    const near = (x: number, z: number) => Math.hypot(at.x - x, at.z - z) < 7.2
    if (near(this.x, this.z)) return []
    const origin = PICKUPS.find(r => near(r.x, r.z))
    if (origin && (this.street || origin.street)) {
      const route = journey(origin, this)
      if (route) return [new Vector3(at.x, .88, at.z), ...route]
    }
    if (this.street) return this.enter(at, true)
    const turnIn = this.point(-.72, -TURN_IN)
    // Overtaking can trigger a new route even on the final diagonal.
    // Skip each marker as the bonnet passes it in either traffic lane.
    const x = this.x - at.x, z = this.z - at.z
    const ahead = x * Math.sin(this.yaw) + z * Math.cos(this.yaw)
    const across = x * Math.cos(this.yaw) - z * Math.sin(this.yaw)
    if (ahead >= 0 && ahead <= MERGE + 1 && Math.abs(across) < EDGE + LOOP.half) {
      return ahead <= TURN_IN + 1 ? [] : [turnIn]
    }
    const ring = this.ring(at)
    if (ring) return [...ring, turnIn]
    const route: Vector3[] = []
    const via = (x: number, z: number) => route.push(new Vector3(x, .88, z))
    if (this === RANKS[0] && (near(4, 9) || near(7, -85))) {
      // Join the westbound lane beside the tram tracks.
      // The plaza cab fits between the memorial benches and the fountain.
      if (at.z < CROSS) {
        via(5.9, -75.7)
        via(6.11, -68)
        via(6.11, -58)
        via(1.7, -49)
        via(1.7, -12)
        via(-5.5, CROSS + 2.7)
      } else {
        via(0, -2.6)
        via(-4.6, CROSS + 1.8)
      }
      via(-76, CROSS + 2.7)
      via(-81, CROSS + .7)
      via(-LOOP.x - LOOP.lane, CROSS - 5)
    }
    return [...route, this.lane(-MERGE), turnIn]
  }
}

export const RANKS = [
  new Rank('Windfall', -LOOP.x - EDGE, -91.5, Math.PI),
  new Rank('Ferry', -9.21, -153.1, turn),
  new Rank('Garden Halt', LOOP.x + EDGE, 66.89, 0),
  new Rank('Skywheel', 10.82, LOOP.south + EDGE, -turn),
]

export const PICKUPS = [...RANKS, ...stops.map(r => new Rank(r.name, r.x, r.z, r.yaw, r.half))]

function post(s: Site, rank: Rank): void {
  const p = rank.point(rank.quay ? 4.85 : 3.97, 3.71)
  const box = new Group()
  box.add(prototype('taxi rank', b => {
    b.cyl(.058, .074, 2.975, 0, -.016, 0, INK, LOOK.metal, 12)
      .cyl(.136, .191, .418, 0, -1.29, 0, INK, LOOK.gloss, 14)
      .cyl(.15, .16, .046, 0, -1.112, 0, AMBER, LOOK.gloss, 14)
      .box(1.599, .953, .16, 0, 1.074, 0, INK, LOOK.gloss, .059)
      .box(1.524, .53, .169, 0, 1.233, 0, AMBER, LOOK.glow, .042)
    for (const e of [-1, 1]) {
      b.at(0, 1.247, .091 * e, e < 0 ? Math.PI : 0, () => {
        Array.from('TAXI').forEach((c, i) => b.put(letter(c), INK, LOOK.matte, (i - 1.5) * .272, 0, .001, { s: .03 }))
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
          b.box(.067, .067, .006, (.55 + .067 * i) * side, i === 1 ? .033 : -.033, 0, INK, LOOK.matte, 0)
        }
      })
    }
    for (let i = 0; i < 3; i++) b.cyl(.078, .078, .197, 0, -.99 + i * .397, 0, AMBER, LOOK.paint, 12)
  }))
  for (const e of [-1, 1]) {
    const face = sign([rank.name.toUpperCase()], 1.493, .29,
      { bg: '#192735', ink: '#fff0cc', res: 212, backlit: true })
    face.position.set(0, .799, e * .085)
    face.rotation.y = e < 0 ? Math.PI : 0
    box.add(face)
  }
  s.add({ name: rank.name + ' taxi rank', nature: 'bolted', grip: 28, cover: 'street', mass: 31, value: 210,
    at: [p.x, 1.502 + rank.ground(p.z), p.z], ry: rank.yaw + .734, object: box,
    shapes: [{ kind: 'post', r: .112, h: 2.41, at: [0, -.289, 0] },
      { kind: 'box', half: [.795, .474, .081], at: [0, 1.074, 0] }],
    debris: { bit: 'crumb', color: [INK, AMBER, MILK], n: 7 },
    onKnock: t => s.sound.play('clatter', { at: t.home.p, k: .62 }) })
}

/** Keep a continuous footpath round each waiting area. The lettering
 * and directional arrows are part of the same batch as the asphalt. */
export function ranks(s: Site, yards: Yards): void {
  const b = s.scenery
  for (const rank of PICKUPS) {
    const across = Math.abs(Math.sin(rank.yaw)) > .5
    const path = rank.point(3.519, 0)
    yards.flags(rank.x, rank.z, across ? 10.16 : 4, across ? 4 : 10.16, 0x68616a, LOOK.asphalt, rank.asphalt)
    if (!rank.quay) yards.flags(path.x, path.z, across ? 10.16 : 3.04, across ? 3.04 : 10.16, 0xcab7a1, LOOK.paving, .025)
    b.at(rank.x, rank.asphalt - .023, rank.z, rank.yaw, () => {
      if (!rank.quay) b.box(.12, .013, 10.15, 1.99, .028, 0, MILK, LOOK.matte, 0)
      for (const e of [-1, 1]) {
        b.box(3.36, .016, .148, 0, .028, e * 4.449, AMBER, LOOK.matte, 0)
        for (let i = -2; i <= 2; i++) b.box(.144, .014, 1.172, e * 1.608, .029, i * 1.666, AMBER, LOOK.matte, 0)
        b.at(0, .04, e * 3.026, -turn, () => b.put(letter('>'), MILK, LOOK.matte, 0, 0, 0, { rx: -turn, s: .11 }))
      }
      b.at(0, .039, 0, Math.PI, () => {
        Array.from('TAXI').forEach((c, i) => b.put(letter(c), AMBER, LOOK.matte, (i - 1.5) * .569, 0, 0, { rx: -turn, s: [.056, .123, 1] }))
      })
    })
    post(s, rank)
  }
}
