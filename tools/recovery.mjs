// Lose the two front wheels in separate impacts, call a flatbed on the
// actual map and get the same car back. Include the on-foot rollover case.
import assert from 'node:assert/strict'
import { launch, painted, ready } from './browser.mjs'
import { REPAIRS } from '../src/world/layout.ts'

const browser = await launch(), errors = []
try {
  const page = await browser.newPage({ viewport: { width: 920, height: 540 }, hasTouch: true })
  await ready(page, '?manual&q=low&blank', errors)
  page.setDefaultTimeout(5000)
  const wait = (n = 2) => page.evaluate(n => rig.tick(n), n)
  const key = async k => { await page.keyboard.press(k); await wait() }
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const call = async () => { await key('m'); await button('Call tow').tap(); await wait() }
  const phone = await page.context().newCDPSession(page)
  const checkPrompt = async (touch) => {
    for (const [width, height, notch] of [
      [390, 844], [844, 390], [844, 390, 62], [932, 430, 59], [1024, 768], [960, 720], [940, 850], [640, 820], [675, 1012], [700, 920], [760, 900],
      [360, 640], [568, 320], [480, 320], [500, 360], [520, 410], [530, 480], [600, 820], [320, 480], [320, 568],
    ]) {
      if (notch && !touch) continue
      await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: notch ? 21 : 0, left: notch ?? 0, right: notch ?? 0 } })
      await page.setViewportSize({ width, height })
      await page.evaluate(async ([touch, notch]) => {
        clod.input.use(touch ? 'touch' : 'keys')
        const guide = clod.game.guide
        guide.pin(notch || innerHeight === 480 ? guide.addresses.reduce((a, b) => a.name.length >= b.name.length ? a : b) : guide.garage)
        clod.game.hud.news("Police in pursuit of a van full of other people's money")
        const { claim } = clod.game.state.fling, before = claim.total
        claim.total = 8888888
        rig.tick(2)
        claim.total = before
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const get = selector => document.querySelector(selector).getBoundingClientRect()
        const tow = get(touch ? '.thumb.tow' : '.hud .tow')
        rig.need(!get('.thumb.gas').width, 'gas pedal offered for a disabled car')
        if (touch && clod.game.moment.kind === 'driving') {
          rig.need(get('.thumb.flop').width && document.querySelector('.thumb.flop').textContent === 'Brake', 'missing brake on a coasting wreck')
        }
        rig.need(tow.width > 0 && tow.left >= 0 && tow.right <= innerWidth && tow.top >= 0 && tow.bottom <= innerHeight, 'unreachable tow')
        rig.need(get('.chain').height < 85, 'stretched multiplier')
        const news = get('.live.on')
        const clear = (a, b) => a.top >= b.bottom || a.bottom <= b.top || a.left >= b.right || a.right <= b.left
        rig.need(document.querySelector('.tally').checkVisibility({ opacityProperty: true }), 'hidden damage warning')
        rig.need(clear(news, tow), 'tow covered by headline at ' + innerWidth)
        if (touch && get('.pin').width) {
          rig.need(get('.pin').height < 83 && clear(get('.pin'), get('.stick.rest')), 'collapsed destination at ' + innerWidth)
        }
        const items = '.chain.on, .dials, .pin, .tally, .claim-slip, .thumb:not(.tow), .stick.rest'
        for (const item of document.querySelectorAll(items)) {
          if (!item.checkVisibility({ opacityProperty: true })) continue
          const r = item.getBoundingClientRect()
          rig.need(clear(r, tow), 'tow covered by ' + item.className + ' at ' + innerWidth)
          if (touch) rig.need(clear(r, news), 'headline covered by ' + item.className + ' at ' + innerWidth)
        }
      }, [touch, notch])
    }
  }
  const setup = (hz = 60, roll = false) => page.evaluate(args => rig.crash(...args), [hz, roll])
  await page.evaluate(bay => {
    const { game: g, input, step, camera, THREE: T } = clod
    const { town, guide, physics } = g, { lift } = town, { recovery } = guide
    // Leave the first bumper and wheel free to roll without affecting
    // the next hit. Each test has a clear approach on the ring road.
    const walls = [[78.88, -98], [83.8, -123]]
    for (const [x, z] of walls) town.site.add({ name: 'Barrier', nature: 'fixed', cover: 'street',
      at: [x, 1, z], value: 0, shapes: [{ kind: 'box', half: [2, 1, .43] }] })
    const car = town.parked.find(t => t.name === 'Family hatchback'), { body } = car, a = car.spec.axles
    const other = town.parked.find(t => t !== car).body
    const debris = () => physics.things.filter(t => t.name === 'Loose wheel' && t.state !== 'gone')
    let hz = 60, drive
    const tick = (n = 1) => step(n, 1 / hz, false)
    const wait = s => tick(Math.round(s * hz))
    const tap = code => { input.press(code); input.release(code); tick() }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, at: body.translation(), missing: a.wear.missing, time: recovery.age }))
    }
    const park = (b, x, z, rolled = false) => {
      b.setTranslation({ x, y: rolled ? 1.51 : .71, z }, true)
      b.setRotation(new T.Quaternion(0, 0, +rolled, +!rolled), true)
      b.setLinvel(new T.Vector3(), true)
      b.setAngvel(new T.Vector3(), true)
      wait(rolled ? 2.25 : .5)
    }
    const seat = rate => {
      hz = rate
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      const traffic = town.life.traffic
      traffic.most = 0
      for (const d of traffic.drivers) d.car.leave()
      wait(.27)
      tap('KeyC')
      bot.transfer(true)
      drive = g.state.fling.foot.drive
      need(drive.car === car && !recovery.offer && !recovery.active && !a.wear.missing, 'offer for a sound car')
    }
    const perch = () => {
      seat(60)
      town.site.add({ name: 'High kerb', nature: 'fixed', cover: 'street', at: [81, .24, -115],
        value: 0, shapes: [{ kind: 'box', half: [.41, .24, .56] }] })
      body.setTranslation({ x: 81, y: 1.02, z: -115 }, true)
      body.setRotation(new T.Quaternion(), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      wait(.4)
      need(!recovery.offer, 'brief loss of grip counted as stranded')
      wait(.75)
      need(!drive.grounded && !a.wear.damaged && recovery.offer === car, 'no help for a beached car')
    }
    const crash = (rate, roll) => {
      seat(rate)
      tap('KeyH')
      for (const [i, [, z]] of walls.entries()) {
        park(body, 81.34, z - 5)
        body.setLinvel({ x: 0, y: 0, z: 22 }, true)
        tick()
        need(!recovery.offer, 'tow while moving')
        wait(1.72)
        need(a.wear.missing === i + 1, 'missed the corner')
        if (!i) {
          park(body, bay.x, bay.z)
          need(!recovery.offer && lift.hint(g.walker.pos, true)?.includes('Hold'), 'tow displaced the brake prompt')
        }
      }
      input.press('Space')
      wait(.77)
      input.release('Space')
      const rest = new T.Quaternion().copy(body.rotation())
      for (const [i, tyre] of a.tyres.entries()) {
        const part = tyre.visible ? tyre : a.hubs[i]
        const y = part.position.clone().applyQuaternion(rest).add(body.translation()).y
        need(Math.abs(y - (tyre.visible ? a.radius : .146)) < .009, 'two-wheel wreck off the road at ' + i)
      }
      if (roll) {
        park(body, 78.88, -113, true)
        need(drive.car === car && recovery.offer === car && !g.walker.body.isEnabled(), 'thrown through the roof')
        tap('KeyC')
        need(!drive.busy && drive.intent.pending?.leaving, 'climbed out on first tap')
        tap('KeyC')
        need(drive.transfer?.leaving, 'no climb out of the overturned car')
        bot.transfer(false)
        const near = g.walker.pos.clone()
        g.walker.start(new T.Vector3(81, 0, -106), 0, false)
        wait(.33)
        need(!recovery.offer, 'called from across the street')
        g.walker.start(near.setY(0), 0, false)
      }
      wait(.17)
      need(recovery.offer === car && !!drive.car !== roll && debris().length === 2, 'stranded without help')
      need(!document.querySelector('.hud').hidden && document.body.innerText.includes('Call a tow'), 'missing directions')
      if (!roll && input.device === 'keys') need(document.querySelector('.hud .keys').textContent.includes('Get out'), 'no way out of the wreck')
    }
    const block = (offset = 0) => park(other, bay.x, bay.z + offset)
    const clear = () => { other.setEnabled(false); tick(4) }
    const progress = () => [recovery.age, ...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov]
    function finish(roll) {
      const start = new T.Vector3().copy(body.translation()), view = progress().slice(1)
      need(recovery.active && g.moment.kind === 'boarding' && document.querySelector('.hud').hidden, 'active controls')
      let z = car.spec.object.position.z, peak = 0
      const t = g.state.fling.time
      for (let i = 0; i < hz * 4 && recovery.active; i++) {
        tick()
        if (!recovery.active) break
        const now = car.spec.object.position.z
        peak = Math.max(peak, (z - now) * hz)
        need(now <= z + .0001 && now >= bay.z - .01 && peak < 5.4, 'load jerked or rolled forward')
        z = now
        need(g.state.fling.time === t && start.distanceTo(body.translation()) < .0001 &&
          a.wear.missing === 2 && !lift.busy, 'moved the solver or granted repairs while unloading')
        need(recovery.truck.skates.filter(o => o.visible).length === 2, 'skates missing')
        need(a.hubs.every((hub, i) => hub.position.y === a.contacts[i].at[1]), 'hub sank through its skate')
        if (g.rig.calm) need(progress().slice(1).every((n, i) => n === view[i]), 'calm camera moved')
      }
      need(!recovery.active && !recovery.truck.root.visible && a.wear.missing === 2 && !recovery.offer, 'delivery state')
      need(drive.car === car && Math.abs(body.translation().z - bay.z) < .01 &&
        camera.position.y > 3.6 && camera.position.z < bay.z - 5.5, 'lost the driver or chase camera')
      need(!document.querySelector('.hud').hidden && document.body.innerText.includes('Securing'), 'asked for manual brake')
      need(!guide.target && !guide.stamped(guide.garage), 'garage pin or stamp')
      wait(.61)
      need(lift.busy && !recovery.offer, 'automatic brake')
      need(g.moment.pedals === 'held' && ![...document.querySelectorAll('.thumb.gas, .thumb.flop')].some(b => b.checkVisibility()), 'pedals on the lift')
      wait(5)
      need(!lift.busy && !a.wear.damaged && debris().length === 2 && a.tyres.every(o => o.visible), 'repairs or debris')
      need(g.moment.pedals === 'ready', 'pedals still locked after repair')
      need(g.doll.root.visible && a.headlights !== roll, 'switch or player lost')
      input.press('KeyW')
      wait(1.21)
      input.release('KeyW')
      need(body.translation().z > bay.z + 5 && !a.wear.damaged, 'no drive after recovery')
      return { hz, peak, roll }
    }
    const inLane = () => park(body, bay.x, bay.z + 6.5)
    window.rig = { tick, seat, crash, perch, block, clear, progress, finish, car, body, a, need, guide, lift, recovery, inLane }
  }, REPAIRS)
  // While rolling, the driver can reach for the handle before a tow
  // becomes available. Leave the whole confirmation clear of the chain.
  await page.evaluate(() => rig.seat(60))
  for (const [width, height] of [[320, 480], [320, 454], [360, 640], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => {
      const { input, game } = clod, { claim, foot } = game.state.fling
      input.use('touch')
      rig.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true)
      rig.body.setTranslation({ x: 81, y: 2.2, z: -113 }, true)
      rig.body.setLinvel({ x: 0, y: -1, z: 0 }, true)
      Object.assign(claim, { chain: 4, chainLeft: 1.2 })
      input.press('TouchUse')
      input.release('TouchUse')
      rig.tick(2)
      const handle = document.querySelector('.car-handle')
      const r = handle.getBoundingClientRect()
      rig.need(!game.guide.canTow && r.width && handle.textContent.includes('Climb out'), 'missing climb out prompt')
      const chain = document.querySelector('.chain.on').getBoundingClientRect()
      rig.need(r.top >= chain.bottom, 'chain covers climb out prompt at ' + innerWidth)
      const buttons = [...document.querySelectorAll('.thumb')].filter(el => el.checkVisibility())
      for (const b of buttons) {
        const box = b.getBoundingClientRect()
        rig.need(r.top >= box.bottom || r.bottom <= box.top || r.left >= box.right || r.right <= box.left,
          b.textContent + ' covers climb out prompt at ' + [innerWidth, innerHeight])
      }
      const actions = buttons.map(el => el.textContent)
      rig.need(!actions.some(a => ['Gas', 'Brake', 'View', 'Horn'].includes(a)), 'unavailable rollover controls ' + actions)
      rig.need(['Lights', 'Exit', 'Rear'].every(a => actions.includes(a)), 'lost working rollover controls ' + actions)
      foot.drive.intent.clear()
    })
  }
  await page.setViewportSize({ width: 920, height: 540 })
  const rows = []
  for (const hz of [30, 60, 120]) {
    const roll = hz === 120
    await setup(hz, roll)
    if (hz === 30) {
      for (const z of [0, 10.5]) {
        await page.evaluate(z => rig.block(z), z)
        await key('t')
        assert.ok(await page.locator('.hud .tow').isHidden())
        await key('m')
        assert.equal(await button('Bay busy').isDisabled(), true)
        assert.equal(await button('Call tow').count(), 0)
        await key('m')
        assert.equal(await page.evaluate(() => !rig.recovery.active && rig.body.translation().z < -90 && rig.a.wear.missing === 2), true)
      }
      await page.evaluate(() => { rig.clear(); rig.guide.start(rig.guide.courses[0]); rig.tick() })
      await key('t')
      await key('m')
      assert.equal(await button('Call tow').count(), 0)
      await button('End route').tap()
      await wait()
    }
    await page.evaluate(calm => { clod.game.rig.calm = calm; rig.guide.pin(rig.guide.garage) }, roll)
    await key('m')
    for (const [width, height] of [[568, 320], [320, 568], [920, 540]]) {
      await page.setViewportSize({ width, height })
      await wait()
      for (const action of ['Call tow', 'Clear pin']) {
        const b = await button(action).boundingBox()
        assert(b && b.height >= 39 && b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height,
          JSON.stringify({ action, b, width, height }))
      }
    }
    if (roll) {
      await page.setViewportSize({ width: 320, height: 568 })
      await painted(page)
      await button('Back').tap()
      await wait()
      await checkPrompt(true)
      await page.locator('.thumb.tow').tap()
    } else if (hz === 60) {
      await key('m')
      await checkPrompt(true)
      await checkPrompt(false)
      await page.setViewportSize({ width: 920, height: 540 })
      await key('t')
    } else await button('Call tow').tap()
    await wait(Math.round(hz * .41))
    if (hz === 60) {
      const denied = await page.evaluate(() => {
        const { sound } = clod.game, play = sound.play
        let denied = 0
        sound.play = function (cue, data) { if (cue === 'denied') denied++; return play.call(this, cue, data) }
        try {
          clod.input.press('KeyT')
          clod.input.release('KeyT')
          rig.tick()
        } finally { sound.play = play }
        return denied
      })
      assert.equal(denied, 0, 'T during the flatbed cutaway should be ignored')
      await key('m')
      assert.equal(await page.locator('.map, .phone').count(), 0)
      const before = await page.evaluate(() => rig.progress())
      await key('p')
      await key('m')
      await wait(106)
      assert.equal(await button(/Street map/).count(), 0)
      assert.deepEqual(await page.evaluate(() => rig.progress()), before)
      await button(/Carry on/).tap()
      await wait(3)
    }
    rows.push(await page.evaluate(r => rig.finish(r), roll))
  }
  await page.setViewportSize({ width: 920, height: 540 })
  await setup()
  await page.evaluate(() => rig.inLane())
  await call()
  await wait(218)
  await key('c')
  await page.evaluate(() => {
    const { need, a, lift, recovery, car, tick } = rig
    bot.transfer(false)
    tick(26)
    need(!lift.busy && a.wear.missing === 2 && recovery.offer === car, 'could not exit before servicing')
  })
  await key('m')
  assert(await button('Call tow').isEnabled())
  await key('m')
  for (const reason of ['key', 'restart', 'menu']) {
    await setup()
    await call()
    await wait(93)
    if (reason === 'key') await key('r')
    else {
      await key('p')
      await button(reason === 'restart' ? /Restart free roam/ : /Quit to menu/).tap()
      await wait(3)
    }
    await page.locator(reason === 'menu' ? '[data-confirm=menu]' : '[data-confirm=restart]').tap()
    await wait(3)
    const result = await page.evaluate(() => {
      const { recovery, lift, a, body } = rig, { game: g } = clod
      return [g.state.kind, recovery.active, recovery.truck.root.visible, lift.busy, a.wear.missing, body.translation().z < -90]
    })
    assert.deepEqual(result, reason === 'menu' ? ['menu', false, false, false, 0, false] : ['claim', false, false, false, 2, true])
  }
  await setup()
  await page.evaluate(() => {
    const { car, recovery, tick, need } = rig
    car.spec.onStrike(car, { at: new clod.THREE.Vector3().copy(car.body.translation()), v: new clod.THREE.Vector3(0, 0, 21), speed: 21, by: null })
    tick(2)
    need(car.spec.burning() && !recovery.offer, 'tow extinguished a fire')
    clod.input.use('touch')
    clod.game.hud.news('Getaway van takes wrong turn')
    tick()
    const warning = document.querySelector('.tally')
    need(warning.textContent.includes('on fire') && warning.checkVisibility({ opacityProperty: true }), 'missing fire warning')
  })
  await page.evaluate(() => rig.perch())
  await key('c')
  await page.evaluate(() => { bot.transfer(false); rig.tick(53) })
  await call()
  await wait(550)
  assert.equal(await page.evaluate(() => !rig.lift.busy && clod.game.state.fling.foot.drive.car === rig.car), true)
  assert.deepEqual(errors, [])
  console.table(rows)
} finally { await browser.close() }
