import { PlaneGeometry, type Vector3 } from 'three'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import { place, type Site } from '../context.ts'
import type { Water } from '../harbour/water.ts'
import { address, gap, lots, type Lot } from './blocks.ts'
import { ceiling, opening, structure } from './buildings.ts'
import { distantHouse } from './houses.ts'
import { meetingRoom } from './interiors.ts'
import { shopWalls } from './shopwalls.ts'
import { buildLibrary } from './library.ts'
import { farmersMarket, underCanvas } from './farmers.ts'
import { cargoYard } from './port.ts'
import { Transit } from '../transit/network.ts'
import { Shuttle } from './shuttle.ts'
import { underShelter } from './landings.ts'
import { mountains } from './range.ts'
import { riverWall } from './riverwall.ts'
import { verges } from './verges.ts'
import { frontage } from './frontages.ts'
import { grandSquare } from './square.ts'
import { Parks } from './parks.ts'
import { buildCivic } from './civic.ts'
import { hangGallery } from './gallery.ts'
import { classrooms } from './school.ts'
import { precinct } from './precinct.ts'
import { chamber } from './council.ts'
import { school, police, council, gallery, venues, type Venue } from './venues.ts'
import { lettering } from './lettering.ts'
import { entrance, stock, type Entrances } from './contents.ts'

const sheet = new PlaneGeometry().rotateX(-Math.PI / 2)

function approach(s: Site, l: Lot) {
  const b = s.scenery, home = l.use === 'house', works = l.use === 'shed'
  const front = l.d / 2, length = l.path - front
  b.at(l.x, 0, l.z, l.ry, () => {
    if (!home) {
      // Pave the whole apron. Leave room on each side of the shop
      // entrance for a display, a bike rack or a table.
      b.put(sheet, works ? 0x988b81 : 0xdac7ab, works ? LOOK.setts : LOOK.paving,
        0, .004, length / 2, { s: [l.w + 1.31, 1, length + l.d + .12] })
      if (works) for (const e of [-1, 1]) b.put(sheet, 0xf6cb63, LOOK.matte, e * 2.5, .012, front + length / 2, { s: [.12, 1, length - .11] })
    } else {
      b.put(sheet, 0xd8c0a1, LOOK.paving, 0, .003, front + length / 2, { s: [1.8, 1, length + .06] })
      b.put(sheet, l.variant % 2 ? 0x93aa65 : 0x89a15a, LOOK.grass, 0, -.012, length / 2, { s: [9.34, 1, l.d + length] })
    }
  })
}

/** World and atlas use the same immutable parcels. No calls to the
 * downtown random stream, which also deals residents and traffic. */
export class EastBank implements Entrances {
  readonly glazed: Thing[] = []
  readonly timber: Thing[] = []
  readonly doors = new Map<Lot, Thing>()
  parks!: Parks
  shuttle!: Shuttle
  transit!: Transit
  private clock?: () => void

  step(h: number) {
    this.clock?.()
    this.parks.step(h)
    this.shuttle.step(h)
    this.transit.step(h)
  }

  *build(s: Site, water: Water) {
    for (const [i, l] of lots.entries()) {
      const { use, variant: v, x, z, ry, d, floors } = l, name = address(l)
      const key = 'east-' + [use, v, floors].join('-')
      s.goods.of(key, b => structure(l, b), [x, 0, z], ry, l.use === 'house'
        ? { draft: b => structure(l, b, true), from: 210, outline: b => distantHouse(b, v) }
        : b => structure(l, b, true))
      s.add({ name, nature: 'fixed', cover: 'building', value: 530, at: [x, 0, z], ry, shapes: structure(l) })
      if (use === 'shop' && v !== 2) {
        s.goods.of('shop-decor-' + v, b => shopWalls(b, v), [x, 0, z], ry,
          b => b.box(11.2, .025, 11.2, 0, .01, 0, 0xceae80, LOOK.wood, 0), 'room')
      }
      if (use === 'office') {
        s.goods.of('office-decor-' + v, b => meetingRoom(b, v), [x, 0, z], ry,
          b => b.box(3.178, .008, 5.528, 0, .029, 1.436, 0xa68065, LOOK.matte, 0), 'room')
      }
      approach(s, l)
      const to = place(x, z, ry)
      if (use !== 'shed') {
        const { x: pane, width, base, top, door, front } = opening(l)
        const [u, , w] = to(0, 0, d / 2 - .08)
        this.doors.set(l, entrance(s, this, name, u, w, ry, door, use !== 'house', v % 4))
        for (const e of [-1, 1]) s.pane({ name: name + ' window', value: use === 'house' ? 140 : 460,
          w: width, h: top - base, at: to(e * pane, (top + base) / 2, front), ry, depth: .054, solid: true })
      }
      if (use !== 'house') lettering(s, l, i)
      stock(s, l, i)
      frontage(s, l, i)
      if (i % 8 === 0) yield
    }
    yield
    this.parks = new Parks(s)
    yield
    buildLibrary(s, this)
    for (const v of [school, police, council, gallery]) {
      yield
      buildCivic(s, this, v)
      switch (v.use) {
        case 'school': classrooms(s); break
        case 'police': precinct(s); break
        case 'gallery': hangGallery(s); break
        case 'council': this.clock = chamber(s); break
      }
    }
    yield
    farmersMarket(s)
    grandSquare(s)
    cargoYard(s)
    this.shuttle = new Shuttle(s, water)
    yield
    this.transit = new Transit(s)
    yield
    riverWall(s)
    mountains(s)
    yield
    yield* verges(s)
  }

  covered(p: Vector3) {
    return this.parks.covered(p) || underCanvas(p) || underShelter(p) || this.shuttle.aboard(p) || this.transit.trains.some(t => t.aboard(p)) || !!this.inside(p)
  }

  inside(p: { x: number; y: number; z: number }): Lot | Venue | undefined {
    if (p.x < 199 || p.y > 5.75) return
    return venues.find(v => p.y < v.height && gap(v, p.x, p.z) < -.08) ?? lots.find(l => Math.abs(l.x - p.x) < 10 && Math.abs(l.z - p.z) < 10 &&
      p.y < ceiling(l) && gap(l, p.x, p.z) < -.06)
  }
}
