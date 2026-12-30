import type { Bay } from './facade.ts'
import type { BuildingSpec } from './specs.ts'
import type { Cell } from '../rules/structure.ts'

/** Distances back from the shopfront. The landing is part of the corridor,
 * so both halves of a flight can be reached from every room on a storey. */
export const HALL_END = 7.96
export const FLIGHT = 1.28
/** Posts between the two open arches in the office's back passage. */
export const PIER = 1.1
/** Keep a numbered plaque clear of the door frame and the narrow bay next to a stair. */
export const plateOffset = (width: number): number => Math.min(1.02, width / 2 - 0.31)
export interface Well {
  x: number
  run: number
  /** Depth measured from the street, including the turning landing. */
  end: number
}

export function wellOf(spec: BuildingSpec, cols: number, floors: number): Well | null {
  if (floors < 2 && !spec.base) return null
  // Three-bay buildings have an exit immediately to the right of the stairs.
  const x = -spec.w / 2 + spec.w / cols - (cols === 3 ? 0.5 : 0)
  const end = spec.base || boardroomAbove(spec) ? 13.5 : spec.d
  // Leave turning space after the rear wall and skirting are fitted.
  return { x, end, run: Math.min(3.42, end - HALL_END - 1.84) }
}

/** Narrow the two back rooms that share a party wall with the stairwell.
 * Their windows, partitions, floor slabs, furniture and occupants all move together. */
export function rearBay(well: Well | null, c: number, bay: Bay): Bay {
  if (!well || c > 1) return bay
  const edge = c === 0 ? bay.x - bay.w / 2 : bay.x + bay.w / 2
  const inner = well.x + (c === 0 ? -FLIGHT : FLIGHT)
  return { ...bay, x: (edge + inner) / 2, w: Math.abs(edge - inner) }
}

/** The conference floor in the gap between the two parts of the head office. */
export const boardroomAbove = (spec: BuildingSpec): boolean => spec.roof === 'none' && spec.tenants === 'offices'
/** Both the boardroom and the sling deck are reached by one more flight. */
export const openStair = (spec: BuildingSpec): boolean => spec.roof === 'bare' || boardroomAbove(spec)
export const levelOf = (spec: BuildingSpec, f: number): number => f + (spec.base ? 3 : 0)

/** Odd doors face the street. Even doors face the yard. The two sections
 * of the regional office share their numbering across the boardroom. */
export const roomNumber = (spec: BuildingSpec, cell: Cell): number => 100 * levelOf(spec, cell.f) + 2 * cell.c + cell.r + 1
