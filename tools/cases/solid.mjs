// What you see is what you hit, nobody leaves the set, and the camera stays out of the walls.
import { STUDIO } from '../../src/world/layout.ts'
import { DEPTH, LENGTH, rim, SIDES } from '../../src/world/city/extent.ts'
import { summit, terrain } from '../../src/world/city/terrain.ts'

const diagonal = Math.hypot(LENGTH + 2 * STUDIO.rx, 2 * DEPTH, STUDIO.top)
// The original west half-ellipse and its much wider eastern end are
// joined by straight panels. Measure against their actual lower edges.
const panels = Array.from({ length: SIDES }, (_, i) => rim(i, 1))
  .filter(p => p.x >= 0 && p.x <= LENGTH && p.z > STUDIO.z)
const boundary = `
  const panels = ${JSON.stringify(panels)}
  function radius({ x, z }) {
    const dz = z - (${STUDIO.z})
    if (x <= 0) return Math.hypot(x / ${STUDIO.rx}, dz / ${STUDIO.rz})
    if (x >= ${LENGTH}) return Math.hypot((x - ${LENGTH}) / ${STUDIO.rx}, dz / ${DEPTH})
    const i = panels.findIndex(p => p.x >= x), a = panels[i - 1], b = panels[i]
    return Math.abs(dz) / (a.z + (b.z - a.z) * (x - a.x) / (b.x - a.x) - (${STUDIO.z}))
  }
`

// Sample above the actual mountain rather than below the terrain or
// through the top of the set. Use an independent deterministic set of
// origins so changing a direction cannot bias which slopes get tested.
const heights = Array.from({ length: 500 }, (_, i) => {
  const x = 1060 + (i * 137.3) % 208, z = (i * 238.7) % 576 - 306
  return [x, terrain(x, z), z]
})
const ghosts = (k, district = '') => ({
  name: `solid-${district ? district + '-' : ''}${k}`,
  // compares the picture with the physics along rays fired from all over town
  js: `(() => {
    // things that have just been put somewhere are only there after a step, and what the pool draws only after a picture
    ${district ? `
      clod.game.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      clod.game.play('roam')
      clod.game.stroll(new clod.THREE.Vector3(${district === 'ridge' ? [summit.x, summit.top + .18, summit.z] : [517, .18, 14]}), ${district === 'ridge' ? -1.74 : 1.57}, false, () => {})
      clod.step(25, 1 / 60, false)
    ` : ''}
    clod.step(3, 1 / 60, true)
    const { game, THREE } = clod, { world } = game.physics, ray = new THREE.Raycaster(), meshes = [], bad = {}
    game.scene.updateMatrixWorld(true)
    // confetti, the sling and the player are not part of the town
    const skip = new Set([game.dots, game.sling.seat, game.sling.table, ...game.sling.tapes.map((t) => t.mesh)])
    // Water lets you wade. Check both depths directly, then trace the
    // ordinary rays through to the pontoons, bridge piers and floor.
    const { surface, river } = game.town.harbour.water
    for (const [water, xs, zs] of [[surface, [-38, -6, 6, 38], [-167, -175, -194]], [river, [146, 167, 188], [-240, -120, -45, 44, 228]]]) {
      for (const x of xs) for (const z of zs) {
        const origin = new THREE.Vector3(x, 2.1, z), dir = new THREE.Vector3(0, -1, 0)
        ray.set(origin, dir)
        const tide = ray.intersectObject(water)[0]
        const bed = world.castRay({ origin, dir, pointAt: () => origin }, 3, true)
        if (!water.visible || !tide || !bed || Math.abs(tide.distance + .68 - bed.timeOfImpact) > .01) throw Error('wrong water depth at ' + [x,z])
      }
      skip.add(water)
    }
    game.doll.root.traverse((o) => skip.add(o))
    for (const kind of Object.values(game.particles.kinds)) skip.add(kind.mesh)
    game.scene.traverseVisible((o) => { if (o.isMesh && !skip.has(o)) meshes.push(o) })
    // a cloud is fluffier than what can be hit of it, and nobody can hit the strings
    const sky = game.physics.things.filter((t) => t.name === 'Cloud, on a string'), clouds = sky.map((t) => t.body.translation()), fluff = (p) => clouds.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < 6 && p.y > c.y - 3)
    if (!clouds.length) throw new Error('no clouds')
    // but the middle of every one of them is there
    for (const [i, c] of clouds.entries()) {
      const from = { x: c.x, y: c.y - 5, z: c.z }, hit = world.castRay({ origin: from, dir: { x: 0, y: 1, z: 0 }, pointAt: () => from }, 5, true)
      if (hit?.collider.parent()?.handle !== sky[i].body.handle) throw new Error('nothing holds up the cloud at ' + [c.x, c.y, c.z].map(Math.round))
    }
    ${district === 'ridge' ? `const heights = ${JSON.stringify(heights)}` : ''}
    let n = 0, wrong = 0, i = ${district === 'ridge' ? 18000 : district ? 7500 + k * 5000 : k * 1000}
    const R = (a) => { const s = Math.sin((i += 1) * 12.9898) * 43758.5453; return (s - Math.floor(s)) * a }
    const end = performance.now() + 14000
    while (performance.now() < end && n < 500) {
      ${district === 'ridge' ? `
      const [x, y, z] = heights[n], o = new THREE.Vector3(x, y + 2 + R(Math.min(32, 59 - y)), z)` : district ? `
      const o = new THREE.Vector3(R(830) + 206, 1.5 + R(36), R(540) - 290)
      if (game.town.east.inside(o)) continue` : `
      const o = new THREE.Vector3(R(226) - 113, 1.5 + R(40), R(378) - 209)
      if (Math.hypot(o.x / (74 * Math.sqrt(3)), (o.z + 20) / (122 * Math.sqrt(3))) > 0.9 || game.town.buildings.some((b) => b.near(o.x, o.z, 1) && o.y < b.spec.h + 3)) continue`}
      const d = new THREE.Vector3(R(2) - 1, R(1.3) - 0.8, R(2) - 1).normalize()
      ray.set(o, d)
      const seen = ray.intersectObjects(meshes, false)[0], felt = world.castRay({ origin: o, dir: d, pointAt: () => o }, ${diagonal}, true)
      n++
      if (!felt) { bad['a way out'] = [o, d].flatMap((v) => v.toArray().map((x) => +x.toFixed(1))); wrong++; continue }
      if (!seen || felt.timeOfImpact - seen.distance < 0.75 || fluff(seen.point)) continue
      // skimming past the edge of an awning is not going through it: nobody is as thin as a ray
      const side = new THREE.Vector3(d.z, 0, -d.x).normalize(), up = new THREE.Vector3().crossVectors(d, side)
      if ([[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([a, b]) => {
        const from = o.clone().addScaledVector(side, a * 0.25).addScaledVector(up, b * 0.25), hit = world.castRay({ origin: from, dir: d, pointAt: () => from }, ${diagonal}, true)
        return hit && hit.timeOfImpact - seen.distance < 0.75
      })) continue
      wrong++
      const p = seen.point, key = [p.x, p.y, p.z].map((v) => Math.round(v / 4) * 4).join()
      bad[key] = +(felt.timeOfImpact - seen.distance).toFixed(1)
    }
    if (bad['a way out'] || wrong / n > 0.01) throw new Error(wrong + ' of ' + n + ' rays: ' + JSON.stringify(bad))
    return { rays: n, wrong, bad }
  })()`,
})
const contained = (k) => ({
  name: `contained-${k}`,
  // flings in every direction, hard, watching the player and the lens
  js: `(() => {
    const { game, camera, step } = clod, { world } = game.physics
    ${boundary}
    let frames = 0, buried = 0, worst = 0, where
    for (let j = 0; j < 7; j++) {
      const yaw = (${k} + j / 7) * Math.PI / 2 - Math.PI
      if (game.state.kind === 'claim') game.toMenu()
      if (game.state.kind === 'flight') game.retry()
      bot.fling({ yaw, pitch: [0.1, 0.45, 0.8][j % 3], pull: 1 })
      for (let n = 0; n < 420 && game.state.kind === 'flight'; n++) {
        step(1, 1 / 60, false)
        for (const l of game.physics.limbs) {
          const p = l.body.translation(), out = radius(p)
          worst = Math.max(worst, out)
          if (out > 1 || p.y < -0.6 || p.y > 81) throw new Error('left the set at ' + [p.x, p.y, p.z].map((v) => v.toFixed(1)) + ' yaw ' + yaw.toFixed(2))
        }
        frames++
        let inside = false
        world.intersectionsWithPoint(camera.position, (c) => { if (!c.isSensor() && c.parent()?.isFixed()) inside = true; return !inside })
        if (inside) { buried++; where ??= [yaw.toFixed(2), n, game.rig.filming, ...camera.position.toArray().map((v) => +v.toFixed(1))].join() }
      }
    }
    if (buried) throw new Error('camera in a wall for ' + buried + ' of ' + frames + ' frames, first ' + where)
    return { frames, worst: +worst.toFixed(3) }
  })()`,
})
const sides = {
  name: 'look-in',
  // somebody lying about in the middle of a room does not send the camera from one side of the building to the other and back
  js: `(() => {
    const { game, THREE } = clod, bad = []
    let seen = 0
    for (const b of game.town.buildings) {
      const { d } = b.spec, at = (z) => new THREE.Vector3(...b.to(0, 2, -z)), side = (z) => game.town.outlook(at(z))?.out.toArray().map((v) => v.toFixed(1)).join()
      if (game.town.outlook(new THREE.Vector3(0, 500, 0)) !== null) throw new Error('indoors in the sky')
      const got = []
      for (let z = 0.5; z < d - 0.4; z += 0.05) got.push(side(z + Math.sin(z * 90) * 0.6))
      const flips = got.filter((v, i) => i && v && got[i - 1] && v !== got[i - 1]).length
      if (got.some(Boolean)) seen++
      if (flips > 1) bad.push(b.spec.name + ' ' + flips)
    }
    // nor does going back and forth between two neighbours, at a depth where either side would do
    const { town } = game
    let shared = 0
    for (const b of town.buildings) {
      const { w, d } = b.spec, at = (x) => new THREE.Vector3(...b.to(x, 2, -(d / 2 + 1.5))), next = town.buildings.find((o) => o !== b && !b.outlook(at(w / 2 + 0.5)) && o.outlook(at(w / 2 + 0.5)))
      if (!next) continue
      shared++
      for (const z of [d - 1, 1]) {
        town.outlook(new THREE.Vector3(0, 500, 0)); town.outlook(new THREE.Vector3(...b.to(w / 2 - 1, 2, -z)))
        const got = []
        for (let i = 0; i < 12; i++) got.push(town.outlook(at(w / 2 + (i % 2 ? 0.5 : -0.5)))?.out.toArray().map((v) => v.toFixed(1)).join())
        const flips = got.filter((v, i) => i && v !== got[i - 1]).length
        if (flips > 1) bad.push(b.spec.name + ' and ' + next.spec.name + ' ' + flips)
      }
    }
    // and the weather, which asks about other places, has no say in it
    const { d } = town.buildings[0].spec, mid = new THREE.Vector3(...town.buildings[0].to(0, 2, -(d / 2 + 1))), before = [d - 1, 1].map((z) => {
      town.outlook(new THREE.Vector3(0, 500, 0)); town.outlook(new THREE.Vector3(...town.buildings[0].to(0, 2, -z)))
      if (town.indoors(new THREE.Vector3(0, 500, 0)) || !town.indoors(mid)) throw new Error('does not know indoors from outdoors')
      return town.outlook(mid).out.toArray().map((v) => v.toFixed(1)).join()
    })
    if (before[0] === before[1]) throw new Error('forgot which side it was on')
    if (!seen || !shared || bad.length) throw new Error(seen + ' looked at, changed its mind: ' + bad)
    return { seen, shared }
  })()`,
}
const alley = {
  name: 'back-out-of-alley',
  // A thin scenery panel and the outer wall leave less space than a
  // third-person camera needs. Back out the way we came in, in the rain.
  js: `(() => {
    const { game, camera, input, step, THREE } = clod
    game.setting({ mode: 'roam', time: 'day', weather: 'rain' })
    game.play('roam')
    const advance = n => step(n, 1 / 60, false)
    advance(4)
    game.stroll(new THREE.Vector3(-116, .91, 13.6), -1.26, false, () => {})
    advance(9)
    input.press('KeyW')
    advance(136)
    input.release('KeyW')
    const at = game.walker.pos, start = at.x, lens = camera.position, dir = new THREE.Vector3()
    if (start > -123) throw Error('did not reach the gap between the painted flats')
    let largest = 0
    input.press('KeyS')
    for (let n = 0; n < 198; n++) {
      if (n === 143) input.release('KeyS')
      const before = lens.clone()
      advance(1)
      largest = Math.max(largest, before.distanceTo(lens))
      const where = game.ragdoll.position(dir).sub(lens), gap = where.length()
      const ray = { origin: lens, dir: where.normalize(), pointAt: () => lens }
      const hit = game.physics.world.castRay(ray, gap, true, undefined, 0x00010001)
      if (hit && hit.collider.parent()?.isFixed()) throw Error('scenery between camera and player on frame ' + n)
      if (Math.abs(game.rig.heading + 1.26) > .05) throw Error('reversed controls on frame ' + n)
    }
    if (!game.state.fling?.foot || at.x - start < 4 || largest > .4) throw Error('could not back out smoothly, travel ' + (at.x - start) + ', jump ' + largest)
    return { travel: +(at.x - start).toFixed(2), largest: +largest.toFixed(3) }
  })()`,
}
const limits = {
  name: 'walk-the-boundary',
  // Keep all four original runs, cross the former east wall and
  // reach the new north, south and east walls beyond the mountains.
  js: `(() => {
    const { game, input, step, THREE } = clod
    game.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    game.play('roam')
    const advance = n => step(n, 1 / 60, false)
    advance(8)
    ${boundary}
    const results = []
    const runs = ${JSON.stringify([
      [-114, 27.2, -Math.PI/2], [114, 27.2, Math.PI/2], [0, -209, 0], [0, 169, Math.PI],
      [1318, 33, Math.PI/2], [320, -470, 0], [520, 430, Math.PI],
    ].map(([x, z, heading]) => [x, z, heading, terrain(x, z)]))}
    for (const [x, z, heading, y] of runs) {
      game.stroll(new THREE.Vector3(x, y + .91, z), heading, false, () => {})
      advance(20)
      input.press('KeyW')
      input.press('ShiftLeft')
      let furthest = 0
      for (let i = 0; i < 230; i++) {
        if (i === 106) { input.press('Space'); input.release('Space') }
        advance(1)
        const p = game.walker.pos
        const r = radius(p)
        if (r >= 1 || p.y < 0 || !game.walker.on) throw Error('escaped the set at ' + p.toArray())
        furthest = Math.max(furthest, r)
      }
      input.release('KeyW')
      input.release('ShiftLeft')
      // Let the last headlong collision finish before checking the landing.
      advance(80)
      const p = game.walker.pos
      const short = x === 114 ? p.x < 140 : furthest < (y ? .99 : .942)
      if (short || radius(p) >= 1 || Math.hypot(p.x - x, p.z - z) < 3 || !game.walker.grounded)
        throw Error('stopped short of the skyline at ' + [x,z] + ' to ' + p.toArray() + ' radius ' + furthest)
      results.push(+furthest.toFixed(3))
    }
    return results
  })()`,
}
export default [limits, ...[0, 1, 2, 3].flatMap((k) => [ghosts(k), contained(k)]), ghosts(0, 'east'), ghosts(1, 'east'), ghosts(0, 'ridge'), sides, alley]
