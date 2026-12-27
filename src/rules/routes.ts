/** The addresses refer to the actual shopfronts. A numbered stop requires
 * walking through its own door, even if the building has already been filed. */
export interface Stop { address: string; room?: number }
interface RouteSpec { id: string; name: string; fee: number; stops: readonly Stop[] }

const HOTEL = 'Hotel Precarious', OFFICE = 'Regional head office'
export const ROUTES = [
  { id: 'lunch', name: 'Lunch rush', fee: 1000, stops: [
    { address: '1 Excess Avenue' }, { address: '3 Excess Avenue' }, { address: '4 Excess Avenue' },
  ] },
  { id: 'hotel', name: 'Room service', fee: 2000, stops: [
    { address: HOTEL, room: 5 }, { address: HOTEL, room: 103 }, { address: HOTEL, room: 208 },
  ] },
  { id: 'bank', name: 'Bank run', fee: 3000, stops: [
    { address: '2 Excess Avenue' }, { address: 'Glazed & Confused' }, { address: 'The Old Bank' },
  ] },
  { id: 'office', name: 'Corporate ladder', fee: 4000, stops: [
    { address: OFFICE, room: 3 }, { address: OFFICE, room: 104 }, { address: OFFICE, room: 305 }, { address: OFFICE, room: 506 },
  ] },
] as const satisfies readonly RouteSpec[]
export type RouteId = typeof ROUTES[number]['id']
export type Route = RouteSpec & { id: RouteId }
export type Times = Partial<Record<RouteId, number>>

/** The scoreboard and the save use whole hundredths of a game second. */
export function stopwatch(t: number): string {
  return `${Math.floor(t / 6000)}:${String(Math.floor(t / 100) % 60).padStart(2, '0')}.${String(t % 100).padStart(2, '0')}`
}
