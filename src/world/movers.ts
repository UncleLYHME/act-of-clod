import * as THREE from 'three'
import type { Thing } from '../physics/thing.ts'
import { prototype } from '../gfx/batch.ts'
import { Airship } from './airship.ts'
import type { Site } from './context.ts'
import { TRAM, tramBody } from './vehicles.ts'

const P = new THREE.Vector3(), END = 62, SPEED = 7, START = 38

/** The two things in town that belong to the company: a tram on a rail, and an airship that is not. */
export class Movers {
  /** Set by whoever knows about the traffic: is there somebody on the line? */
  ahead: (x: number, way: number) => boolean = () => false
  readonly tram: Thing
  readonly airship: Airship
  /** Metres travelled. */
  private s = START

  constructor(s: Site) {
    this.tram = s.add({
      name: 'The number 9 tram', cover: 'motor', value: 2200, nature: 'moved', at: [-60, 1.5, -8], ry: Math.PI / 2, mass: 1500, bounce: 0.3, mark: 'tramhit',
      shapes: [{ kind: 'box', half: [1.15, 1.3, 5.2] }], cabin: TRAM, onKnock: (t) => s.sound.play('bell', { at: t.body.translation() }), object: prototype('tram', tramBody),
    })
    this.airship = new Airship(s)
  }
  get blimp(): Thing {
    return this.airship.thing
  }

  /** Runs before every physics step so that things on rails push properly. */
  step(h: number): void {
    this.airship.step(h)
    const t = this.tram, long = END * 2, going = (s: number): number => (Math.floor(s / long) % 2 ? -1 : 1)
    if (t.state !== 'home') return
    if (this.ahead(t.body.translation().x, going(this.s))) return void t.before.set(0, 0, 0)
    this.s += SPEED * h
    // asked again: at the end of the line it has just turned round
    const way = going(this.s)
    P.set(way * ((this.s % long) - END), 1.5, -8)
    t.before.set(way * SPEED, 0, 0)
    if (Math.abs(t.body.translation().x - P.x) > 3) t.body.setTranslation(P, true)
    else t.body.setNextKinematicTranslation(P)
  }

  cast(wild: boolean): void {
    this.s = START
    this.airship.cast(wild)
  }
}
