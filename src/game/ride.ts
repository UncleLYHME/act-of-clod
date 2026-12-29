import type { Game } from './game.ts'
import { withinReach } from './smack.ts'

export interface Ride {
  action?: 'Ride' | 'Whistle' | 'Horn'
  cabin?: boolean
  exit?: 'W' | 'S' | 'W A S D'
  tip?: string
}

/** Only promise a straight walk if the camera is square to the gate.
 * A passenger can turn round and walk backwards, too. */
function wayOut(ahead: number, centred: boolean): Ride['exit'] {
  if (centred && Math.abs(ahead) > .993) return ahead > 0 ? 'W' : 'S'
  return 'W A S D'
}

/** The same chest-to-surface test as Q. A hand can be near the
 * button but facing the wrong way, too high or behind the case. */
export function rideCue({ walker, rig, town, physics }: Game): Ride | undefined {
  const p = walker.pos, { wheel, railway, harbour: { ferry } } = town
  const contact = () => walker.grounded && !walker.recovering
    ? withinReach(physics, p, Math.PI - rig.heading, rig.pitch) : undefined
  if (wheel.inside(p) && wheel.inService) {
    if (!wheel.open) return { cabin: true }
    const hit = contact(), ready = hit && wheel.first.body === hit.thing && wheel.first.onButton(hit.at) && wheel.clear()
    const exit = wheel.unloading ? wayOut(Math.cos(rig.heading), Math.abs(p.x) < .21) : undefined
    if (ready) return { cabin: true, exit, action: 'Ride', tip: exit ? 'Walk out or ride again' : 'Smack the red button to ride' }
    return { cabin: true, exit }
  }
  const { van, run } = railway
  if (run.phase !== 'halted' && van.body.state === 'home' && van.inside(p)) {
    const hit = contact()
    const ready = hit && van.body === hit.thing && van.onButton(hit.at) && van.clear(p)
    const exit = railway.unloading ? wayOut(-Math.sin(rig.heading), Math.abs(p.z - van.body.home.p.z) < .28) : undefined
    if (ready) return { exit, action: 'Whistle', tip: run.phase !== 'ready' ? undefined :
      exit ? 'Walk out or ride again' : 'Smack the whistle to ride' }
    return { exit }
  }
  if (ferry.onDeck(p)) {
    const exit = ferry.unloading ? wayOut(-ferry.route.bank * Math.cos(rig.heading), Math.abs(p.x) < .37) : undefined
    const hit = contact()
    if (hit && hit.thing === ferry.boat && ferry.helm.onButton(ferry.boat, hit.at)) return { exit, action: 'Horn' }
    return { exit }
  }
  const { boatyard } = town.districts
  if (!boatyard.winch.moving && boatyard.inside(p)) {
    const hit = contact()
    if (hit?.thing === boatyard.boat.body && boatyard.boat.onButton(hit.at)) return { action: 'Ride' }
  }
}
