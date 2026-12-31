import type { Controls } from '../core/input.ts'
import type { Fixture } from '../world/fixtures.ts'
import type { FlingWorld } from './fling.ts'
import { Reader } from './reading.ts'
import { closestFixture, Sitting } from './sitting.ts'

/** The walk owns the interactions. The objects and their positions
 * belong to the town and survive the end of an individual walk. */
export class Visit {
  focus?: Fixture
  seat?: Sitting
  reader?: Reader
  private readonly w: FlingWorld
  constructor(w: FlingWorld) { this.w = w }

  get busy() { return !!this.seat || !!this.reader }
  get walking() { return !this.seat && this.reader?.walking }
  get action() {
    if (this.reader?.page) return 'Close' as const
    if (this.seat) return 'Stand' as const
    if (this.focus?.kind === 'seat') return 'Sit' as const
    if (this.focus?.book) return this.reader ? 'Return' as const : 'Take' as const
  }

  offer(c: Controls, heading: number) {
    const item = this.focus = closestFixture(this.w, heading)
    if (!item || !c.use) return false
    if (item.kind === 'seat') this.seat = new Sitting(this.w, item)
    else if (item.book) this.reader = new Reader(this.w, item, item.book)
    this.focus = undefined
    return this.busy
  }

  control(c: Controls, heading: number, opening: boolean) {
    this.focus = undefined
    const { reader, seat } = this
    if (!reader) return seat?.control(c)
    if (!reader.ready || opening || seat && !seat.settled) return
    if (reader.page) {
      if (c.use || c.flop || Math.hypot(c.x, c.y) > .3) reader.read(-1)
      else if (c.smack) reader.read(reader.page.number)
      return
    }
    if (c.smack) return reader.read(0)
    if (seat) return seat.control(c)
    if (c.lift) return reader.toss()
    this.focus = closestFixture(this.w, heading, reader.book)
    if (!c.use) return
    if (this.focus?.kind === 'seat') this.seat = new Sitting(this.w, this.focus)
    else if (this.focus?.book === reader.book) reader.shelve()
  }

  step(h: number) {
    const move = this.reader?.step(h)
    if (this.reader?.done) this.reader = undefined
    return move
  }

  stop() {
    this.reader?.stop()
    this.reader = this.seat = this.focus = undefined
  }
}
