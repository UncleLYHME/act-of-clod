// The float starts facing the parkway. Let it cross both lanes and
// drive directly into the tree beside the promenade, with no traffic.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 848, height: 480 })
try {
  const report = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const need = (ok, why) => { if (!ok) throw Error(why) }
    const tests = []
    const town = g.town, truck = town.parked.find(t => t.name === 'Milk float')
    const bottles = g.physics.things.filter(t => t.name === 'Loose pint')
    const active = () => bottles.filter(t => t.state !== 'gone')
    const struck = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (k, o) => {
      if (k === 'glass' || k === 'clink') struck.push(k)
      return play(k, o)
    }
    const { p, q } = truck.home
    const cab = town.site.cabins.rigs.get(truck)
    need(bottles.length === 6 && cab.windows.length === 4, 'short load or missing pane')
    const { chassis, cargo } = truck.spec.axles
    const originals = cargo.map(c => c.geometry)
    need(cargo.length === 8 && new Set(originals).size === 2, 'secured trays not shared')
    const rack = chassis.children.find(o => o.name === 'Unstrapped pints')
    const roof = chassis.children.find(o => o.name === 'Dairy canopy')
    const parts = new Set([chassis, rack, roof, ...cargo])
    const { lamps, signals, bumpers } = truck.spec.axles
    const nose = [chassis, ...signals.bulbs, bumpers[0].mesh, ...lamps.flatMap(l => [l.frame.children[0], l.lit])]
    const views = new Map()
    // Raycast the same index ranges the browser uses down the road.
    for (const { all, members } of g.pool.tubs) for (const m of members) if (nose.includes(m.mesh)) {
      views.set(m.mesh, m.shapes.map(shape => {
        need(shape != null, 'lost a front fitting')
        const { start, count } = all.getGeometryRangeAt(shape)
        const geo = new all.geometry.constructor()
        geo.setAttribute('position', all.geometry.getAttribute('position'))
        geo.setIndex(all.geometry.index)
        geo.setDrawRange(start, count)
        geo.boundingSphere = all.getBoundingSphereAt(shape, new T.Sphere())
        return new T.Mesh(geo, m.mesh.material)
      }))
    }
    need(views.size === nose.length, 'unshared cab or lamp')
    let near = 0, far = 0
    for (const { all, members } of g.pool.tubs) for (const m of members) if (parts.delete(m.mesh)) {
      const corners = level => all.getGeometryRangeAt(m.shapes[level]).count
      near += corners(0)
      far += corners(3)
    }
    need(!parts.size && far > 0 && far < near / 6, 'full cargo drawn from across town')
    need(truck.spec.axles.roof >= 1.63, 'brushes hit the roof badge')
    for (const rate of [30, 60, 120]) {
      bot.clean()
      g.setting({ mode: 'roam', weather: 'clear', time: 'day' })
      g.play('roam')
      const traffic = town.life.traffic
      traffic.most = 0
      for (const c of traffic.drivers) c.car.leave()
      const advance = (n = 1) => step(n, 1 / rate, false)
      const tap = code => { input.press(code); input.release(code); advance() }
      advance(8)
      if (rate === 60) {
        // Check the first visible surface. The old hazard mesh flashed
        // inside the yellow headlamp housing and could never be seen.
        const axle = truck.spec.axles
        need(axle.warn(), 'parked alarm would not start')
        advance()
        chassis.updateWorldMatrix(true, true)
        need(signals.bulbs.every(o => o.visible), 'alarm did not flash')
        for (const e of [-1, 1]) {
          const from = chassis.localToWorld(new T.Vector3(.795 * e, .167, 2.5))
          const d = new T.Vector3(0, 0, -1).transformDirection(chassis.matrixWorld)
          const ray = new T.Raycaster(from, d, 0, 1)
          ray.layers.enableAll() // pooled lamps and the cab use separate layers
          const hits = ray.intersectObjects([chassis, ...signals.bulbs], false)
          need(hits.length && hits[0].object === signals.bulb(e), 'front hazard obscured on side ' + e)
        }
        for (let level = 0; level < 4; level++) {
          const shapes = nose.map(part => {
            const view = views.get(part)[level]
            view.matrixWorld.copy(part.matrixWorld)
            return view
          })
          for (const lamp of lamps) {
            for (const [p, target] of [[lamp.frontSignal, signals.bulb(lamp.side)], [lamp.frame.position, lamp.lit]]) {
              const start = chassis.localToWorld(p.clone().setZ(2.5))
              const ray = new T.Raycaster(start, new T.Vector3(0, 0, -1).transformDirection(chassis.matrixWorld), 0, 1)
              need(ray.intersectObjects(shapes, false)[0]?.object === views.get(target)[level], 'light covered at level ' + level)
            }
          }
        }
        advance(18)
        need(signals.bulbs.every(o => !o.visible), 'hazard stayed lit')
      }
      const side = rate === 60 ? 1 : -1
      const at = new T.Vector3(side * 1.68, 0, .72).applyQuaternion(q).add(p)
      const dir = new T.Vector3(-side, 0, 0).applyQuaternion(q)
      g.stroll(at, Math.atan2(dir.x, -dir.z), false, () => {})
      advance(rate / 5)
      need(!active().length && rack.visible, 'unsecured load survived reset')
      tap('KeyC')
      bot.transfer(true)
      advance(rate / 2)
      if (!g.rig.driverView.active) tap('KeyV')
      advance(rate)
      need(g.rig.driverView.active && g.state.fling.foot.drive.car === truck, 'boarded the wrong cab')
      struck.length = 0
      let spill = 0, loose = 0, clean = 0
      input.press('KeyW')
      for (let n = 0; n < rate * 5; n++) {
        advance()
        const x = truck.body.translation().x
        if (x > -86) {
          need(!active().length && rack.visible, 'spilled pints leaving the bay')
          clean = p.x - x
        }
        if (!spill && !rack.visible) {
          spill = p.x - x
          need(active().length === 6, 'load vanished on impact')
          input.release('KeyW')
        }
        if (active().length >= 4) loose++
      }
      input.release('KeyW')
      need(clean > 18 && spill > 24, 'never reached the promenade')
      need(loose / rate > .21, 'pints burst in the tray')
      need(!rack.visible && active().length < 4, 'no bottles broke on the ground')
      need(struck.filter(k => k === 'clink').length === 1 && struck.includes('glass'), 'missing or repeated crash sound')
      tests.push({ rate, spill, loose, broken: 6 - active().length })
      if (rate === 60) {
        // Reverse into the end of a barrier. A rigid tray at the old
        // tailgate position would poke through the dented metal.
        bot.clean()
        g.play('roam')
        traffic.most = 0
        for (const c of traffic.drivers) c.car.leave()
        const barrier = town.site.add({ name: 'Test barrier', nature: 'fixed', cover: 'street', at: [78.88, .67, -98],
          value: 0, shapes: [{ kind: 'box', half: [2, .67, .43] }] })
        advance(10)
        g.stroll(at, Math.atan2(dir.x, -dir.z), false, () => {})
        advance(12)
        tap('KeyC')
        bot.transfer(true)
        const body = truck.body
        body.setTranslation({ x: 81.28, y: .86, z: -107 }, true)
        body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI), true)
        body.setLinvel(new T.Vector3(), true)
        body.setAngvel(new T.Vector3(), true)
        advance(21)
        body.setLinvel({ x: 0, y: 0, z: 17 }, true)
        advance(61)
        need(truck.spec.axles.wear.rear.crease > .4, 'missed the tailgate')
        const back = cargo.find(c => c.position.x > 0 && c.position.z < -1)
        const front = cargo.find(c => c.position.x > 0 && c.position.z > 0 && c.position.y < .3)
        const lip = mesh => new T.Box3().setFromBufferAttribute(mesh.geometry.attributes.position).min.z
        need(lip(back) > lip(front) + .03, 'crate stuck through the tailgate')
        need(front.geometry === originals[cargo.indexOf(front)], 'bent the load by the cab')
        truck.spec.collision.straighten(1)
        need(Math.abs(lip(back) - lip(front)) < .001, 'press did not straighten the tray')
        truck.spec.collision.refit(truck)
        need(cargo.every((tray, i) => tray.geometry === originals[i]), 'lost original crates on repair')
        // A narrow blow on the right sill, centred between the axles.
        const rotation = new T.Quaternion().copy(body.rotation())
        const normal = new T.Vector3(1, 0, 0).applyQuaternion(rotation)
        truck.spec.collision.hit(truck, {
          by: barrier, speed: 16, v: truck.before.clone().addScaledVector(normal, -16),
          at: new T.Vector3(.97, 0, 0).applyQuaternion(rotation).add(body.translation()),
          contact: { normal, impulse: truck.mass * 16 },
        })
        const straight = originals[cargo.indexOf(front)].attributes.position.array
        const bent = front.geometry.attributes.position.array
        need(straight.some((v, i) => i % 3 === 0 && v - bent[i] > .004), 'side impact missed the load')
        for (const [i, tray] of cargo.entries()) {
          const { x, y, z } = tray.position
          if (x < 0 || y > .5 || z < -1) need(tray.geometry === originals[i], 'side impact copied unaffected crate')
        }
        truck.spec.collision.refit(truck)
        need(cargo.every((tray, i) => tray.geometry === originals[i]), 'side dent survived service')

        // The body below the load must concertina with the long blue
        // stripe, the yellow cladding and both amber reflectors.
        const source = chassis.geometry.attributes.position
        for (const side of [-1, 1]) for (const offset of [-.36, 0, .36]) {
          const axis = normal.clone().multiplyScalar(side)
          truck.spec.collision.hit(truck, {
            by: barrier, speed: 22, v: truck.before.clone().addScaledVector(axis, -22),
            at: new T.Vector3(side * .97, 0, offset * 1.95).applyQuaternion(rotation).add(body.translation()),
            contact: { normal: axis, impulse: truck.mass * 22 },
          })
          need(truck.spec.axles.wear.sides[side < 0 ? 0 : 1].crease > .9, 'missed the cladding')
          const shell = new T.Mesh(chassis.geometry, chassis.material)
          const check = (y, z, face) => {
            const ray = new T.Raycaster(new T.Vector3(2 * side, y, z), new T.Vector3(-side, 0, 0))
            const first = ray.intersectObject(shell, false)[0]
            need(first && Math.abs(source.getX(first.face.a) - side * face) < .0001,
              'buried trim ' + [side, offset, y, z, face])
          }
          for (const z of [-.66, -.39, -.15, 0, .175, .41, .64]) check(.036, z, .987)
          for (const z of [-.63, -.082, .48]) check(-.12, z, .983)
          for (const z of [-.327, .162]) check(-.16, z, .997)
          truck.spec.collision.refit(truck)
          need(chassis.geometry.attributes.position === source, 'side repair did not restore the cab')
        }
      }
    }
    return tests
  })
  assert.deepEqual(errors, [])
  console.log('Milk delivery', report)
} finally {
  await browser.close()
}
