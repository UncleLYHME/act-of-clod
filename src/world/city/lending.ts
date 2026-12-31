import { Vector3, type Quaternion } from 'three'
import type { Thing } from '../../physics/thing.ts'
import { CONTENTS } from '../../physics/physics.ts'
import type { Site } from '../context.ts'
import type { Fixture } from '../fixtures.ts'
import { hardback, type Edition } from './editions.ts'

/** One circulating copy. Its shape is disabled in the display slot and
 * in the reader's hand. Dropping it enables that same body in the world. */
export class Volume {
  readonly title: Edition
  readonly shelf: Fixture
  readonly thing: Thing
  private readonly s: Site
  private readonly closed: number
  private readonly spread: number
  private reading = false
  location: 'shelf' | 'held' | 'loose' = 'shelf'

  constructor(s: Site, shelf: Fixture, title: Edition) {
    this.s = s
    this.title = title
    this.shelf = shelf
    const at = shelf.at.toArray(), ry = shelf.yaw
    const cover = this.closed = s.goods.of('bound-' + title.color, b => hardback(b, title.color), at, ry, true, 'room')
    this.spread = s.goods.of('spread-' + title.color, b => hardback(b, title.color, true), at, ry, true, 'room')
    s.goods.show(this.spread, false)
    this.thing = s.add({ name: title.title, cover: 'contents', nature: 'loose', groups: CONTENTS, value: 24, mass: .68,
      at, ry, offstage: 'carried', friction: .75, bounce: .21, damping: .88,
      shapes: [{ kind: 'box', half: [.122, .167, .036] }],
      skin: { place: (p, q) => s.goods.place(cover, p, q), show: on => s.goods.show(cover, on) },
      onReset: () => {
        this.location = 'shelf'
        this.open(false)
        s.fixtures.loose.delete(this)
      },
      debris: { bit: 'paper', color: [0xfff1c6, title.color], n: 5 },
      onKnock: t => s.sound.play('paper', { at: t.body.translation(), k: .5 }),
    })
    this.thing.ride()
  }

  private open(open: boolean) {
    if (open === this.reading) return
    this.reading = open
    this.s.goods.show(this.closed, !open)
    this.s.goods.show(this.spread, open)
  }

  show(p: Vector3, q: Quaternion, open: boolean) {
    this.open(open)
    if (open) this.s.goods.place(this.spread, p, q)
    else this.thing.carried(p, q)
  }

  take() {
    this.location = 'held'
    this.s.fixtures.loose.delete(this)
    this.thing.ride()
  }

  drop(p: Vector3, q: Quaternion, velocity: Vector3) {
    this.open(false)
    this.location = 'loose'
    this.s.fixtures.loose.add(this)
    this.thing.alight(p, q, velocity)
    this.thing.body.setAngvel({ x: 1.28, y: -2.4, z: 1.9 }, true)
    this.thing.sync()
  }

  spill() {
    const { at, thing: rack } = this.shelf
    const out = new Vector3(0, 0, 1).applyQuaternion(rack.home.q)
    this.drop(at.clone().addScaledVector(out, .14), this.thing.home.q, out.multiplyScalar(1.7))
  }
}
