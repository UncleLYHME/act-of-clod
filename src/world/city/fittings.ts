import type { Batch } from '../../gfx/batch.ts'
import { CONTENTS } from '../../physics/physics.ts'
import type { Shape } from '../../physics/thing.ts'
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
}

/** Model from floor level, centre the moving body on the load. */
export function fit(s: Site, room: Footprint, right: number, front: number, turn: number, spec: Fit) {
  const { x, z } = point(room, right, front)
  const yaw = Math.atan2(room.sin, room.cos) + turn
  const { model, name, size: [w, h, d], price, shapes, mass = 27 } = spec
  const at = [x, .018 + h / 2, z] as const
  const make = (draft: boolean) => (b: Batch) => b.at(0, -h / 2, 0, 0, () => model(b, draft))
  const id = s.goods.of('fit-' + name + (spec.finish ?? ''), make(false), at, yaw, make(true))
  return s.add({
    name, cover: 'contents', value: price ?? 260, nature: 'bolted', groups: CONTENTS, at, ry: yaw, mass,
    grip: Math.max(8, .68 * mass), bounce: .14, shapes: shapes ?? [{ kind: 'box', half: [w / 2, h / 2, d / 2] }],
    skin: { place: (p, q) => s.goods.place(id, p, q), show: on => s.goods.show(id, on) },
    debris: { bit: 'crumb', color: [0xe0ad72, 0x7c5034, 0x725034], n: 14 },
  })
}
