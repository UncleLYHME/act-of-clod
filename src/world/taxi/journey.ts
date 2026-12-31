import { Vector3 } from 'three'
import { AVENUE, BRIDGES } from '../city/avenues.ts'
import { junctions, lanes, offset, type Junction, type Lane } from '../city/lanes.ts'
import { LOOP } from '../layout.ts'
import type { Rank } from './ranks.ts'

/** The ferry rank feeds onto Burnside. Come back on Morrison to
 * reach the southbound kerb at Garden Halt. */
function bridge(z: number, inbound: boolean): Lane {
  const east = junctions.find(p => p.x === 232 && p.z === z)!
  const west: Junction = { x: LOOP.x, z, school: false, exits: [] }
  return { from: inbound ? west : east, to: inbound ? east : west,
    dx: inbound ? 1 : -1, dz: 0, half: AVENUE, length: east.x - west.x }
}

const burnside = bridge(BRIDGES[0], true), morrison = bridge(BRIDGES[1], false)
function lane(rank: Rank) {
  const p = rank.point(-1.97 - rank.street!, 0)
  const dx = Math.round(Math.sin(rank.yaw)), dz = Math.round(Math.cos(rank.yaw))
  return lanes.find(l => l.dx === dx && l.dz === dz &&
    Math.hypot(p.x - l.from.x, p.z - l.from.z) + Math.hypot(p.x - l.to.x, p.z - l.to.z) < l.length + .01)
}

interface Step { via: Lane; previous?: Step; cost: number; estimate: number }

/** Search by incoming lane. Reaching the right street backwards can
 * mean a three-point turn in front of a waiting passenger. */
function path(first: Lane, last: Lane, merge: boolean, straightIn: boolean): Lane[] {
  const open: Step[] = [{ via: first, cost: 0, estimate: 0 }]
  const best = new Map<Lane, number>([[first, 0]])
  while (open.length) {
    let pick = 0
    for (let i = 1; i < open.length; i++) if (open[i]!.estimate < open[pick]!.estimate) pick = i
    const step = open[pick]!
    open[pick] = open[open.length - 1]!
    open.pop()
    const { via, cost } = step
    if (via === last) {
      const legs: Lane[] = []
      for (let s: Step | undefined = step; s; s = s.previous) legs.push(s.via)
      return legs.reverse()
    }
    if (cost !== best.get(via)) continue
    const choices = via.to === last.from ? [last] : via.to.exits
    for (const e of choices) {
      const turn = via.dx !== e.dx || via.dz !== e.dz
      if (e.to === via.from || turn && (!step.previous && merge || e === last && straightIn)) continue
      const price = cost + e.length + (turn ? 14 : 0)
      if (price >= (best.get(e) ?? Infinity)) continue
      best.set(e, price)
      const estimate = price + Math.abs(e.to.x - last.to.x) + Math.abs(e.to.z - last.to.z)
      open.push({ via: e, previous: step, cost: price, estimate })
    }
  }
  return []
}

/** Pull out along the yellow arrows and join the left lane. Follow
 * that lane round each bend, including across the two bridgeheads. */
export function journey(from: Rank, to: Rank): Vector3[] | undefined {
  const first = from.street ? lane(from) : from.quay ? burnside : undefined
  const last = to.street ? lane(to) : to.x > LOOP.x ? morrison : undefined
  if (!first || !last || first === burnside && last === morrison) return
  const room = (first.to.x - from.x) * first.dx + (first.to.z - from.z) * first.dz
  const distance = (to.x - last.from.x) * last.dx + (to.z - last.from.z) * last.dz
  const route = path(first, last, room < 11, distance < 16 && last !== morrison)
  if (!route.length) return
  const start = from.street ? from.point(offset(first) - from.street - 1.97, 10.6) :
    new Vector3(from.x + 11, .88, first.from.z - offset(first))
  const via = [start]
  for (let i = 1; i < route.length; ++i) {
    const a = route[i - 1]!, b = route[i]!
    if (a.dx === b.dx && a.dz === b.dz) continue
    via.push(new Vector3(b.from.x + a.dz * offset(a) + b.dz * offset(b),
      .88, b.from.z - a.dx * offset(a) - b.dx * offset(b)))
  }
  if (last === morrison) via.push(new Vector3(LOOP.x + LOOP.lane, .88, last.to.z + offset(last)))
  const pull = to.street ? 1.97 + to.street - offset(last) : LOOP.half + 1.98 - LOOP.lane
  via.push(to.point(-pull, -11.4))
  via.push(to.point(-.78, -4.79))
  return via
}
