import type { Controls } from '../core/input.ts'
import type { Fixture } from '../world/fixtures.ts'
import type { FlingWorld } from './fling.ts'
import type { Wear } from '../rules/wear.ts'
import { Operate } from './operate.ts'
import { Reader } from './reading.ts'
import { closestFixture, Sitting } from './sitting.ts'

/** The walk owns the interactions. The objects and their positions
 * belong to the town and survive the end of an individual walk. */
export class Visit {
  focus?: Fixture
  seat?: Sitting
  reader?: Reader
  operator?: Operate
  private readonly wear: () => Wear
  private watching?: Fixture
  private readonly w: FlingWorld
  constructor(w: FlingWorld, wear: () => Wear) {
    this.w = w
    this.wear = wear
  }

  look(c: Controls) {
    this.focus = undefined
    if (!this.operator && (Math.hypot(c.x, c.y) > .16 || c.lookX || c.lookY || c.flop)) this.watching = undefined
  }

  get busy() { return !!this.seat || !!this.reader || !!this.operator }
  get walking() { return !this.seat && this.reader?.walking }
  /** Keep the result in view after the switch itself stops offering
   * input. Moving, looking away or losing the appliance ends the shot. */
  counter(heading: number) {
    const item = this.watching
    if (!item?.machine) return
    const { pos } = this.w.walker
    const x = item.at.x - pos.x, z = item.at.z - pos.z, d = Math.hypot(x, z)
    if (item.thing.displaced || d > 1.64 || x * Math.sin(heading) - z * Math.cos(heading) < d * .25) {
      this.watching = undefined
      return
    }
    const target = !this.operator && item.machine.watch
    const dx = target ? target.x - pos.x : x, dz = target ? target.z - pos.z : z
    const level = target ? target.y : item.machine.eyeLevel
    return { pitch: Math.max(-.91, Math.atan2(level - pos.y - .66, Math.hypot(dx, dz) + .035)),
      yaw: Math.atan2(dx, -dz) }
  }
  get remote() {
    const remote = this.seat?.seat.remote
    if (!this.reader && remote && !remote.receiver.thing.displaced) return remote
  }
  get action() {
    if (this.reader?.page) return 'Close' as const
    if (this.seat) return 'Stand' as const
    if (this.focus?.kind === 'seat') return 'Sit' as const
    if (this.focus?.book) return this.reader ? 'Return' as const : 'Take' as const
  }

  offer(c: Controls, heading: number) {
    const item = this.focus = closestFixture(this.w, heading)
    if (!item || !c.use) return false
    this.watching = item.machine ? item : undefined
    if (item.kind === 'seat') this.seat = new Sitting(this.w, item)
    else if (item.machine?.verb) this.operator = new Operate(this.w, item.machine, this.wear)
    else if (item.book) this.reader = new Reader(this.w, item, item.book)
    this.focus = undefined
    return this.busy
  }

  control(c: Controls, heading: number, opening: boolean) {
    this.focus = undefined
    const { reader, seat } = this
    if (!reader) {
      if (c.smack && seat?.settled) this.remote?.press()
      return seat?.control(c)
    }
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
    const move = this.operator?.step(h) ?? this.reader?.step(h)
    if (this.operator?.done) this.operator = undefined
    if (this.reader?.done) this.reader = undefined
    return move
  }

  stop() {
    this.watching = undefined
    this.operator?.stop()
    this.operator = undefined
    this.reader?.stop()
    this.reader = this.seat = this.focus = undefined
  }
}
