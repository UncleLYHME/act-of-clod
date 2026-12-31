import { MathUtils, Quaternion, Vector3 } from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../../gfx/surface.ts'
import { RAPIER } from '../../physics/physics.ts'
import type { Site } from '../context.ts'
import { TIDE } from '../harbour/chart.ts'
import { bench, bin } from '../props.ts'
import { lamp } from '../streetlight.ts'
import { furnishing, skin } from './contents.ts'
import { derrick, fall, spreader, trolley } from './derrick.ts'
import { fit } from './fittings.ts'
import { cargoBox, riverBarge } from './freight.ts'
import { Machine } from './machine.ts'
import { outside, pad, tree } from './outside.ts'

const quay = 198.74, ship = 191.49, z = 162, across = -Math.PI / 2
const deck = TIDE + .81, high = 5.96, duration = 8.1
const red = 0xd45734, amber = 0xf6b433, steel = 0x29414c, jade = 0x1a7c7b
const hatch: Look = [.746, .08, .008, PATTERN.stripes]
const ease = MathUtils.smoothstep

function container(s: Site, x: number, y: number, z: number, yaw: number, paint: number, hoisted = false) {
  const at = [x, y, z] as const
  const model = (draft: boolean) => (b: Batch) => cargoBox(b, draft, paint)
  const id = s.goods.of('container' + paint, model(false), at, yaw, model(true))
  return s.add({ name: 'Freight container', nature: hoisted ? 'moved' : 'loose', cover: 'street',
    value: 1880, at, ry: yaw, mass: 610, grip: 1860, friction: .68, bounce: .032,
    shapes: [{ kind: 'box', half: [2.7, 1.2, 1.15] }], skin: skin(s, id),
    debris: { color: [paint, amber, steel], bit: 'shard', n: 17 },
  })
}

function controls(b: Batch, draft: boolean) {
  b.box(.66, .125, .58, 0, .063, 0, steel, LOOK.metal, 0)
    .box(.347, .951, .36, 0, .58, 0, amber, LOOK.paint, 0)
    .box(.743, .5, .565, 0, 1.045, 0, amber, LOOK.paint, .03)
    .box(.669, .367, .035, 0, 1.063, .29, steel, LOOK.metal, 0)
    .cyl(.107, .111, .103, 0, 1.067, .343, red, LOOK.gloss, 12, { rx: Math.PI / 2 })
  if (draft) return
  b.box(.479, .21, .372, 0, .43, 0, steel, hatch, 0)
    .cyl(.078, .097, .14, 0, 1.355, 0, 0x336253, LOOK.gloss, 10)
    .box(.732, .053, .572, 0, 1.285, 0, steel, LOOK.metal, .012)
  for (const e of [-1, 1]) {
    b.box(.107, .107, .035, .207 * e, 1.073, .325, 0xffdf89, LOOK.gloss, .006, { rz: Math.PI / 4 })
      .box(.12, .08, .04, .207 * e, 1.073 - e * .032, .33, steel, LOOK.metal, 0)
  }
}

function cableGear(s: Site) {
  const model = (build: (b: Batch) => void) => {
    const b = new Batch()
    build(b)
    const obj = b.mesh()
    obj.rotation.y = across
    s.scene.add(obj)
    return obj
  }
  const block = model(spreader), lines = model(fall), cart = model(trolley)
  return (p: Vector3) => {
    block.position.copy(p)
    lines.position.set(p.x, p.y + 3.78, p.z)
    lines.scale.y = 12.89 - lines.position.y
    cart.position.set(p.x, 0, p.z)
  }
}

/** Both berths use the same box. Hoist, traverse, lower. The shoes must
 * be clear of the river wall before the trolley can leave either berth. */
function hoist(s: Site) {
  const b = new Batch(), shapes = derrick(b)
  s.add({ name: 'Port Excess crane', nature: 'fixed', cover: 'street', value: 8600,
    at: [203.9, 0, z], ry: across, object: b.mesh(), shapes })
  const load = container(s, ship, deck + 1.216, z, across, red, true)
  const station = fit(s, outside, 204.56, z, -across, { name: 'Crane controls', size: [.743, 1.33, .58], model: controls, mass: 148 })
  const m = new Machine(s, station, 'Quay crane', 'Unload', [0, 1.067, .392])
  const beacon = m.part('gantry beacon', b => b.cyl(.084, .098, .143, 0, 0, 0, 0xffb84e, LOOK.lamp, 12), 0, 1.356, 0)
  const cable = cableGear(s)
  const location = m.watch = load.home.p.clone()
  const next = new Vector3(), rotation = new Quaternion(), space = new RAPIER.Cuboid(1.175, 1.201, 2.734)
  let phase = 0, direction = 1
  const stop = (label?: string) => {
    beacon.show(false)
    if (load.state === 'home') load.before.setScalar(0)
    m.stop(label)
  }
  m.resetWith(() => {
    direction = 1
    phase = 0
    load.before.setScalar(0)
    cable(location.copy(load.home.p))
  })
  m.available = () => load.state === 'home'
  m.power(beacon)
  m.onPowerLoss = () => { if (load.state === 'home') load.before.setScalar(0) }
  m.use = guest => {
    if (m.verb === 'Stop') {
      stop('Resume')
      m.play('clink')
      return
    }
    if (load.state !== 'home') return stop()
    m.play('hydraulics')
    m.run((t, h) => {
      if (!h) return
      if (load.state !== 'home') return stop()
      const at = MathUtils.clamp(phase + h * direction, 0, duration)
      const x = MathUtils.lerp(ship, quay, ease(at, 2.38, 5.41))
      const y = MathUtils.lerp(deck + 1.216, high, ease(at, .17, 2.38)) - (high - 1.225) * ease(at, 5.41, duration)
      next.set(x, y, z)
      // A dropped parcel, person or car on the marked patch can stop
      // the hoist. Keep the exact phase so a restart never snaps through.
      if (s.physics.world.intersectionWithShape(next, rotation, space, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined, undefined, load.body)) {
        m.play('denied', .37)
        guest.say('Clear the cargo bay')
        return stop('Resume')
      }
      phase = at
      beacon.show(t % .56 < .33)
      load.before.copy(next).sub(load.body.translation()).multiplyScalar(1 / h)
      load.body.setNextKinematicTranslation(next)
      cable(location.copy(next))
      if (phase === duration || phase === 0) {
        direction *= -1
        stop(direction > 0 ? 'Unload' : 'Load')
        m.play('bell', .54)
      }
    }, 'Stop')
  }
  return { load, m }
}

function piles(s: Site) {
  const paint = [red, jade, amber, 0x315a94, 0xb94c38]
  for (const [row, depth] of [[147, 3], [177, 2], [191, 3]] as const) {
    for (let i = 0; i < depth; i++) {
      const x = 209 + 6.11 * i
      for (let j = 0; j <= i; j++) {
        const tint = paint[(row + i + 2 * j) % paint.length]!
        container(s, x, 1.2 + 2.4 * j, row, 0, tint)
      }
    }
  }
  for (const d of [-1, 1]) {
    for (const i of [-1, 0, 1]) furnishing(s, i ? 'barrels' : 'boxes', [218 + i * 2.16, .013, z + 6.87 * d], d < 0 ? 0 : Math.PI)
    lamp(s, [225.25, z + 8.35 * d], 0)
    lamp(s, [202, z + 10.5 * d], 0)
  }
}

export function cargoYard(s: Site) {
  pad(s, 213.39, 172, 26.68, 53.4, 0x9c938b, .005, LOOK.setts)
  for (const e of [-1, 1]) {
    pad(s, 214.06, z + e * 4.92, 25.56, .131, amber, .011, LOOK.paint)
    pad(s, quay + e * 1.52, z, .28, 6.54, amber, .018, hatch)
    pad(s, quay, z + e * 3.14, 3.13, .28, amber, .018, hatch)
  }
  const at = [ship, TIDE, z] as const
  s.goods.of('river barge', b => riverBarge(b, false), at, across, b => riverBarge(b, true))
  s.add({ name: 'Barge', nature: 'fixed', value: 1650, cover: 'street', at, ry: across,
    shapes: [{ kind: 'box', half: [6.54, .665, 2.716], at: [0, .145, 0] }] })
  piles(s)
  // Leave the break in the river wall south of the crane clear.
  bench(s, [202.3, 181, across])
  bench(s, [202.3, 189, across])
  bin(s, [202.3, 184])
  for (const [i, zz] of [146, 177, 186.4, 194].entries()) tree(s, { x: 204.98, z: zz }, 'plane', i)
  return hoist(s)
}
