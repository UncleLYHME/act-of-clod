import { Vector3 } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { LANE } from './avenues.ts'
import type { Point } from './blocks.ts'
import { crosswalk, waitingLight, walkLight } from './crossing.ts'
import { fit } from './fittings.ts'
import { junctions, type Junction, type Lane } from './lanes.ts'
import { Machine } from './machine.ts'
import { lens, mast } from './mast.ts'
import { outside } from './outside.ts'
import { aspect, pole, School, signalled, width, type Aspect } from './signals.ts'
import { zebra } from './surfacing.ts'

const origin = new Vector3()
interface Head {
  thing: Thing
  across: boolean
  show(color?: Aspect): void
}

/** The pole and head are one body. Cutting power never leaves a
 * floating lamp behind when the pole is knocked into the street. */
function head(s: Site, into: Lane): Head {
  const { x, z, yaw } = pole(into)
  const at = [x, .018, z] as const
  const id = s.goods.of('traffic light', b => mast(b, false), at, yaw, b => mast(b, true))
  const lamps = ([0, 1, 2] as const).map(i => s.goods.of('traffic lens ' + i, b => lens(b, i), at, yaw))
  const thing = s.add({
    name: 'Traffic light', cover: 'street', at: [x, 3.218, z], ry: yaw, mass: 128,
    grip: 66, nature: 'bolted', value: 620, shapes: [
      { kind: 'post', r: .119, h: 6.32 },
      { kind: 'box', half: [1.49, .078, .072], at: [1.43, 2.99, 0] },
      { kind: 'box', half: [.32, .65, .15], at: [2.5, 2.2, 0] },
    ],
    skin: {
      show: on => s.goods.show(id, on),
      place: (p, q) => s.goods.place(id, origin.set(0, -3.2, 0).applyQuaternion(q).add(p), q),
    },
    debris: { bit: 'crumb', color: [0xe7b52b, 0x252d33, 0x687883], n: 12 },
    onKnock: t => s.sound.play('clatter', { at: t.body.translation() }),
  })
  let lit = -1
  return { thing, across: !!into.dx, show(color) {
    if (lit === (color ?? -2)) return
    lit = color ?? -2
    lamps.forEach((lamp, i) => s.goods.show(lamp, color === i))
  } }
}

function pushButton(s: Site, school: School, side: number) {
  const { x, z } = school.at
  const post = fit(s, outside, x + side * 1.52, z + side * (LANE + .62), side > 0 ? 0 : Math.PI, {
    name: 'School crossing', size: [.43, 2.58, .45], mass: 57, signal: true,
    model: (b, draft) => b.at(0, 0, 0, Math.PI, () => crosswalk(b, draft)),
    shapes: [{ kind: 'post', r: .137, h: 2.58 }, { kind: 'box', half: [.23, .32, .14], at: [0, .81, -.105] }],
  })
  const m = new Machine(s, post, 'School crossing', 'Press', [0, 1.12, .253])
  function light(key: string, build: (b: Batch) => void) {
    return m.part('school-' + key, b => b.at(0, 0, 0, Math.PI, () => build(b)))
  }
  const go = light('walk', b => walkLight(b, true))
  const hand = light('stop', b => walkLight(b, false))
  const wait = light('wait', waitingLight)
  m.use = person => {
    school.call()
    m.play('tick')
    person.say(school.walk ? 'Walk' : 'Crossing requested')
  }
  m.available = () => !school.waiting && !school.walk
  return () => {
    const on = !post.displaced
    go.show(on && school.walk)
    hand.show(on && !school.walk && (!school.clearing || s.time % .6 < .36))
    wait.show(on && school.waiting)
  }
}

interface Control {
  heads: Head[]
  school?: School
  buttons?: (() => void)[]
  dark: boolean
}

export class Lights {
  readonly controls = new Map<Junction, Control>()
  readonly schools: School[] = []
  private readonly site: Site

  constructor(s: Site) {
    this.site = s
    for (const j of junctions) {
      if (!signalled(j)) continue
      const heads: Head[] = []
      for (const out of j.exits) {
        const into = out.to.exits.find(e => e.to === j)!
        heads.push(head(s, into))
        if (j.school) continue
        const d = width(j, !!out.dx) + 1.41
        zebra(s.scenery, j.x + d * out.dx, j.z + d * out.dz, !!out.dx, out.half)
      }
      const signal: Control = { heads, dark: false }
      if (j.school) {
        const school = signal.school = new School(j)
        signal.buttons = [pushButton(s, school, -1), pushButton(s, school, 1)]
        this.schools.push(school)
      }
      this.controls.set(j, signal)
    }
  }

  reset() {
    for (const school of this.schools) school.reset()
    this.draw()
  }

  /** A person approaching a striped school crossing makes the same
   * request as a player. Don't begin a walk while the hand is flashing. */
  permission(p: Point) {
    for (const school of this.schools) {
      if (p.x !== school.at.x || p.z !== school.at.z) continue
      if (school.walk) return true
      school.call()
      return false
    }
    return true
  }

  color(j: Junction, across: boolean) {
    const control = this.controls.get(j)
    if (!control) return
    return control.school?.light ?? (control.dark ? undefined : aspect(j, across, this.site.time))
  }

  step(h: number, occupied: (j: Junction) => boolean, walker?: Point, driver?: Point) {
    for (const [j, control] of this.controls) {
      const school = control.school
      if (!school) continue
      const walk = school.walk
      const blocked = !!driver && Math.abs(driver.x - j.x) < 3.1 && Math.abs(driver.z - j.z) < LANE + .8
      school.step(h, occupied(j) || blocked, !!walker && school.includes(walker))
      if (school.walk && !walk && Math.hypot(this.site.eye.x - j.x, this.site.eye.z - j.z) < 22)
        this.site.sound.play('tick', { at: control.heads[0]!.thing.home.p, k: .72 })
    }
    this.draw()
  }

  private draw() {
    for (const [j, control] of this.controls) {
      control.dark = control.heads.some(head => head.thing.displaced)
      for (const h of control.heads) h.show(control.dark ? undefined : this.color(j, h.across))
      control.buttons?.forEach(update => update())
    }
  }
}
