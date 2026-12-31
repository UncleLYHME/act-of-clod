import { CONTENTS } from '../../physics/physics.ts'
import type { Skin, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { doorLeaf, doorPaint } from '../joinery.ts'
import { ITEMS, type ItemKey } from '../rooms/items.ts'
import { furnitureBounce, type Tint } from '../rooms/item.ts'
import { cafe, market, records } from './retail.ts'
import { office } from './office.ts'
import { warehouse } from './dispatch.ts'
import { television } from './entertainment.ts'
import { pharmacist, florist } from './specialists.ts'
import { studio } from './studio.ts'
import { bookshop } from './bookshop.ts'
import { bookcase } from './stacks.ts'
import { exposure, ranges } from './fittings.ts'
import { point, type Footprint, type Lot } from './blocks.ts'

/** The skin and the body share an origin. A disturbed item is no longer
 * part of the scene dressing. Reset returns it to its original position. */
export function skin(s: Site, id: number): Skin {
  return { place: (p, q) => s.goods.place(id, p, q), show: on => s.goods.show(id, on) }
}
type At = readonly [number, number, number]
export interface Entrances {
  glazed: Thing[]
  timber: Thing[]
}

export function entrance(s: Site, doors: Entrances, name: string, x: number, z: number, ry: number, opening: number, glazed: boolean, style: number) {
  const w = 1.44, h = opening - .07, at: At = [x, opening / 2, z]
  const id = s.goods.of('east-door-' + [style, h, glazed].join('-'), b => doorLeaf(b, w, h, style, glazed), at, ry,
    b => glazed ? b.box(w, h, .08, 0, 0, 0, doorPaint(style), undefined, 0) : doorLeaf(b, w, h, style, false, true), 'street')
  const thing = s.add({
    name: name + ' door', nature: 'bolted', value: glazed ? 340 : 180, cover: 'building',
    at, ry, mass: glazed ? 26 : 18, grip: glazed ? 45 : 34, friction: .5, bounce: .15,
    tally: { what: 'doors', id: -1000 - doors.glazed.length - doors.timber.length },
    shapes: [{ kind: 'box', half: [w / 2, h / 2, .05] }],
    debris: { bit: 'crumb', color: [doorPaint(style), 0xbe945f], n: 14 }, skin: skin(s, id),
    onKnock: t => s.sound.play('door', { at: t.body.translation() }),
  })
  const leaves = glazed ? doors.glazed : doors.timber
  leaves.push(thing)
  return thing
}

const tints: readonly Tint[] = [[0x267678, 0xffcd59], [0xb75b3b, 0xfee7c0], [0x446186, 0x90bbaa], [0x95506a, 0xe2c488]]
/** A subset of the existing furniture catalogue, one rigid body per
 * piece. Furniture stands on its feet until struck or picked up. */
export function furnishing(s: Site, key: ItemKey, at: readonly [number, number, number], ry: number,
  tone = 0, range: 'room' | 'street' = 'street'): Thing {
  const item = ITEMS[key], [w, h, d] = item.half, tint = tints[tone % tints.length]!
  const p: At = [at[0], at[1] + h, at[2]]
  const id = s.goods.of('east-' + key + (item.build.length > 1 ? tint[0] : ''), b => item.build(b, tint), p, ry,
    b => b.box(w * 1.95, h * 1.96, d * 1.92, 0, 0, 0, tint[0], undefined, 0), range)
  const thing = s.add({ name: item.name, cover: item.cover ?? 'contents', value: item.value, groups: CONTENTS,
    nature: 'bolted', mass: item.mass, grip: Math.max(9, item.mass * .66), spring: item.spring, bounce: furnitureBounce(item),
    at: p, ry, shapes: item.shapes ?? [{ kind: 'box', half: item.half }],
    debris: item.debris, skin: skin(s, id), onKnock: item.sound && (t => s.sound.play(item.sound!, { at: t.body.translation() })),
  })
  ranges.set(thing, range)
  s.fixtures.furniture(thing, key)
  return thing
}

export function furnish(s: Site, l: Footprint, tone: number) {
  const ry = Math.atan2(l.sin, l.cos)
  return (key: ItemKey, right: number, front: number, turn = 0) => {
    if (key === 'bookcase') return bookcase(s, l, right, front, turn, 'home', Math.abs(Math.round(l.x + l.z)))
    const { x, z } = point(l, right, front)
    return furnishing(s, key, [x, .018, z], ry + turn, tone, exposure(l, right, front))
  }
}

const study: readonly ItemKey[] = ['bookcase', 'wardrobe', 'desk', 'upright', 'gramophone', 'cabinet', 'desk', 'bookcase']
const right = Math.PI / 2

export function stock(s: Site, l: Lot, index: number) {
  const { variant: v } = l, e = index % 2 ? -1 : 1
  const put = furnish(s, l, (v + index) % 4)
  switch (l.use) {
    case 'house': {
      const sofa = put('sofa', e * -1.86, -.27, e * right)
      const remote = television(s, put('telly', e * 3.31, -.27, -e * right))
      const seat = s.fixtures.near(sofa.home.p)?.find(f => f.thing === sofa)
      if (seat) seat.remote = remote
      put(study[v]!, -e * 2.39, -3.08)
      put(index % 3 ? 'fridge' : 'washer', e * 2.93, -3.21)
      put((v + index) % 3 ? 'armchair' : 'monstera', e * 2.7, 2.55, -e * 2.3)
      break
    }
    case 'shop': {
      if (v === 0 || v === 4) return cafe(s, l, put)
      if (v === 2) return bookshop(s, l, index, put)
      if (v === 3) return records(s, l, put)
      if (v === 7) return market(s, l, put, index)
      if (v === 1) return pharmacist(s, l, put)
      if (v === 5) return florist(s, l, put, index)
      return studio(s, l, put, index)
    }
    case 'office': return office(s, l, put)
    case 'shed': return warehouse(s, l, put)
  }
}
