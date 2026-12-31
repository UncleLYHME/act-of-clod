import { Vector3 } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../../gfx/surface.ts'
import { CONTENTS, RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { ItemKey } from '../rooms/items.ts'
import { point, type Lot } from './blocks.ts'
import type { furnish } from './contents.ts'
import { fit } from './fittings.ts'
import { Machine } from './machine.ts'

const yellow = 0xe9a936, iron = 0x2e3a46, silver = 0x929997, black = 0x26313d
const stripe: Look = [.687, .11, .008, PATTERN.stripes]
const right = Math.PI / 2
const beltArea = new RAPIER.Cuboid(1.93, .058, .397)
const work: readonly ItemKey[] = ['sawbox', 'sacks', 'engine', 'boxes', 'barrels', 'engine']
const labels = ['Timber', 'Freight', 'Castings', 'Pears', 'Enamel', 'Spares']
const bands = [0xbb642c, 0x405679, 0x525465, 0x47804d, 0xbc4143, 0x376365]

function conveyor(b: Batch, draft: boolean) {
  b.box(4.027, .32, 1.057, 0, .633, 0, yellow, LOOK.enamel, .025)
    .box(3.997, .081, .938, 0, .812, 0, black, LOOK.rubber, .012)
    .box(.549, .295, .103, .297, .652, .537, iron, LOOK.metal, .01)
    .cyl(.074, .072, .075, .383, .663, .589, 0x71c343, LOOK.glow, 10, { rx: right })
    .cyl(.064, .07, .073, .194, .663, .589, 0xdd4d29, LOOK.gloss, 10, { rx: right })
  for (const e of [-1, 1]) {
    b.box(.205, .542, .92, e * 1.632, .27, 0, iron, LOOK.metal, 0)
    if (draft) continue
    b.box(.327, .044, 1.101, e * 1.632, .022, 0, silver, LOOK.metal, 0)
    b.cyl(.174, .174, 1.105, 1.872 * e, .68, 0, iron, LOOK.metal, 12, { rx: right })
    for (const d of [-1, 1]) {
      b.cyl(.096, .096, .051, e * 1.872, .68, d * .55, silver, LOOK.metal, 9, { rx: right })
      b.box(.87, .139, .027, e * 1.102, .654, d * .523, yellow, stripe, 0)
    }
  }
  if (!draft) for (let i = 0; i < 11; i++) {
    b.cyl(.037, .037, 1.071, (i - 5) * .307, .541, 0, iron, LOOK.metal, 7, { rx: right })
  }
}

/** Real parcels, sleeping on the belt until something moves them.
 * Once unloaded, any other loose object can be thrown in their place. */
function parcel(s: Site, l: Lot, x: number, z: number) {
  const p = point(l, x, z), at = [p.x, 1.15, p.z] as const, v = l.variant
  const model = s.goods.of('parcel-' + v, b => {
    b.box(.689, .554, .578, 0, 0, 0, v === 2 ? 0x958677 : 0xc99462, LOOK.wood, .014)
      .box(.696, .56, .104, 0, 0, 0, bands[v]!, LOOK.matte, .005)
      .box(.124, .56, .584, 0, 0, 0, bands[v]!, LOOK.matte, .006)
      .box(.171, .115, .012, .166, .119, .289, 0xffefd0, LOOK.matte, .003)
    for (const e of [-1, 0, 1]) b.box(e ? .107 : .132, .011, .013, .162, .12 + e * .021, .297, black, LOOK.matte, 0)
  }, at, l.ry, true, 'room')
  s.add({ name: labels[v]! + ' crate', nature: 'loose', cover: 'contents', value: 92, groups: CONTENTS, mass: 7,
    at, ry: l.ry, friction: .61, bounce: .19, shapes: [{ kind: 'box', half: [.347, .28, .292] }],
    skin: { show: on => s.goods.show(model, on), place: (p, q) => s.goods.place(model, p, q) },
    debris: { bit: 'crumb', color: [0xbd7a38, 0xcf9754], n: 8 } })
}

export function dispatcher(s: Site, l: Lot) {
  const thing = fit(s, l, -4.23, 1.84, 0, { name: 'Dispatch belt', model: conveyor, size: [4.1, .853, 1.12], mass: 115 })
  for (const x of [-5.69, -4.582, -3.447]) parcel(s, l, x, 1.84)
  const m = new Machine(s, thing, 'Dispatch belt', 'Start', [.383, .663, .617])
  m.eyeLevel = .939
  const tread = m.part('moving belt', b => {
    for (let j = -5; j <= 5; j++) b.box(.066, .01, .918, .344 * j, 0, 0, silver, LOOK.metal, 0)
  })
  const light = m.part('green button', b => b.cyl(.077, .077, .024, 0, 0, 0, 0x95ff6a, LOOK.lamp, 12, { rx: right }),
    .383, .663, .628)
  m.power(light)
  const across = new Vector3(l.cos, 0, -l.sin), middle = thing.home.p.clone().setY(.909)
  const moving = new Set<Thing>(), velocity = new Vector3()
  function halt() {
    light.show(false)
    tread.show(false)
    m.stop('Start')
    m.play('clink')
  }
  m.use = () => {
    if (m.verb === 'Stop') return halt()
    m.play('putter', .56)
    light.show()
    m.run((t, h) => {
      if (t > 3.58) return halt()
      const travel = Math.min(t * 2.31, t * t * 8.5)
      tread.pose((travel % .344) - .172, .858, 0).show()
      // End the push when the load leaves the belt. Do not fight a
      // collision or affect a person or car passing the loading bay.
      moving.clear()
      s.physics.world.intersectionsWithShape(middle, thing.home.q, beltArea, c => {
        const owner = s.physics.ownerOf(c)
        if (owner?.kind === 'thing' && owner.thing.spec.cover === 'contents' && owner.thing.body.isDynamic()) moving.add(owner.thing)
        return true
      }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, thing.body)
      for (const load of moving) {
        velocity.copy(load.body.linvel())
        const push = Math.min(14 * h, 2.31 - velocity.dot(across))
        if (push > 0) load.body.setLinvel(velocity.addScaledVector(across, push), true)
      }
    }, 'Stop')
  }
  return m
}

export function warehouse(s: Site, l: Lot, put: ReturnType<typeof furnish>) {
  const control = dispatcher(s, l)
  for (const side of [-1, 1]) {
    put(work[l.variant]!, side * 5.42, -4.516, -side * right)
    put('stock', side * 5.94, -2.162, -side * right)
    for (const z of [-4.307, -2.176]) put(side < 0 ? 'boxes' : 'barrels', side * 3.647, z)
  }
  put('sacks', -5.923, -.338)
  for (const z of [.296, 2.422, 4.49]) {
    put(z < 2 ? 'stock' : 'boxes', 5.941, z, -right)
    put(z < 3 ? 'barrels' : 'sacks', 3.712, z)
  }
  return control
}
