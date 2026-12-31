import type { Moment } from '../ui/hints.ts'
import type { Fling } from './fling.ts'
import type { Game } from './game.ts'
import { seatName } from './seat-change.ts'
import { rideCue } from './ride.ts'

/** Choose actions for the same frame on every device. Being near a car
 * can offer its handle. Only an occupied seat supplies driving controls. */
export function playMoment(game: Game, f: Fling): Moment {
  const { foot } = f, { guide, mode } = game
  if (guide.recovery.active || foot?.drive.busy || foot?.panels.busy) return { kind: 'boarding' }
  const recover = f.strolling && f.rise.punched && (!foot || game.walker.recovering)
  if (foot && !recover) {
    const { drive, doorway, mowing } = foot
    if (drive.car) {
      const inverted = drive.inverted, next = drive.next
      return {
        kind: 'driving', car: 'Exit', headlights: !!drive.car.spec.axles?.headlights,
        boost: drive.canBoost,
        tune: !guide.trial && drive.canTune && !!game.customs.get(drive.car),
        passenger: drive.passenger, nextSeat: next === undefined ? undefined : seatName(next),
        view: !!game.rig.driverView.cabin(drive), horn: !inverted && !drive.passenger,
        pedals: inverted || guide.recovery.offer && drive.overturned ? 'held' : drive.pedals,
      }
    }
    if ((doorway.busy && !drive.action) || (mowing.busy && !mowing.action)) return { kind: 'boarding' }
    if (foot.visit.operator) return { kind: 'boarding' }
    const { reader, action, focus } = foot.visit
    if (reader) {
      if (!reader.ready || foot.sitting && !foot.sitting.settled || doorway.reach || doorway.pass.moving) return { kind: 'boarding' }
      return { kind: 'foot', book: true, car: action, seated: !!foot.sitting, page: reader.page, tip: reader.page ? undefined : reader.book.title.title }
    }
    if (foot.sitting) return foot.sitting.settled ? { kind: 'foot', car: 'Stand', seated: true, remote: foot.visit.remote?.receiver.verb } : { kind: 'boarding' }
    if (foot.pushCar.busy) return foot.pushCar.action
      ? { kind: 'foot', car: foot.pushCar.action, pushing: true, tip: 'Pushing · Engine off' } : { kind: 'boarding' }
    if (foot.fuel.busy) return { kind: 'foot', car: foot.fuel.action, usingPump: true, pour: foot.fuel.pour, light: foot.fuel.tricks.canLight, tip: foot.fuel.hint }
    if (foot.carry) return foot.carry.ready ? { kind: 'foot', carrying: true } : { kind: 'boarding' }
    if (foot.hook.active) return { kind: 'foot', hook: foot.hook.cue }
    if (foot.canFlip) return { kind: 'foot', flip: 'ready', canHook: foot.canHook }
    // Between the last turn and touchdown the feet still can't push off.
    if (game.walker.flips.attempted) return { kind: 'foot', flip: 'turning' }
    const car = foot.fuel.action ?? foot.pushCar.action ?? drive.entry ?? doorway.action ?? mowing.action ?? action
    if (!car && focus?.machine?.verb) return { kind: 'foot', operate: focus.machine.verb, tip: focus.machine.tip }
    return { kind: 'foot', car, panel: foot.panels.action, tip: foot.panels.tip ?? foot.fuel.hint ?? focus?.book?.title.title, light: foot.fuel.tricks.canLight, ...foot.company, canHook: foot.canHook, inside: !!guide.inside, highDive: foot.highDive, ride: car ? undefined : rideCue(game) }
  }
  const down = foot || f.settled > (f.strolling ? .2 : .5)
  const again = f.strolling ? mode.id === 'roam' ? 'Restart free roam' : 'Back to the sling'
    : mode.keepsDamage ? 'End fling' : 'Retry'
  return {
    kind: down ? 'down' : 'flight', again, recover, strolling: f.strolling,
    tantrum: !foot && f.canTantrum, flop: f.canFlop,
    grab: !recover && f.canGrab, pose: !recover && f.canPose,
  }
}
