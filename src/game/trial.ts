import { ROUTES, stopwatch, type Route } from '../rules/routes.ts'
import type { Suite } from '../world/shell.ts'
import type { Address } from './guide.ts'

export interface Checkpoint { address: Address; room: Suite | null }
export interface Course { route: Route; stops: Checkpoint[] }

/** Resolve written directions just once, against the doors in the finished town. */
export function courses(addresses: readonly Address[]): Course[] {
  return ROUTES.map((route: Route) => {
    const stops = route.stops.map(stop => {
      const address = addresses.find(a => a.building.spec.name === stop.address)
      if (!address) throw new Error(`Missing start or stop on ${route.name}`)
      const room = stop.room ? address.floors.flatMap(f => f.rooms).find(r => r.number === stop.room) : null
      if (room === undefined) throw new Error(`Missing room ${stop.room} on ${route.name}`)
      return { address, room }
    })
    return { route, stops }
  })
}

export const closed = (stop: Checkpoint): boolean => !stop.address.building.structure.standing || !!stop.room?.lost

/** Counts game time from the first check-in. This keeps the clock running
 * during a crash, but stops it if a map or the pause menu is open. */
export class Trial {
  readonly course: Course
  index = 0
  private start = 0
  elapsed = 0

  constructor(course: Course) { this.course = course }
  get progress(): string {
    const clock = this.index ? stopwatch(this.elapsed) : 'Start'
    return `${clock} · ${this.index + 1}/${this.course.stops.length}`
  }
  tick(time: number): void {
    if (this.index) this.elapsed = Math.max(1, Math.round((time - this.start) * 100))
  }
  arrive(time: number): Checkpoint | undefined {
    if (!this.index) this.start = time
    return this.course.stops[++this.index]
  }
}
