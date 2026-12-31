// Crash a real hatch, bring it to the shop, check the service in stages
// and drive off. The same handbrake is used on desktop, pad and touch.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { TREAD } from '../src/audio/tread.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 864, height: 486 })
try {
  const rows = await page.evaluate(tread => {
    const { game: g, input, step, THREE: T } = clod
    const { town, physics } = g, { lift } = town
    const wall = town.site.add({ name: 'Barrier', nature: 'fixed', cover: 'street', at: [78.88, 1, -98],
      value: 0, shapes: [{ kind: 'box', half: [2, 1, .43] }] })
    const hatch = town.parked.find(c => c.name === 'Family hatchback')
    const paint = hatch.spec.axles.chassis.geometry, bodies = physics.world.bodies.len()
    const staff = town.districts.rounds.people.map(p => p.actor).filter(a => a.thing.name === 'Tyre fitter' && Math.abs(a.at.x - lift.place.x) < 4)
    const bumpers = () => lift.feeder.bars.filter(b => b.jack.visible)
    const feeds = () => lift.feeder.tables.filter(f => f.ram.visible)
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (name, cue) => { sounds.push(name); play(name, cue) }
    let hz = 60, t, body, a, drive, rig
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, name: t.name, at: body.translation(), time: lift.time, wear: a.wear }))
    }
    const wait = seconds => step(Math.max(1, Math.round(seconds * hz)), 1 / hz, false)
    const tick = () => wait(0)
    const tap = key => { input.press(key); input.release(key); tick() }
    const exit = () => { tap('KeyE'); tap('KeyE') }
    const ready = () => lift.hint(g.walker.pos, true)
    const broken = () => rig.windows.some(w => w.broken)
    const debris = () => physics.things.filter(o => o.state !== 'gone' && ['Loose wheel', 'Front bumper'].includes(o.name)).length
    const put = (x = -30, z = 78.25, yaw = 0) => {
      body.setTranslation({ x, y: a.truck ? .86 : .71, z }, true)
      body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      wait(.5)
    }
    function seat(name) {
      input.release('Space')
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      wait(.21)
      t = name ? town.parked.find(c => c.name === name) : hatch
      body = t.body
      a = t.spec.axles
      rig = town.site.cabins.rigs.get(t)
      if (a.truck) {
        const { p, q } = t.home
        const hand = new T.Vector3(-1.68, 0, .72).applyQuaternion(q).add(p)
        const dir = new T.Vector3(1, 0, 0).applyQuaternion(q)
        g.stroll(hand, Math.atan2(dir.x, -dir.z), false, () => {})
        wait(.34)
      }
      tap('KeyC')
      bot.transfer(true)
      drive = g.state.fling.foot.drive
      need(drive.car === t && !lift.busy && !debris(), 'stale service on reset')
    }
    function wreck() {
      put(81.34, -103)
      body.setLinvel({ x: 0, y: 0, z: 22 }, true)
      wait(1)
      need(wall.body.isEnabled() && a.wear.missing === 1 && a.wear.engine > .6 && broken(), 'expected a wreck')
      need(a.glovebox > 0, 'glovebox stayed shut after a crash')
      need(a.wear.airbag > 0, 'no deployment before garage')
    }
    function limpHome() {
      for (const [x, z] of [[0, 122], [24.3, 130], [-61.42, 85], [-55.3, 86.6],
        [0, 83.66], [25.1, 23.5], [-50.05, -65.5], [-19, -111.06], [0, -210], [60.8, 58.3], [60.8, 76],
        [94.57, 36.43], [-94.57, 61.48]])
        need(town.districts.yards.paved(x, z, true), 'unmarked paving at ' + x + ',' + z)
      const cue = g.sound.play, burst = g.particles.burst, seen = [], bits = []
      g.sound.play = (name, opt) => {
        if (name === 'scrape' || name === 'step' || name === 'squeak') seen.push([name, opt.at.y, opt.step])
        cue(name, opt)
      }
      g.particles.burst = function (bit, pos, opt) {
        if (bit === 'star' || bit === 'crumb') bits.push(bit)
        burst.call(this, bit, pos, opt)
      }
      try {
        const dirt = () => town.wash.finish.finishes.get(t)?.x ?? 0
        const clean = dirt()
        // The lane narrows behind number 3. Start in the gap between
        // buildings so the van settles on the paving clear of the wall.
        for (const [x, z, surface, across] of [
          [78.88, -121, null], [0, 122, null], [25.1, 23.5, null], [5, 83.66, null, true],
          [0, -210, null], [-64.1, 86.4, 'rubber'],
          // The jogger stretches at -121 before setting off down the path.
          [68, -121, tread.grass], [94.57, -125, tread.gravel],
        ]) {
          put(x, z, across ? Math.PI / 2 : 0)
          const q = new T.Quaternion().copy(body.rotation())
          for (const [i, tyre] of a.tyres.entries()) {
            const item = tyre.visible ? tyre : a.hubs[i]
            const radius = tyre.visible ? a.radius : a.truck ? .173 : .146
            const bottom = item.position.clone().applyQuaternion(q).add(body.translation()).y - radius
            need(Math.abs(bottom) < .008, 'corner ' + i + ' off the road by ' + bottom)
          }
          seen.length = bits.length = 0
          drive.grinding = 0
          body.setLinvel({ x: across ? 6 : 0, y: 0, z: across ? 0 : 6 }, true)
          tick()
          need(seen.length > 0 && seen[0][1] > .02 && seen[0][1] < .07, 'grinding above or below ground')
          if (surface === null || surface === 'rubber') {
            need(dirt() === clean && !bits.includes('crumb'), 'mud on a finished surface')
            if (surface === 'rubber') need(seen[0][0] === 'squeak' && !bits.includes('star'), 'rubber caught fire')
            else need(seen[0][0] === 'scrape' && bits.includes('star'), 'no sparks on hard ground')
          } else need(seen[0][2] === surface && bits.includes('crumb') && !bits.includes('star'), 'wrong debris on soft ground')
        }
        need(dirt() > clean, 'no dirt from off-road driving')
        // Pitch the nose up, leaving the sound rear axle in contact.
        put(78.88, -121)
        body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -.24), true)
        body.setLinvel({ x: 0, y: 0, z: 6 }, true)
        seen.length = bits.length = 0
        drive.grinding = 0
        tick()
        need(drive.grounded && !seen.length && !bits.includes('star'), 'sparks from a raised hub')
      } finally {
        g.sound.play = cue
        g.particles.burst = burst
      }
    }
    const rows = []
    // The body uses a private copy during the repair, then
    // returns to its original draw and distance silhouettes.
    const tub = g.pool.tubs.find(t => t.members.some(m => m.mesh === hatch.spec.axles.chassis))
    const bodywork = tub.members.find(m => m.mesh === hatch.spec.axles.chassis)
    const checkPaint = pooled => {
      clod.post.render(0)
      need(a.chassis.layers.isEnabled(2) === pooled && a.chassis.layers.isEnabled(0) !== pooled, 'wrong bodywork layer')
      need(tub.all.getVisibleAt(bodywork.id) === pooled, 'duplicate or missing paint')
      if (pooled) {
        const actual = new T.Matrix4()
        tub.all.getMatrixAt(bodywork.id, actual)
        need(actual.elements.every((v, i) => Math.abs(v - a.chassis.matrixWorld.elements[i]) < .001), 'paint left at crash site')
      }
    }
    for (const fps of [30, 60, 120]) {
      hz = fps
      seat()
      checkPaint(true)
      wreck()
      checkPaint(false)
      tap('KeyH')
      put(-29.51, 77.51, .21)
      const riders = rig.riders.map(r => r.who)
      const lamp = a.lamps.find(l => l.broken), bent = lamp.frame.position.clone()
      need(!lift.busy && ready()?.includes('Hold'), 'missing brake prompt')
      input.press('Space')
      wait(.23)
      need(!lift.busy, 'short stop started the lift')
      wait(.24)
      input.release('Space')
      need(lift.busy, 'missed a long brake')
      need(feeds().length === 1 && feeds()[0].ram.position.y + 2 * a.radius < 0, 'spare poked through the floor')
      input.press('KeyW')
      input.press('KeyA')
      sounds.length = 0
      let rise = 0, last = body.translation().y, jump = 0
      for (let f = 0; f < hz * 2 && lift.time < 1.91 && lift.busy; f++) {
        tick()
        const y = body.translation().y
        rise = Math.max(rise, y)
        jump = Math.max(jump, Math.abs(y - last) * fps)
        last = y
      }
      input.release('KeyW')
      input.release('KeyA')
      const p = body.translation()
      need(lift.busy && rise > 1.35 && jump < 1.6 && Math.abs(p.x + 30) < .016 && Math.abs(p.z - 78.25) < .016, 'lift alignment or motion')
      need(a.wear.missing === 1 && broken(), 'instant service')
      const table = feeds()[0], bar = bumpers()[0]
      lift.draw()
      need(bumpers().length === 1 && bar.jack.position.y > .3 && bar.part.visible && bar.part.geometry === a.bumpers[0].mesh.geometry, 'wrong bumper raised')
      need(lamp.broken && bent.distanceTo(lamp.frame.position) > .037 && !a.bumpers[0].mesh.visible, 'lamps detached from the panel')
      need(feeds().length === 1 && table.wheel.visible && table.ram.position.x < 0 &&
        table.ram.position.z > 0 && table.ram.position.y > .29, 'wrong corner got the spare')
      need(staff.length === 4 && staff.every(f => f.up && Math.abs(f.at.x + 30) < 1.69), 'fitters missed the car')
      town.life.lights.calm = true
      wait(.42)
      need(a.signals.both, 'warning ended before the wheel was fitted')
      need(table.wheel.visible && Math.abs(table.ram.position.x + table.fork.position.x + .812) < .1, 'missed wheel studs')
      need(Math.abs(bar.jack.position.z + bar.tray.position.z - a.bumpers[0].mount.z) < .093, 'bumper missed alignment')
      wait(.37)
      need(!bar.part.visible && a.bumpers[0].mesh.visible, 'two fitted bumpers')
      need(!table.wheel.visible && staff.every(f => f.act === 'tighten'), 'loose spare after fitting')
      need(sounds.includes('wrench') && sounds.includes('hydraulics') && Math.abs(a.steer) < .001, 'steering interlock or workshop sounds')
      need(!a.wear.damaged && a.wear.power === 1 && a.tyres.every(m => m.visible) && a.hubs.every(m => !m.visible), 'wheels')
      need(a.glovebox < 0, 'glovebox stayed open after repair')
      need(a.wear.airbag < 0 && !rig.dashboard.cushion?.bag.visible, 'spent airbag after repair')
      need(t.colliders.slice(-4).every(c => Math.abs(c.radius() - a.radius) < .001), 'physical tyres')
      need(paint === a.chassis.geometry && a.bumpers.every(b => b.mesh.visible && !b.exposed.visible), 'bodywork')
      checkPaint(true)
      need(a.headlights && a.lamps.every(l => !l.broken && l.lit.visible), 'headlight switch')
      need(!a.signals.lit, 'hazards still on after repair')
      town.life.lights.calm = false
      need(broken() && debris() === 2, 'replaced windows early or erased crash site')
      wait(.88)
      need(!broken() && drive.car === t && rig.riders.every((r, i) => r.who === riders[i]), 'changed seats along with the glass')
      input.press('Space')
      wait(2)
      need(!bumpers().length && !feeds().length && staff.every(f => f.up && f.act === 'stand' && Math.abs(f.at.x + 30) > 3), 'pit not cleared')
      need(!lift.busy && ready()?.includes('Drive on') && Math.abs(body.translation().y - .68) < .01, 'cannot leave')
      input.release('Space')
      input.press('KeyW')
      wait(1.18)
      input.release('KeyW')
      need(body.translation().z > 82 && Math.abs(body.translation().x + 30) < .1 && !a.wear.damaged, 'pull after repair')
      need(physics.world.bodies.len() === bodies, 'grew physics world')
      rows.push({ fps, rise, jump, speed: body.linvel().z })
    }
    hz = 60
    // Both orientations. Stay off the controls until the lift is clear.
    seat()
    wreck()
    put(-30, 78.25, Math.PI)
    const brokenLamp = a.lamps.find(l => l.broken), before = brokenLamp.frame.position.clone()
    const folded = ['position', 'normal', 'color', 'aLook'].map(channel => {
      const array = a.chassis.geometry.getAttribute(channel).array
      return { array, crushed: array.slice(), original: paint.getAttribute(channel).array }
    })
    input.press('Space')
    wait(2.53)
    lift.draw()
    need(bumpers().length === 1 && bumpers()[0].jack.position.z < 0 && feeds()[0].ram.position.z < 0 &&
      feeds()[0].ram.position.x > 0 && brokenLamp.frame.position.distanceTo(before) > .14, 'reversed service')
    const panel = folded[0]
    const vertex = panel.crushed.findIndex((v, i) => Math.abs(panel.original[i] - v) > .14)
    const delta = panel.original[vertex] - panel.crushed[vertex]
    need(vertex >= 0 && Math.abs((panel.array[vertex] - panel.crushed[vertex]) / delta - lift.feeder.progress) < .001,
      'bodywork did not travel with the jig')
    input.release('Space')
    exit()
    wait(1.04)
    lift.draw()
    need(!bumpers().length && !feeds().length && brokenLamp.frame.position.distanceTo(before) < .001 &&
      !a.bumpers[0].mesh.visible, 'cancel erased deformation or left spares')
    need(folded.every(({ array, crushed }) => array.every((v, i) => v === crushed[i])), 'cancel changed panel shape or finish')
    bot.transfer(false)
    seat()
    put(78.88, -103, Math.PI)
    body.setLinvel({ x: 0, y: 0, z: 21 }, true)
    wait(1)
    put()
    input.press('Space')
    wait(2.55)
    lift.draw()
    const brake = a.stop.geometry.getAttribute('position')
    need(a.lamps.every(l => l.tailBroken) && bumpers()[0]?.part.geometry === a.bumpers[1].mesh.geometry, 'rear service')
    for (let i = 0; i < brake.count; i++) need(Math.abs(brake.getX(i)) <= .26, 'broken lamp grew through the body')
    wait(.75)
    need(!a.wear.damaged && a.lamps.every(l => !l.tailBroken), 'missing lights after rear service')
    seat("Plumber's van")
    put(-30.09, 78.84, Math.PI)
    input.press('Space')
    wait(2.3)
    need(lift.busy && body.translation().y > 1.49 && body.rotation().y > .99, 'van turned around')
    tap('KeyV')
    wait(.6)
    input.release('Space')
    exit()
    wait(.18)
    need(lift.busy && drive.car && !drive.transfer, 'got out in midair')
    bot.transfer(false)
    need(!lift.busy && !drive.car && body.translation().y < .85, 'blocked van exit')
    for (const delay of [.47, 1.4, 2.55, 3.7]) {
      seat()
      wreck()
      put()
      input.press('Space')
      wait(delay)
      input.release('Space')
      const y = lift.raised
      exit()
      need(lift.raised <= y + .03, 'jump up on cancel')
      if (delay < 1.8) need(!feeds().length, 'cancel left a spare on standby')
      bot.transfer(false)
      need(!bumpers().length && !feeds().length && !lift.busy && !drive.car && body.translation().y < .71, 'stranded at height')
      need(a.wear.damaged === (delay < 2.79) && broken(), 'exit granted unearned work')
    }
    seat()
    for (const [x, z, yaw] of [[-30.96, 78.25, 0], [-30, 80.2, 0], [-30, 78.25, 1.58]]) {
      put(x, z, yaw)
      input.press('Space')
      wait(.74)
      need(!lift.busy, 'bad parking accepted')
      input.release('Space')
    }
    // Approach under power from Backlash Lane. Brake and park.
    put(-30, 67.55)
    input.press('KeyW')
    for (let i = 0; i < 180 && body.translation().z < 75.3; i++) tick()
    input.release('KeyW')
    input.press('Space')
    wait(1.65)
    need(lift.busy, 'street approach')
    input.release('Space')
    body.setLinvel({ x: 0, y: 0, z: 8 }, true)
    wait(.08)
    need(!lift.busy, 'pinned after being knocked off the lift')
    put()
    input.press('Space')
    wait(1.7)
    need(lift.busy, 'second visit')
    seat()
    need(!lift.raised, 'reset lift')
    // Driving off road dirties the paint. Use fresh vehicles to keep
    // the service checks above independent of the car wash.
    hz = 60
    for (const name of ['Family hatchback', 'Air Mail van']) {
      seat(name)
      wreck()
      limpHome()
    }
    seat('Milk float')
    need(drive.car.name === 'Milk float', 'wrong vehicle for float service')
    put()
    input.press('Space')
    wait(2.43)
    need(lift.busy && body.translation().y > 1.49 && staff.every(f => f.up && f.act === 'tighten'), 'float fit')
    need(!feeds().length && a.tyres.every(w => w.visible), 'service duplicated wheels')
    input.release('Space')
    // A fire interrupts the lift. No repair or reset of the fuse.
    t.spec.onStrike(t, { at: new T.Vector3().copy(body.translation()), v: new T.Vector3(0, 0, 21), speed: 21, by: null })
    wait(.12)
    need(!lift.busy && t.spec.burning(), 'service put out a fire')
    wait(1.23)
    need(t.state !== 'home' && !drive.car, 'still driving a burning wreck')
    seat()
    need(!feeds().length && staff.every(f => f.up && Math.abs(f.at.x + 30) > 3), 'crew reset')
    return rows
  }, TREAD)
  assert.deepEqual(errors, [])
  console.table(rows)
} finally { await browser.close() }
