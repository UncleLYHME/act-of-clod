import { Vector3 } from 'three'
import { TOWER_X, TOWER_Z, WIDE } from '../world/belfry.ts'
import { WHEEL } from '../world/fair/revolution.ts'
import { STRIKER } from '../world/fair/striker.ts'
import { ALLEY } from '../world/fair/tinwork.ts'
import { CLIPPINGS, GLASSHOUSE, LAWNS, STUNT, TRAMPOLINE, WASH } from '../world/layout.ts'
import { FIELD } from '../world/football.ts'
import { DECK, LIGHT, NORTH, SOUTH } from '../world/harbour/chart.ts'
import { RAIL, WEST } from '../world/rail/line.ts'
import { COURT } from '../world/park/balance.ts'
import { DISC } from '../world/park/spin.ts'
import { CASTLE } from '../world/inflatables.ts'

export type Symbol = 'clock' | 'castle' | 'trampoline' | 'ball' | 'apple' | 'garden' | 'wheel' | 'hammer' | 'tins' | 'ferry' | 'light' | 'fish' | 'ramp' | 'wash' | 'train' | 'duck' | 'spin' | 'mower'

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
  const ferry = stop('ferry', 'Harbour ferry', 'Smack the button to call the ferry', 2.39, SOUTH + 1.25, DECK)
  ferry.other = new Vector3(-2.39, DECK + .88, NORTH - 1.25)
  const places = [
    clock,
    stop('castle', 'Bouncy castle', 'Jump on the inflatable floor', CASTLE.x + 6.86 * Math.sin(CASTLE.ry), CASTLE.z + 6.86 * Math.cos(CASTLE.ry)),
    stop('ball', 'Football pitch', 'Dribble or smack the ball', 0, FIELD.z + FIELD.width - 1),
    stop('apple', 'Apple orchard', 'Smack a tree to shake the branches', -52, -60),
    stop('garden', 'Glasshouse', 'Open the door to the greenhouse', GLASSHOUSE.x, GLASSHOUSE.z + 3),
    stop('trampoline', 'Trampoline', 'Jump onto the spring bed', -TRAMPOLINE.x, TRAMPOLINE.z + 2.6),
    stop('mower', 'Lawn patrol', 'Take the handle and mow ' + CLIPPINGS + ' tufts', LAWNS[0].x, LAWNS[0].z + 1.68),
    stop('ramp', 'Stunt strip', 'Drive off the ramp and clear ' + STUNT.goal + ' m', STUNT.x, STUNT.start + .43),
    stop('wash', 'Splash & Dash', 'Drive or walk through the wash', WASH.x + 1.68, WASH.start + .43),
    stop('train', 'Garden Halt', 'Walk aboard and smack the whistle', WEST - 2.72, RAIL.stop, RAIL.deck),
    stop('duck', 'Slam Duck', 'Jump from the gold prints onto the red seat', COURT.x, COURT.z + COURT.takeoff),
    stop('spin', 'Roundabout', 'Smack the pump twice and jump on green', DISC.x, DISC.z + 5.14),
    stop('wheel', 'Skywheel', 'Board the car and smack the red button', 0, WHEEL.z - 6.3),
    stop('hammer', 'High striker', 'Smack the pad on green', STRIKER.x, STRIKER.z - 1.5),
    stop('tins', 'Tin Can Alley', 'Smack the balls to win a bear', ALLEY.x, ALLEY.z - 1),
    ferry,
    stop('light', 'Breakwater Light', 'Climb to the fog horn', LIGHT.x, LIGHT.z + 4, DECK),
    stop('fish', 'Fish market', 'Smack fish into the crates', 0, -208.6, DECK),
  ]
  return { clock, places }
}
