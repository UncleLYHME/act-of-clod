// Drive a real parked car into a wide wall, both corners of the
// wall, a lightweight obstacle and a tree. Check the seat and steering too.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 884, height: 492 })
try {
  const report = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const { town, physics } = g, x = 78.88
    const wall = town.site.add({ name: 'Test barrier', nature: 'fixed', cover: 'street', at: [x, 1, -98],
      value: 0, shapes: [{ kind: 'box', half: [2, 1, .43] }] })
    const [car, twin] = town.parked.filter(c => c.name === 'Family hatchback')
    const { axles: a } = car.spec, shape = a.chassis.geometry, body = car.body
    const factory = a.bumpers[0].mesh.geometry
    const bag = () => town.site.cabins.rigs.get(car).dashboard.cushion?.bag
    const bodies = physics.world.bodies.len(), lights = a.stop.geometry
    const heard = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (event, cue) => { heard.push(event); play(event, cue) }
    const need = (ok, why) => { if (!ok) throw Error(why + ' ' + JSON.stringify({ wear: a.wear, p: body.translation(), hz })) }
    const loose = () => physics.things.filter(t => t.state !== 'gone' && ['Loose wheel', 'Front bumper', 'Rear bumper'].includes(t.name))
    const advance = (n = 1) => step(n, 1 / hz, false)
    const tap = code => { input.press(code); input.release(code); advance() }
    let hz = 60
    function prepare(dx, yaw = 0, tree = false) {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      wall.body.setEnabled(!tree)
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      advance(10)
      need(!a.wear.damaged && !loose().length && a.chassis.geometry === shape, 'bodywork survived reset')
      need(a.glovebox < 0, 'glovebox stayed open in a fresh car')
      need(a.wear.airbag < 0 && !bag()?.visible, 'spent airbag in a fresh car')
      need(a.bumpers[0].mesh.geometry === factory && !a.bumpers[0].mesh.rotation.z, 'bent replacement')
      need(a.tyres.every(m => m.visible) && a.hubs.every(m => !m.visible) && a.bumpers.every(b => b.mesh.visible && !b.exposed.visible), 'spare part survived reset')
      need(a.stop.geometry === lights && a.lamps.every(l => !l.broken && !l.tailBroken) && !a.signals.lit, 'light survived reset')
      need(car.colliders.slice(-4).every(c => Math.abs(c.radius() - a.radius) < .001), 'contact survived reset')
      tap('KeyC')
      bot.transfer(true)
      need(g.state.fling.foot.drive.car === car && shape === twin.spec.axles.chassis.geometry, 'wrong car or unshared prototype')
      body.setTranslation(tree ? { x: 81.1, y: .71, z: -98.58 } : { x: x + dx, y: .71, z: -103 }, true)
      body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      advance(hz / 2)
      heard.length = 0
    }
    const runs = []
    for (const rate of [30, 60, 120]) {
      hz = rate
      for (const side of [-1, 1]) {
        prepare(-2.46 * side)
        // Moving the barrier fixture across town leaves the chase
        // camera too far away to draw the dashboard. Look from the seat.
        if (!g.rig.driverView.active) tap('KeyV')
        need(g.rig.driverView.active, 'no view from the driver seat')
        const id = side < 0 ? 1 : 3
        body.setLinvel({ x: 0, y: 0, z: 22 }, true)
        let wheel, start, roll = 0, spread = 0, lowest = 10, flashes = 0, on = false, full = false
        for (let i = 0; i < hz; i++) {
          advance()
          if (a.wear.cushion === 1) {
            const cloth = bag()
            need(cloth?.visible && cloth.parent.visible, 'invisible cushion')
            const size = new T.Box3().setFromBufferAttribute(cloth.geometry.attributes.position)
            need(size.max.y > .22 && size.min.x < -.16 && size.min.z < -.14, 'cushion never filled')
            full = true
          }
          if (a.signals.both !== on) {
            on = a.signals.both
            const dash = town.site.cabins.rigs.get(car).dashboard.instruments
            need(dash.group.parent.visible && dash.arrows.every((arrow, i) => arrow.visible === on && a.signals.bulbs[i].visible === on), 'dash and hazard relay out of sync')
            if (on) flashes++
          }
          if (a.tyres[id].visible) continue
          wheel = loose().find(t => t.name === 'Loose wheel')
          need(wheel && wheel.body.isDynamic(), 'no loose wheel')
          const p = wheel.body.translation(), v = wheel.body.angvel()
          start ??= new T.Vector3().copy(p)
          roll = Math.max(roll, Math.hypot(v.x, v.y, v.z))
          spread = Math.max(spread, start.distanceTo(p))
          lowest = Math.min(lowest, p.y)
        }
        need(wheel && roll > 10 && spread > .68 && lowest > .04, 'no rolling contact')
        need(full && heard.filter(e => e === 'airbag').length === 1 && !a.wear.cushion &&
          bag().visible && new T.Box3().setFromBufferAttribute(bag().geometry.attributes.position).max.y < .01,
          'failed to vent or played twice')
        const { lid, forms } = town.site.cabins.rigs.get(car).dashboard.instruments.glovebox
        need(lid.rotation.x > 1.7 && forms.visible && heard.includes('latch') && heard.includes('paper'), 'missing policy papers')
        need(a.wear.missing === 1 && a.wear.wheels[id] === 1 && a.hubs[id].visible, 'wrong corner')
        need(a.lamps.filter(l => l.broken).length === 1 && a.lamps.find(l => l.side === side).broken, 'wrong lamp')
        need(car.colliders.at(id - 4).radius() < .19 && body.translation().y < .66, 'still riding on air')
        need(Math.sign(a.wear.pull) === side && a.wear.power < .5 && !car.spec.burning(), 'lost wheel has no effect')
        need(loose().length === 2 && a.bumpers[0].exposed.visible && !a.bumpers[0].mesh.visible, 'bumper still fitted')
        need(physics.world.bodies.len() === bodies, 'collision grew the physics world')
        need(a.chassis.geometry !== shape && twin.spec.axles.chassis.geometry === shape, 'creased another car')
        need(heard.includes('crumple') && heard.includes('clatter') && heard.includes('snap'), 'silent crash')
        need(flashes === 2 && heard.includes('tick'), 'missing hazard lights or relay click')
        need(a.wear.notice?.includes('Wheel lost') && document.body.textContent.includes(a.wear.notice), 'no driver warning')
        runs.push({ hz, side, spread, roll })
        if (rate !== 60 || side < 0) continue
        const glints = g.climate.glints, front = new T.Vector3(0, 2, 7).applyQuaternion(car.spec.object.quaternion).add(body.translation())
        glints.draw(front, [], [car], true, true)
        need(a.lamps.filter(l => l.lit.visible).length === 1 && glints.n === (a.signals.both ? 2 : 1) &&
          glints.beams.axis.z > 0 && glints.beams.bulbs.filter(bulb => bulb.w > 0).length === 1, 'a smashed light cast a beam or a reflection')
        // The damaged vehicle pulls off line and has enough drive left to limp home.
        body.setTranslation({ x, y: .7, z: -126 }, true)
        body.setRotation(new T.Quaternion(), true)
        body.setLinvel(new T.Vector3(), true)
        body.setAngvel(new T.Vector3(), true)
        advance(30)
        input.press('KeyW')
        advance(126)
        input.release('KeyW')
        need(body.translation().x > x + .33 && body.translation().z > -121 && heard.includes('scrape'), 'no pull or scrape')
        tap('KeyC')
        bot.transfer(false)
        need(!g.state.fling.foot.drive.car && a.wear.missing === 1 && bag().visible, 'stuck in wreck or exit repaired it')
        // The parked wreck should still flash on a wet road with its
        // headlights off. Only the surviving corner has a reflection.
        const parked = new Set()
        for (let i = 0; i < 28; i++) {
          advance()
          const eye = new T.Vector3(0, 2, 7).applyQuaternion(car.spec.object.quaternion).add(body.translation())
          glints.draw(eye, [], [car], true, true)
          need(!a.headlights && glints.n === Number(a.signals.both), 'reflection on a smashed or unlit corner')
          parked.add(glints.n)
        }
        need(parked.size === 2, 'hazards stopped with the ignition')
        tap('KeyC')
        bot.transfer(true)
        need(g.state.fling.foot.drive.car === car && a.wear.missing === 1, 'cannot return to the same wreck')
        tap('KeyF')
        advance(42)
        need(!a.wear.notice && heard.includes('horn'), 'warning stuck or horn disabled')
      }
    }
    hz = 60
    for (const speed of [3, 12, 16, 22]) {
      prepare(0)
      if (speed === 22) {
        body.setTranslation({ x, y: .68, z: -131 }, true)
        input.press('KeyW')
        for (let n = 0; n < 240 && !a.wear.damaged; n++) advance()
        input.release('KeyW')
        advance(4)
        need(a.wear.nod > .1 && g.doll.head.mood === 'hurt', 'no reaction in the driver seat')
        advance(80)
      } else {
        body.setLinvel({ x: 0, y: 0, z: speed }, true)
        advance(101)
      }
      need(!a.wear.missing && !car.spec.burning(), 'symmetric impact')
      if (speed === 3 || speed >= 16) need(heard.includes('airbag') === (speed >= 16), 'inflator threshold')
      need((a.glovebox >= 0) === (speed >= 16), 'glovebox threshold')
      if (speed === 3) need(!a.wear.damaged && !loose().length && !a.signals.lit, 'bent or flashed on a nudge')
      if (speed === 12) need(a.wear.front.crease > 0 && a.wear.engine > 0 && !loose().length, 'no intermediate dent')
      if (speed === 16) {
        const bar = a.bumpers[0], bent = bar.mesh.geometry
        need(bar.mesh.visible && bar.exposed.visible && bent !== factory, 'no hanging bumper')
        body.setTranslation({ x, y: .68, z: -105 }, true)
        body.setRotation(new T.Quaternion(), true)
        body.setAngvel(new T.Vector3(), true)
        heard.length = 0
        body.setLinvel({ x: 0, y: 0, z: 14 }, true)
        advance(59)
        need(a.glovebox === 1 && !heard.includes('latch'), 'glovebox opened twice')
        need(!heard.includes('airbag'), 'inflator fired twice')
        const part = loose().find(t => t.name === 'Front bumper')
        need(!bar.mesh.visible && bar.mesh.geometry === factory && part?.spec.object.geometry === bent, 'lost the crease when the last clip tore')
        const extent = new T.Box3().setFromBufferAttribute(bent.getAttribute('position'))
        const hull = new T.Box3().setFromArray(part.colliders[0].vertices())
        need(extent.min.distanceTo(hull.min) < .002 && extent.max.distanceTo(hull.max) < .002, 'bumper clips the road on its face')
        need(Math.abs(part.body.mass() - 6.2) < .01, 'bending changed the mass')
      }
      if (speed === 22) {
        need(a.wear.engine > .89 && loose().length === 1 && a.lamps.every(l => l.broken), 'undamaged nose')
        const pane = town.site.cabins.rigs.get(car).windows.find(w => w.pane.screen)
        need(pane.broken > .85 && pane.broken < 1 && heard.includes('crack'), 'first crash lost the laminated sheet')
        // Line up the same car for a second impact, clear of the first bumper.
        body.setTranslation({ x: x + .89, y: .69, z: -105 }, true)
        body.setRotation(new T.Quaternion(), true)
        body.setAngvel(new T.Vector3(), true)
        body.setLinvel({ x: 0, y: 0, z: 18 }, true)
        heard.length = 0
        advance(45)
        need(pane.broken === 1 && heard.includes('glass'), 'second crash left the loose sheet in place')
      }
    }
    prepare(0, Math.PI)
    body.setLinvel({ x: 0, y: 0, z: 21 }, true)
    advance(67)
    need(!a.wear.engine && !a.wear.front.crease && loose()[0]?.name === 'Rear bumper', 'rear hit damaged the engine')
    need(a.wear.airbag < 0 && !heard.includes('airbag'), 'rear hit fired a front airbag')
    need(a.lamps.every(l => l.tailBroken) && a.stop.geometry !== lights, 'brake lights floating behind crushed boot')
    const vertices = a.stop.geometry.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) need(Math.abs(vertices.getX(i)) <= .26, 'destroyed rear lamp still lit')
    prepare(0)
    wall.body.setEnabled(false)
    const box = town.site.add({ name: 'Empty box', nature: 'loose', mass: 2, cover: 'street', value: 0, offstage: true,
      at: [x, .42, -99], shapes: [{ kind: 'box', half: [.37, .42, .37] }] })
    body.setLinvel({ x: 0, y: 0, z: 22 }, true)
    advance(25)
    need(box.body.translation().z > -98 && !a.wear.damaged && a.wear.airbag < 0, 'empty box acted like a wall')
    box.remove()
    for (const [name, mass, grip] of [['Bin', 16, 30], ['Corner flag', 3, 8]]) {
      prepare(0)
      wall.body.setEnabled(false)
      const prop = town.site.add({ name, nature: 'bolted', mass, grip, cover: 'street', value: 0, offstage: true,
        at: [x, .54, -99], shapes: [{ kind: 'box', half: [mass > 10 ? .36 : .08, .54, .36] }] })
      body.setLinvel({ x: 0, y: 0, z: 22 }, true)
      advance(18)
      need(prop.state === 'loose' && body.linvel().z > 16 && !a.wear.damaged, name + ' stopped a car')
    }
    prepare(0)
    const crate = town.site.add({ name: 'Flying load', nature: 'loose', mass: 26, cover: 'street', value: 0, offstage: true,
      at: [x + 2.8, 1.47, -103.1], shapes: [{ kind: 'ball', r: .22 }] })
    crate.body.setLinvel({ x: -20, y: 0, z: 0 }, true)
    advance(25)
    const broken = town.site.cabins.rigs.get(car).windows.filter(w => w.broken)
    need(!a.wear.damaged && broken.length === 1 && broken[0].pane.door === 1, 'local strike missed or shattered distant glass')
    prepare(0)
    wall.body.setEnabled(false)
    twin.body.setTranslation({ x, y: .68, z: -97 }, true)
    twin.body.setRotation(new T.Quaternion(), true)
    twin.body.setLinvel({ x: 0, y: 0, z: -8 }, true)
    body.setLinvel({ x: 0, y: 0, z: 22 }, true)
    advance(28)
    const other = twin.spec.axles.wear
    need(a.wear.front.crease > .25 && other.rear.crease > .25 && !other.front.crease && !a.wear.rear.crease, 'one-sided car crash')
    need(!a.wear.missing && !other.missing && !loose().length, 'cars did not share the impact')
    prepare(0)
    wall.body.setEnabled(false)
    twin.body.setTranslation({ x, y: .68, z: -97 }, true)
    twin.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI), true)
    twin.body.setLinvel({ x: 0, y: 0, z: -15 }, true)
    body.setLinvel({ x: 0, y: 0, z: 15 }, true)
    advance(28)
    need(a.wear.airbag > 0 && other.front.crease > .4 && other.airbag < 0, 'wrong driver in head-on collision')
    prepare(0, Math.PI / 2, true)
    body.setLinvel({ x: 22, y: 0, z: 0 }, true)
    advance(78)
    need(a.wear.missing === 1 && a.wear.engine > .48 && !car.spec.burning(), 'real tree ignored the collision')
    // A smaller 59.5 kg tree still has roots. Approach along the pavement
    // so the kerb cannot take the blow instead.
    bot.clean()
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    town.life.traffic.most = 0
    for (const d of town.life.traffic.drivers) d.car.leave()
    const van = town.parked.find(t => t.name === "Plumber's van"), { p, q } = van.home
    const hand = new T.Vector3(-1.68, 0, .72).applyQuaternion(q).add(p)
    const dir = new T.Vector3(1, 0, 0).applyQuaternion(q)
    g.stroll(hand, Math.atan2(dir.x, -dir.z), false, () => {})
    advance(19)
    tap('KeyC')
    bot.transfer(true)
    need(g.state.fling.foot.drive.car === van, 'wrong van')
    for (const { actor } of town.life.streets.people) actor.leave()
    van.body.setTranslation({ x: 6.4, y: 1.04, z: -24 }, true)
    van.body.setRotation(new T.Quaternion(), true)
    van.body.setLinvel(new T.Vector3(), true)
    van.body.setAngvel(new T.Vector3(), true)
    advance(27)
    van.body.setLinvel({ x: 0, y: 0, z: 17 }, true)
    advance(24)
    const screen = town.site.cabins.rigs.get(van).windows.find(w => w.pane.screen)
    need(van.spec.axles.wear.engine > .3 && screen.broken > .5, 'a rooted tree counted as a flying load')
    // A single collision spanning two neighbouring wall sections.
    const bays = [-1, 1].map(side => town.site.add({ name: 'Bay', nature: 'fixed', cover: 'street',
      at: [x + side, 1, -98], value: 0, shapes: [{ kind: 'box', half: [1, 1, .43] }] }))
    const { cabins } = town.site, strike = cabins.strike.bind(cabins), shocks = new Set()
    cabins.strike = (t, hit) => {
      if (t === car && bays.includes(hit.by)) shocks.add(hit.by)
      strike(t, hit)
    }
    for (const dx of [-.23, .23]) {
      prepare(dx)
      wall.body.setEnabled(false)
      shocks.clear()
      body.setLinvel({ x: 0, y: 0, z: 22 }, true)
      advance(30)
      const pane = cabins.rigs.get(car).windows.find(w => w.pane.screen)
      need(pane.broken > 0 && pane.broken < 1, 'split wall tore out the windscreen on the first impact')
      if (shocks.size === 2) break
    }
    need(shocks.size === 2, 'fixture missed the joint between the two bays')
    return runs
  })
  assert.deepEqual(errors, [])
  console.table(report)
} finally { await browser.close() }
