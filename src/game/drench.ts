import type { Vector3 } from 'three'
import { FEET, RAPIER } from '../physics/physics.ts'
import { BASIN_Z, RIM, WATER } from '../world/basin.ts'
import { shallows, TIDE } from '../world/harbour/chart.ts'
import { WASH } from '../world/layout.ts'
import type { Game } from './game.ts'

const sky = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })

/** A little platform canopy can keep the passenger dry even with
 * rain falling all around. Test against the roof that's still there. */
function covered(g: Game, p: Vector3): boolean {
  sky.origin.x = p.x
  sky.origin.y = p.y + .23
  sky.origin.z = p.z
  const physics = g.physics
  return !!physics.world.castRay(sky, 12, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET,
    undefined, undefined, c => physics.ownerOf(c)?.kind === 'thing')
}

/** Use the same waterline as the ripples. A deck stays above the
 * water and an occupant stays under cover in the wash. */
export function drench(g: Game, p: Vector3, shelter: boolean, driving: boolean) {
  const { damp, head } = g.doll
  head.squint = false
  if (g.state.kind !== 'flight') {
    if (g.state.kind !== 'claim') {
      if (damp.level) damp.clear()
      if (damp.brolly) damp.brolly.stow = false
    }
    return null
  }
  const { town } = g
  const { sprinkler } = town.railway
  const under = shelter || driving || (!!damp.brolly || !!g.climate.noise) && covered(g, p)
  const rain = under ? 0 : g.climate.noise
  if (damp.brolly) {
    const foot = g.state.fling.foot
    damp.brolly.stow = under || !!(foot?.drive.busy || foot?.doorway.busy || foot?.doorway.action)
  }
  const basin = p.x ** 2 + (p.z - BASIN_Z) ** 2 < RIM ** 2
  const line = !driving && p.y < 2.19 ? (basin ? WATER : shallows(p.x, p.z) ? TIDE : 0) : 0
  if (line) town.footprints.immerse(g.ragdoll, line, g.doll.soles)
  const fountain = basin && town.spout.erupting && p.y < 7 && p.y > WATER - .28
  const arch = Math.abs(p.x - WASH.x) < 2.16 && Math.abs(Math.abs(p.z - WASH.z) - WASH.gate) < .734 && p.y < 3.93
  const spray = driving ? 0 : fountain ? 1 : arch ? town.wash.cycle.spray : town.districts.works.wet(p)
  const spot = driving ? null : sprinkler.spot
  head.squint = !driving && (sprinkler.splashedFace || spray > .42)
  return { line, spray, rain, spot }
}

/** The sleeves and trucks are now in their final drawn positions. */
export function weatherOnClothes(g: Game, wet: ReturnType<typeof drench>, dt: number) {
  const { damp, soles } = g.doll
  g.climate.cover(damp.brolly)
  if (!wet) return
  damp.step(dt, wet.line, wet.spray, wet.rain, wet.spot, g.particles)
  if (soles?.kind === 'skates') {
    const foot = g.state.kind === 'flight' && g.state.fling.foot
    const moving = foot && !foot.drive.car && !foot.drive.busy && g.walker.grounded && !g.walker.onStairs && !g.town.indoors(g.walker.pos)
    g.town.footprints.roll(moving ? soles : undefined, g.walker.grip)
  }
}
