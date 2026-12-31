import { CONTENTS } from '../../physics/physics.ts'
import type { Skin, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { doorLeaf, doorPaint } from '../joinery.ts'
import { ITEMS, type ItemKey } from '../rooms/items.ts'
import type { Tint } from '../rooms/item.ts'
import { bookshop } from './bookshop.ts'
import { bookcase } from './stacks.ts'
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
    b => glazed ? b.box(w, h, .08, 0, 0, 0, doorPaint(style), undefined, 0) : doorLeaf(b, w, h, style, false, true))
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
export function furnishing(s: Site, key: ItemKey, at: readonly [number, number, number], ry: number, tone = 0): Thing {
  const item = ITEMS[key], [w, h, d] = item.half, tint = tints[tone % tints.length]!
  const p: At = [at[0], at[1] + h, at[2]]
  const id = s.goods.of('east-' + key + (item.build.length > 1 ? tint[0] : ''), b => item.build(b, tint), p, ry,
    b => b.box(w * 1.95, h * 1.96, d * 1.92, 0, 0, 0, tint[0], undefined, 0))
  const thing = s.add({ name: item.name, cover: item.cover ?? 'contents', value: item.value, groups: CONTENTS,
    nature: 'bolted', mass: item.mass, grip: Math.max(9, item.mass * .66), spring: item.spring, bounce: item.bounce ?? .2,
    at: p, ry, shapes: item.shapes ?? [{ kind: 'box', half: item.half }],
    debris: item.debris, skin: skin(s, id), onKnock: item.sound && (t => s.sound.play(item.sound!, { at: t.body.translation() })),
  })
  s.fixtures.furniture(thing, key)
  return thing
}

export function furnish(s: Site, l: Footprint, tone: number) {
  const ry = Math.atan2(l.sin, l.cos)
  return (key: ItemKey, right: number, front: number, turn = 0) => {
    if (key === 'bookcase') return bookcase(s, l, right, front, turn, 'home', Math.abs(Math.round(l.x + l.z)))
    const { x, z } = point(l, right, front)
    return furnishing(s, key, [x, .018, z], ry + turn, tone)
  }
}

const wares: readonly (readonly [ItemKey, ItemKey, ItemKey])[] = [
  ['breadrack', 'mixer', 'bagels'], ['stock', 'cooler', 'cabinet'],
  ['bookcase', 'bookpile', 'bookcase'], ['speaker', 'gramophone', 'drums'],
  ['coffee', 'cake', 'dining'], ['flowers', 'cactus', 'monstera'],
  ['easel', 'statue', 'easel'], ['stock', 'cheese', 'fishcounter'],
]
const study: readonly ItemKey[] = ['bookcase', 'wardrobe', 'desk', 'upright', 'gramophone', 'cabinet', 'desk', 'bookcase']
const industry: readonly ItemKey[] = ['sawbox', 'sacks', 'engine', 'boxes', 'barrels', 'engine']
const right = Math.PI / 2

export function stock(s: Site, l: Lot, index: number) {
  const { variant: v } = l, e = index % 2 ? -1 : 1
  const put = furnish(s, l, (v + index) % 4)
  switch (l.use) {
    case 'house':
      put('sofa', e * -1.86, -.27, e * right)
      put('telly', e * 3.31, -.27, -e * right)
      put(study[v]!, -e * 2.39, -3.08)
      put(index % 3 ? 'fridge' : 'washer', e * 2.93, -3.21)
      put((v + index) % 3 ? 'armchair' : 'monstera', e * 2.7, 2.55, -e * 2.3)
      break
    case 'shop': {
      if (v === 2) return bookshop(s, l, index, put)
      const stock = wares[v]!
      put('desk', -2.32, -2.57)
      put(stock[1], -3, -5.05)
      put(stock[2], 2.1, -4.95)
      for (const side of [-1, 1]) {
        put(stock[0], side * 4.86, -2, -side * right)
        put(stock[2], side * 4.86, 1.3, -side * right)
        put(v === 4 ? 'dining' : stock[1], side * 2.55, 2.86)
      }
      break
    }
    case 'office':
      put('desk', 0, -2.95)
      put(v % 2 ? 'papers' : 'cabinet', -3.8, -5)
      put('copier', 4.72, -4.82)
      put('cooler', -5.5, -.2)
      put(v === 2 ? 'bigstamp' : 'boardroom', 4.44, -.2, right)
      for (const side of [-1, 1]) {
        put('sofa', side * 4.68, 2.28, -side * right)
        put('monstera', side * 5.4, 4.69)
      }
      break
    case 'shed':
      for (const side of [-1, 1]) {
        put(industry[v]!, side * 5.42, -4, -side * right)
        put('stock', side * 5.94, .74, -side * right)
        for (const z of [-2.35, .09, 2.58]) put(side === e ? 'boxes' : 'barrels', side * 3.68, z)
      }
      break
  }
}
