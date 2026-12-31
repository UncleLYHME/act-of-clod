import { LOOK } from '../../gfx/surface.ts'
import type { Batch } from '../../gfx/batch.ts'
import { CONTENTS } from '../../physics/physics.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { point, type Footprint } from './blocks.ts'

export type Furniture = (b: Batch, draft: boolean) => void
export interface Fit {
  name: string
  size: readonly [number, number, number]
  model: Furniture
  shapes?: Shape[]
  mass?: number
  price?: number
  finish?: string
  signal?: boolean
}

/** A switch or lamp inherits its cabinet's setting. A signal has no
 * cutoff, so even its tiny lit parts stay with the pole. */
export const ranges = new WeakMap<Thing, 'room' | 'street'>()
export function exposure(room: Footprint, right: number, front: number) {
  return !room.openAir && Math.abs(right) < room.w / 2 && Math.abs(front) < room.d / 2 ? 'room' : 'street'
}

/** Model from floor level, centre the moving body on the load. */
export function fit(s: Site, room: Footprint, right: number, front: number, turn: number, spec: Fit) {
  const { x, z } = point(room, right, front)
  const yaw = Math.atan2(room.sin, room.cos) + turn
  const { model, name, size: [w, h, d], price, shapes, mass = 27 } = spec
  const at = [x, .018 + h / 2, z] as const
  const make = (draft: boolean) => (b: Batch) => b.at(0, -h / 2, 0, 0, () => model(b, draft))
  const range = spec.signal ? undefined : exposure(room, right, front)
  const id = s.goods.of('fit-' + name + (spec.finish ?? ''), make(false), at, yaw, make(true), range)
  const thing = s.add({
    name, cover: 'contents', value: price ?? 260, nature: 'bolted', groups: CONTENTS, at, ry: yaw, mass,
    grip: Math.max(8, .68 * mass), bounce: .14, shapes: shapes ?? [{ kind: 'box', half: [w / 2, h / 2, d / 2] }],
    skin: { place: (p, q) => s.goods.place(id, p, q), show: on => s.goods.show(id, on) },
    debris: { bit: 'crumb', color: [0xe0ad72, 0x7c5034, 0x725034], n: 14 },
  })
  if (range) ranges.set(thing, range)
  return thing
}

function chair(b: Batch, draft: boolean) {
  b.box(.555, .086, .542, 0, .447, 0, 0x38565c, LOOK.matte, 0)
    .box(.584, .286, .065, 0, .823, -.226, 0x20585c, LOOK.paint, 0, { rx: -.113 })
  for (const e of [-1, 1]) {
    b.box(.054, .78, .063, .225 * e, .39, -.204, 0xdaac6a, LOOK.wood, 0)
    b.box(.054, .41, .054, .225 * e, .205, .21, 0xdaac6a, LOOK.wood, 0)
    if (!draft) b.box(.036, .045, .42, .22 * e, .205, 0, 0xdaac6a, LOOK.wood, 0)
  }
}

export function readingChair(s: Site, room: Footprint, x: number, z: number, turn: number) {
  const t = fit(s, room, x, z, turn, { name: 'Reading chair', size: [.56, .98, .55], model: chair, mass: 9, price: 65 })
  return s.fixtures.add(t, 'seat', 0, 0, .043)
}
