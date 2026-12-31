import { AVENUE, streetRuns } from './avenues.ts'
import type { Point } from './blocks.ts'
import { schoolZebras } from './pavements.ts'

export interface Junction extends Point {
  exits: Lane[]
  school: boolean
}
export interface Lane {
  from: Junction
  to: Junction
  dx: number
  dz: number
  half: number
  length: number
}

/** Each junction owns two to four ways out. Join the split avenues
 * first so an end in the data isn't mistaken for a dead end in town. */
function network() {
  const nodes = new Map<string, Junction>()
  function node(x: number, z: number) {
    const id = x + '/' + z
    let p = nodes.get(id)
    if (!p) {
      const school = schoolZebras.some(v => v.x === x && v.z === z)
      nodes.set(id, p = { x, z, exits: [], school })
    }
    return p
  }
  function lane(from: Junction, to: Junction, half: number) {
    const dx = to.x - from.x, dz = to.z - from.z
    const length = Math.hypot(dx, dz)
    if (length < 18 || from.exits.some(e => e.to === to)) return
    from.exits.push({ from, to, dx: dx / length, dz: dz / length, half, length })
  }
  const across = streetRuns(true), along = streetRuns(false)
  for (const ways of [across, along]) {
    const horizontal = ways === across
    for (const { start, end, track, half } of ways) {
      const stops = new Set<number>()
      for (const line of horizontal ? along : across) {
        if (line.track >= start && line.track <= end && track >= line.start && track <= line.end) stops.add(line.track)
      }
      if (horizontal) for (const p of schoolZebras) {
        if (p.z === track && p.x > start && p.x < end) stops.add(p.x)
      }
      let last: Junction | undefined
      for (const t of [...stops].sort((a, b) => a - b)) {
        const point = horizontal ? node(t, track) : node(track, t)
        if (last) {
          lane(last, point, half)
          lane(point, last, half)
        }
        last = point
      }
    }
  }
  // Through traffic never has to reverse out of a dead end. Streets
  // without a second exit are still open to pedestrians and the player.
  const dead = [...nodes.values()].filter(p => p.exits.length === 1)
  for (const p of dead) {
    const back = p.exits.pop()?.to
    if (!back) continue
    back.exits = back.exits.filter(e => e.to !== p)
    if (back.exits.length === 1) dead.push(back)
  }
  return [...nodes.values()].filter(p => p.exits.length)
}

export const junctions = network()
export const lanes = junctions.flatMap(p => p.exits)
export const offset = (e: Lane) => e.half === AVENUE ? 1.78 : 1.49
