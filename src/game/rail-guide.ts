import { BACK, CALL_OFFSET, EDGE, HIGH, morrison, SPAN, STAIR_INSET, STAIR_RUN, stationAt, type Line, type Stop } from '../world/transit/lines.ts'
import { platforms, type CityStop } from './city-stops.ts'
import type { Directions, Trail } from './directions.ts'
import type { Guide } from './guide.ts'
import type { Point } from './survey.ts'

interface Ride {
  line: Line
  start: Stop
  end: Stop
  board: Stop
}

const byStop = new Map(platforms.map(p => [p.platform!.stop, p]))
const platformOf = (s: Stop) => byStop.get(s)!
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const on = (line: Line, a: Stop, b: Stop): Ride =>
  ({ line, start: a, end: b, board: line.stops.at(b.at > a.at ? -1 : 0)! })

/** The north-south lines each meet Morrison once. Use the names printed
 * on the direction posts. A change without a ride is a walk upstairs. */
export function rides(from: CityStop, to: CityStop): Ride[] {
  const a = from.platform, b = to.platform
  if (!a || !b) return []
  const lines = a.line === b.line ? [a.line] :
    [a.line, morrison, b.line].filter((l, i, all) => l !== all[i - 1])
  const change = (line: Line, other: Line) => line.stops.find(s => s.change === other.name)!
  const legs: Ride[] = []
  for (const [i, line] of lines.entries()) {
    const before = lines[i - 1], after = lines[i + 1]
    const start = before ? change(line, before) : a.stop
    const end = after ? change(line, after) : b.stop
    if (start !== end) legs.push(on(line, start, end))
  }
  return legs
}

const advice = (r: Ride) => r.line.name + ' toward ' + r.board.name + (r.board === r.end ? '' : ' → ' + r.end.name)

export function trainAdvice(stop: CityStop, here: CityStop, legs = rides(here, stop)) {
  if (!stop.platform || !here.platform || stop === here) return
  if (stop.name === here.name) return 'Take the stairs to the ' + stop.platform.line.name + ' platform'
  return legs.map(advice).join(' · ')
}

interface Stretch {
  line: Line
  from: number
  to: number
}
export interface RailPlan {
  /** The short instruction on the street and the itinerary in the map. */
  hint: string
  summary: string
  tracks: Stretch[]
  changes: string[]
  lift?: CityStop
}

// Nana can clear 4.46 m with slippers and the umbrella. Keep the same
// directions through a jump, but don't catch a grappler high above a station.
const JUMP_ROOM = 4.8

function platformUnderfoot(p: Guide['at'], dest: CityStop, guiding = false) {
  const { line, stop } = dest.platform!
  // Keep the compass on the platform for a full jump. Arrivals need
  // both feet back down and a step beyond the gate.
  const rise = p.y - line.floor - .88
  if (rise < -.59 || rise > (guiding ? JUMP_ROOM : .59)) return false
  const u = line.across ? p.x : p.z, lift = line.across ? stop.lift.x : stop.lift.z
  const out = ((line.across ? p.z : p.x) - line.axis) * stop.side
  return out >= (guiding ? 1.16 : EDGE - .09) && Math.abs(u - stop.at) < SPAN + .12 &&
    (out <= BACK + .12 || Math.abs(u - lift) < 1.35 && distance(p, stop.lift) < 3.55)
}

/** A train passing the right name is not an arrival. Wait until a rider
 * steps across the threshold onto the destination platform. */
export function reachedPlatform(at: Guide['at'], stop: CityStop) {
  return !!stop.platform && platformUnderfoot(at, stop)
}

// The two stairways run along the west edge of the upper platform.
const stairs = morrison.stops.filter(s => s.change).map(s => {
  const low = platformOf(s)
  const high = platforms.find(p => p.name === s.name && p !== low)!
  return {
    low, high, x: high.platform!.line.axis - STAIR_INSET,
    bottom: morrison.axis + s.side * (BACK - 1.21),
    top: morrison.axis + s.side * (BACK + STAIR_RUN + 1.26),
  }
})

function onStairs(p: Guide['at']) {
  if (p.y < morrison.floor + .25 || p.y > HIGH + .88 + JUMP_ROOM) return
  return stairs.find(s => Math.abs(p.x - s.x) < 1 && (p.z - s.top) * (p.z - s.bottom) < 0)
}

function nearest(at: Point) {
  return platforms.reduce((a, b) => distance(at, a.front) <= distance(at, b.front) ? a : b)
}

const along = (line: Line, u: number) => line.across ? { x: u, z: line.axis } : { x: line.axis, z: u }

function remaining(at: Point, tracks: Stretch[], goal: CityStop) {
  let total = 0, end = at
  for (const t of tracks) {
    total += distance(end, along(t.line, t.from)) + Math.abs(t.from - t.to)
    end = along(t.line, t.to)
  }
  return Math.round(total + distance(end, stationAt(goal.platform!.line, goal.platform!.stop, 2.96)))
}

/** Leave the street search at the lift. A missed stop, a change of
 * direction or boarding another line must change the very next hint. */
export function trainRoute(g: Guide, goal: CityStop, nav: Directions): Trail | null {
  const { at, town } = g
  const { trains } = town.east.transit
  const run = trains.find(t => t.aboard(at))?.run
  const moving = run && (run.phase === 'running' || run.phase === 'closing')
  // Include the sill in route guidance. Arriving still requires the
  // extra step onto the platform itself.
  const deck = !run && platforms.find(s => platformUnderfoot(at, s, true))
  if (deck === goal && g.target !== goal && reachedPlatform(at, goal)) {
    const hint = 'You are at ' + goal.name
    return { legs: [], aim: at, metres: 0, park: false, rail: { hint, summary: hint, tracks: [], changes: [] } }
  }
  const steps = !run && !deck && onStairs(at)
  const street = !run && !deck && !steps
  let from = run ? platformOf(moving ? run.next : run.here) : deck || (steps ? steps.low : nearest(at))
  const legs = rides(from, goal)
  const first = legs[0]
  if (street) {
    if (!first) return null
    // Start on the right floor of an interchange. For a nearby pin,
    // walking directly is simpler than doubling back to catch a train.
    from = platformOf(first.start)
    if (distance(at, goal.front) < distance(at, from.front) + 28) return null
  }
  const tracks = legs.map(({ line, start, end }) => ({ line, from: start.at, to: end.at }))
  const point = from.platform!
  const centred = Math.abs((point.line.across ? at.x : at.z) - point.stop.at) < .72
  let aim = stationAt(point.line, point.stop, centred ? 2.96 : 0)
  let walk: Trail | null = null
  let hint: string
  let summary = trainAdvice(goal, from, legs) ?? 'Leave the train at ' + from.name
  const targetLine = first?.line ?? goal.platform!.line
  if (run) {
    if (moving) {
      const next = run.next
      const keep = first && first.line === run.line && (first.end.at - next.at) * run.direction > 0
      if (keep) tracks[0]!.from = run.position
      else tracks.unshift({ line: run.line, from: run.position, to: next.at })
      aim = stationAt(run.line, keep ? first.end : next, 0)
      // At a terminus the same train automatically runs back the other way.
      if (keep) hint = 'Ride to ' + first.end.name
      else if (next === run.end && first?.line === run.line) {
        hint = 'Stay aboard · Return toward ' + first.board.name
        summary = 'Stay aboard at ' + next.name + ' · ' + summary
      } else {
        hint = 'Get off at ' + next.name
        if (from !== goal) summary = hint + ' · ' + summary
      }
    } else if (!first || first.line !== run.line) {
      hint = from === goal ? 'Get off here · ' + from.name : 'Get off here · Change for ' + targetLine.name
    } else if (first.board !== run.end) {
      hint = 'Step out · Call the train to ' + first.board.name
    } else {
      aim = stationAt(run.line, first.end, 0)
      hint = 'Ride to ' + first.end.name
    }
  } else if (deck && Math.abs((point.line.across ? at.z : at.x) - point.line.axis) > BACK - .47 &&
    Math.abs(point.line.across ? at.x - point.stop.lift.x : at.z - point.stop.lift.z) < 1.25) {
    // The lift opens onto a narrow railed walkway. At an interchange
    // the lift is also offset along the track from the train doors.
    const { line, stop } = point
    const offset = (line.across ? stop.lift.x : stop.lift.z) - stop.at
    aim = stationAt(line, stop, 3, offset)
    hint = 'Walk out onto the platform'
  } else if (deck === goal) {
    // The last step through the gate (or jump from the change stairs)
    // is still part of the ride until the walker lands on this platform.
    aim = stationAt(point.line, point.stop, 2.96)
    summary = hint = 'Step onto the platform at ' + goal.name
  } else if (steps || deck && targetLine !== point.line) {
    const { x, top, bottom } = steps || stairs.find(s => s.low === from || s.high === from)!
    const crossing = Math.abs(at.x - x) < .86
    const [entry, exit] = targetLine.across ? [top, bottom] : [bottom, top]
    aim = { x, z: crossing ? exit : entry }
    hint = (targetLine.across ? 'Down' : 'Up') + ' the stairs to ' + targetLine.name
    summary = first ? hint + ' · ' + legs.map(advice).join(' · ') : hint
  } else if (deck && first) {
    const service = trains.find(t => t.run.line === first.line)!.run
    const board = service.here === first.start && service.phase === 'boarding' && service.end === first.board
    const sign = first.end.at > first.start.at ? 1 : -1
    const waiting = service.expected(first.start, first.board)
    aim = stationAt(first.line, first.start, board && centred ? 0 : 2.75, board || waiting ? 0 : sign * CALL_OFFSET)
    hint = (board ? 'Board for ' : waiting ? 'Wait for ' : 'Call the train to ') + first.board.name
  } else if (street) {
    walk = nav.follow(at, from.front, 'walk', town.harbour.ferry.boat.state === 'home')
    if (!walk) return null
    hint = 'Take the lift at ' + from.name
    summary = 'From ' + from.name + ' · ' + summary
  } else return null

  const changes: string[] = []
  let previous = steps && targetLine.across ? steps.high.platform!.line : point.line
  for (const leg of legs) {
    if (previous !== leg.line) changes.push(leg.start.name)
    previous = leg.line
  }
  if (goal.platform!.line !== previous) {
    changes.push(goal.name)
    if (first) summary += ' · Stairs to ' + goal.platform!.line.name
  }
  const rail: RailPlan = { tracks, changes, hint, summary, lift: street ? from : undefined }
  const metres = (walk?.metres ?? 0) + remaining(street ? from.front : at, tracks, goal)
  return { legs: walk?.legs ?? [], via: walk?.via, aim: walk?.aim ?? aim, metres, park: false, rail }
}
