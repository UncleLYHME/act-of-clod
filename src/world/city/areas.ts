import { highlands, summit } from './terrain.ts'
import { BRIDGES, RIVER } from './avenues.ts'

/** The same boundaries govern where the yards, offices and houses go
 * and what the directory calls them. The river takes its bridge's name. */
export function district(x: number, z: number): string {
  if (highlands(x, z)) {
    if (Math.hypot(x - summit.x, z - summit.z) < 43) return 'Clod Peak'
    return x > 1108 ? 'East Woods' : 'Cascade Range'
  }
  if (x <= 227) {
    if (Math.abs(z - BRIDGES[0]) <= RIVER.edge) return 'Burnside Bridge'
    if (Math.abs(z - BRIDGES[1]) <= RIVER.edge) return 'Morrison Bridge'
    if (Math.abs(z - BRIDGES[2]) <= RIVER.edge) return 'Hawthorne Bridge'
    if (x >= 188 && z >= 140 && z <= 204) return 'Port Excess'
    return x < RIVER.x ? 'West Embankment' : 'East Esplanade'
  }
  if (x < 392 && (z < -148 || z > 108)) return 'Port Excess'
  if (x < 328) return 'East Esplanade'
  if (x >= 808 && x <= 1000 && z >= -114 && z <= 14) return 'Pine Park'
  if (x >= 552 && x <= 808 && z >= 108) return 'Ladd’s Gardens'
  if (x >= 808 || x >= 552 && z < -148) return 'Flanders Heights'
  if (x >= 616 && z >= -80 && z < 45) return 'Civic Square'
  return z < -48 ? 'Sandy Exchange' : 'Grand Avenue'
}
