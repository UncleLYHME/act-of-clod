import type { Point } from '../city/blocks.ts'

/** Distance along a line is the corresponding world coordinate. At an
 * interchange, both stairs meet the west side of the upper viaduct. */
export type Side = -1 | 1
export interface Stop {
  name: string
  at: number
  side: Side
  lift: Point
  change?: string
}
export interface Line {
  name: string
  colour: number
  across: boolean
  axis: number
  floor: number
  stops: Stop[]
  start: number
  end: number
}

export const OFFSET = 7.57, LOW = 8.45, HIGH = 13.6
export const EDGE = 1.342, BACK = 4.46, SPAN = 7.46
export const STAIR_RUN = 8.4, STAIR_INSET = 3.25, CALL_OFFSET = 1.97

type Row = [string, number, Side, string?, number?]
function line(name: string, colour: number, axis: number, rows: Row[]): Line {
  const across = axis === 14
  const stops = rows.map(([name, at, side, change, centre = at]) => {
    const cross = axis + side * OFFSET
    const lift = across ? { x: centre, z: cross } : { x: cross, z: centre }
    return { name, at, side, lift, change }
  })
  return { name, colour, across, axis, floor: across ? LOW : HIGH, stops,
    start: stops[0]!.at - 12, end: stops.at(-1)!.at + 12 }
}

export const morrison = line('Morrison', 0x0f7180, 14, [
  ['Old Town', 102, 1],
  ['East Market', 239, -1],
  ['Grand Square', 318.25, 1, 'Grand', 320.43],
  ['Sandy Exchange', 481, -1],
  ['City Hall', 641, 1],
  ['Pine Park', 798.25, -1, 'Twentieth', 800.43],
  ['Splash Gardens', 939, 1],
  ['East Woods', 1040, 1],
])

export const grand = line('Grand', 0xb95028, 328, [
  ['North Quay', -265, -1],
  ['Couch Street', -176, 1],
  ['Ankeny', -96, 1],
  ['Grand Square', 14 + BACK + STAIR_RUN + SPAN, -1, 'Morrison'],
  ['Port Excess', 172, 1],
  ['Division', 238, -1],
])

export const twentieth = line('Twentieth', 0x684d99, 808, [
  ['Flanders Heights', -271, -1],
  ['Burnside', -167, -1],
  ['School Lane', -103, 1],
  ['Pine Park', 14 - BACK - STAIR_RUN - SPAN, -1, 'Morrison'],
  ['Ladd’s Gardens', 132, -1],
  ['Grant Street', 245, -1],
])
export const lines = [morrison, grand, twentieth]

export function stationAt(line: Line, stop: Stop, lateral: number, offset = 0): Point {
  const along = stop.at + offset
  const cross = line.axis + lateral * stop.side
  return line.across ? { x: along, z: cross } : { x: cross, z: along }
}

/** Local +Z runs down the rails. */
export const yaw = (line: Line) => line.across ? Math.PI / 2 : 0
export const sideOf = (line: Line, stop: Stop) => line.across ? -stop.side : stop.side
/** Local +Z from the lift to the track. */
export const face = (line: Line, stop: Stop) => line.across ? (stop.side === 1 ? Math.PI : 0) : -stop.side * Math.PI / 2
export const shafts = lines.flatMap(l => l.stops.map(({ lift }) => ({ ...lift, w: 2.78, d: 2.78, cos: 1, sin: 0 })))
