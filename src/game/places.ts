import { Vector3 } from 'three'
import type { Outing } from '../rules/outings.ts'
import { TOWER_X, TOWER_Z, WIDE } from '../world/belfry.ts'
import { WHEEL } from '../world/fair/revolution.ts'
import { STRIKER } from '../world/fair/striker.ts'
import { ALLEY } from '../world/fair/tinwork.ts'
import { CLIPPINGS, CUSTOMS, GLASSHOUSE, LAWNS, PETROL, REPAIRS, STUNT, TRAMPOLINE, WASH } from '../world/layout.ts'
import { FIELD } from '../world/football.ts'
import { DECK, LIGHT, NORTH, SOUTH } from '../world/harbour/chart.ts'
import { BERTH } from '../world/harbour/winch.ts'
import { RAIL, WEST } from '../world/rail/line.ts'
import { COURT } from '../world/park/balance.ts'
import { DISC } from '../world/park/spin.ts'
import { CASTLE } from '../world/inflatables.ts'
import { MILL } from '../world/mill/smock.ts'
import { PRESS } from '../world/market/press.ts'
import { DEPOT } from '../world/post/van.ts'
import { QUAYSIDE } from '../world/ices/bays.ts'

export type Symbol = Outing | 'repairs' | 'fuel' | 'customs'

export interface Landmark {
  symbol: Symbol
  name: string
  tip: string
  building: null
  front: Vector3
  other?: Vector3
}

const stop = (symbol: Symbol, name: string, tip: string, x: number, z: number, floor = 0): Landmark =>
  ({ symbol, name, tip, front: new Vector3(x, floor + .88, z), building: null })

/** Mark the approach, not the moving part of a ride or the centre of
 * a wall. Each end of the crossing has its own call button. */
export function attractions() {
  const clock = stop('clock', 'Clock tower', 'Climb six flights and ring the bell', TOWER_X, TOWER_Z + WIDE / 2, .66)
  const post = stop('post', 'Air Mail', 'Honk at five postboxes per round in the red van', DEPOT.x + 1.52, DEPOT.z - 1.16)
  const ices = stop('ices', 'Split Second Ices', 'Honk at four pink bays per round in the mint van', QUAYSIDE.x + .74, QUAYSIDE.z + 1.74)
  const taxi = stop('taxi', 'Taxi shift', 'Honk at yellow ranks for four fares per shift', 5.68, 9.43)
  const ferry = stop('ferry', 'Harbour ferry', 'Smack the call button and ride across', 2.39, SOUTH + 1.25, DECK)
  ferry.other = new Vector3(-2.39, DECK + .88, NORTH - 1.25)
  const places = [
    clock,
    stop('castle', 'Bouncy castle', 'Jump on the inflatable floor', CASTLE.x + 6.86 * Math.sin(CASTLE.ry), CASTLE.z + 6.86 * Math.cos(CASTLE.ry)),
    stop('ball', 'Football pitch', 'Dribble or smack the ball into a goal', 0, FIELD.z + FIELD.width - 1),
    stop('apple', 'Apple orchard', 'Smack a tree to shake the branches', -52, -60),
    stop('garden', 'Glasshouse', 'Open the door to the greenhouse', GLASSHOUSE.x, GLASSHOUSE.z + 3),
    stop('trampoline', 'Trampoline', 'Jump onto the spring bed', -TRAMPOLINE.x, TRAMPOLINE.z + 2.6),
    stop('mower', 'Lawn patrol', 'Take the handle and mow ' + CLIPPINGS + ' tufts', LAWNS[0].x, LAWNS[0].z + 1.68),
    stop('ramp', 'Stunt strip', 'Drive off the ramp and clear ' + STUNT.goal + ' m', STUNT.x, STUNT.start + .43),
    stop('wash', 'Splash & Dash', 'Drive or walk through the wash', WASH.x + 1.68, WASH.start + .43),
    stop('train', 'Garden Halt', 'Board, smack the whistle and ride the loop', WEST - 2.72, RAIL.stop, RAIL.deck),
    stop('duck', 'Slam Duck', 'Jump from gold prints to red seat for a basket', COURT.x, COURT.z + COURT.takeoff),
    stop('spin', 'Roundabout', 'Smack the pump twice and jump on green', DISC.x, DISC.z + 5.14),
    stop('wheel', 'Skywheel', 'Smack the red button and ride a full turn', 0, WHEEL.z - 6.3),
    stop('hammer', 'High striker', 'Smack the pad on green to ring the bell', STRIKER.x, STRIKER.z - 1.5),
    stop('tins', 'Tin Can Alley', 'Smack the balls to win a bear', ALLEY.x, ALLEY.z - 1),
    ferry,
    stop('light', 'Breakwater Light', 'Climb up and sound the foghorn', LIGHT.x, LIGHT.z + 4, DECK),
    stop('fish', 'Fish market', 'Smack a fish into a crate', 0, -208.6, DECK),
    stop('mill', 'The Daily Grind', 'Go inside and smack MILL to grind the wheat', MILL.x, MILL.z - 1.96),
    stop('press', 'Windfall market', 'Smack PRESS to juice the apples', PRESS.x - 1.76, PRESS.z - .72),
    post,
    stop('launch', 'Boat lift', 'Walk aboard and smack LIFT to launch the boat', BERTH.land, BERTH.z + 6.22),
    ices,
    taxi,
  ]
  // Services have their own pins, separate from the outing stamp book.
  const garage = stop('repairs', 'Repair bay', 'Hold the brake between the blue posts', REPAIRS.x, REPAIRS.z)
  const fuel = stop('fuel', 'Petrol station', 'Park between the pumps and take a nozzle', PETROL.x, PETROL.z, .14)
  const customs = stop('customs', 'Clod Customs', 'Stop on the gold circle behind the repair bay', CUSTOMS.x, CUSTOMS.z)
  return { clock, places, garage, fuel, customs, post, ices, taxi }
}
