// Crash a real hatch, bring it to the shop, check the service in stages
// and drive off. The same handbrake is used on desktop, pad and touch.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 864, height: 486 })
try {
  const rows = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const { town, physics } = g, { lift } = town
    const wall = town.site.add({ name: 'Barrier', nature: 'fixed', cover: 'street', at: [78.88, 1, -98],
      value: 0, shapes: [{ kind: 'box', half: [2, 1, .43] }] })
    const hatch = town.parked.find(c => c.name === 'Family hatchback')
    const paint = hatch.spec.axles.chassis.geometry, bodies = physics.world.bodies.len()
    let hz = 60, t, body, a, drive, rig
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, name: t.name, at: body.translation(), time: lift.time, wear: a.wear }))
    }
    const wait = seconds => step(Math.max(1, Math.round(seconds * hz)), 1 / hz, false)
    const tick = () => wait(0)
    const tap = key => { input.press(key); input.release(key); tick() }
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
    function seat(van = false) {
      input.release('Space')
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      wait(.21)
      t = van ? town.parked.find(c => c.name === "Plumber's van") : hatch
      body = t.body
      a = t.spec.axles
      rig = town.site.cabins.rigs.get(t)
      if (van) {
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
    }
    const rows = []
    for (const fps of [30, 60, 120]) {
      hz = fps
      seat()
      wreck()
      tap('KeyH')
      put(-29.51, 77.51, .21)
      const riders = rig.riders.map(r => r.who)
      need(!lift.busy && ready()?.includes('Hold'), 'missing brake prompt')
      input.press('Space')
      wait(.23)
      need(!lift.busy, 'short stop started the lift')
      wait(.24)
      input.release('Space')
      need(lift.busy, 'missed a long brake')
      input.press('KeyW')
      let rise = 0, last = body.translation().y, jump = 0
      for (let f = 0; f < hz * 2 && lift.time < 1.91 && lift.busy; f++) {
        tick()
        const y = body.translation().y
        rise = Math.max(rise, y)
        jump = Math.max(jump, Math.abs(y - last) * fps)
        last = y
      }
      input.release('KeyW')
      const p = body.translation()
      need(lift.busy && rise > 1.35 && jump < 1.6 && Math.abs(p.x + 30) < .016 && Math.abs(p.z - 78.25) < .016, 'lift alignment or motion')
      need(a.wear.missing === 1 && broken(), 'instant service')
      wait(.79)
      need(!a.wear.damaged && a.wear.power === 1 && a.tyres.every(m => m.visible) && a.hubs.every(m => !m.visible), 'wheels')
      need(t.colliders.slice(-4).every(c => Math.abs(c.radius() - a.radius) < .001), 'physical tyres')
      need(paint === a.chassis.geometry && a.bumpers.every(b => b.mesh.visible && !b.exposed.visible), 'bodywork')
      need(a.headlights && a.lamps.every(l => !l.broken && l.lit.visible), 'headlight switch')
      need(broken() && debris() === 2, 'replaced windows early or erased crash site')
      wait(.88)
      need(!broken() && drive.car === t && rig.riders.every((r, i) => r.who === riders[i]), 'changed seats along with the glass')
      input.press('Space')
      wait(2)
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
    seat(true)
    put(-30.09, 78.84, Math.PI)
    input.press('Space')
    wait(2.3)
    need(lift.busy && body.translation().y > 1.49 && body.rotation().y > .99, 'van turned around')
    tap('KeyV')
    wait(.6)
    input.release('Space')
    tap('KeyC')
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
      tap('KeyC')
      need(lift.raised <= y + .03, 'jump up on cancel')
      bot.transfer(false)
      need(!lift.busy && !drive.car && body.translation().y < .71, 'stranded at height')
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
    return rows
  })
  assert.deepEqual(errors, [])
  console.table(rows)
} finally { await browser.close() }
