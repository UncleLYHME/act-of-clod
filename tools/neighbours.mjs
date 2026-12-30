// node tools/neighbours.mjs [60] — follow both sides of a greeting and a kick.
// Place one extra on an actual pavement. From there, use only the controls.
import assert from 'node:assert/strict'
import { Quaternion } from 'three'
import { launch, ready, painted } from './browser.mjs'

const hz = Number(process.argv[2] ?? 60)
const browser = await launch()
try {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 }, hasTouch: true, isMobile: true })
  const page = await context.newPage(), errors = []
  await ready(page, '?manual&q=low&blank', errors)
  await page.evaluate(hz => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    const tick = seconds => step(Math.round(seconds * hz), 1 / hz, false)
    const pad = { connected: true, mapping: 'standard', id: 'Test pad', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    navigator.getGamepads = () => [pad]
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    tick(.3)
    const streets = g.town.life.streets, c = streets.people[0], a = c.actor
    const start = (distance, device, side, walking) => {
      a.leave()
      input.flush()
      input.use(device)
      g.stroll(new T.Vector3(6.95, .29, 39.1), 0, false, () => {})
      tick(.42)
      // Isolate the pair. A passer-by can interrupt a wave to chat
      // or run into the witness before they hit the ground.
      for (const { actor } of streets.people) actor.leave()
      c.feet.reset()
      const p = g.walker.pos.clone().add(new T.Vector3(side, 0, -distance))
      a.cast({ ...a.who, prop: 'case' }, p, 0, 'Part-time witness')
      c.mind = { kind: 'idle', act: 'stand', left: 80, prop: null }
      c.jog = false
      c.from = streets.map.nearest(p.x, p.z)
      c.route = []
      if (walking) {
        c.mind = { kind: 'walk' }
        c.route = [streets.map.nearest(p.x, g.walker.pos.z)]
        c.think = 20
        c.aside = 0
      }
      tick(.16)
    }
    const read = () => {
      const f = g.state.fling, foot = f.foot, arm = g.ragdoll.limbs.foreL.body
      const wrist = new T.Vector3(0, -.17, 0).applyQuaternion(arm.rotation()).add(arm.translation())
      return {
        wave: foot.wave.active, raised: wrist.y - g.walker.pos.y, answering: !!a.reply, arm: a.fig.limbs.outL,
        chest: g.ragdoll.limbs.chest.body.rotation(), forearm: arm.rotation(),
        held: a.fig.prop, waiting: c.mind.left, boot: foot.smack.boot?.kind, up: a.up, act: a.act, next: c.route[0],
        hint: [!!g.moment.wave, !!g.moment.kick], visible: g.rig.reveal, credited: f.blame.mine(a.thing),
        lines: f.claim.lines.filter(l => l.text === a.thing.name).length,
        gap: g.walker.pos.distanceTo(a.at), z: a.thing.body.translation().z, yaw: g.rig.heading,
      }
    }
    window.street = { tick, start, read, pad }
  }, hz)
  const start = async (distance, device = 'keys', side = -.04, walking = false) => {
    await page.evaluate(p => street.start(...p), [distance, device, side, walking])
    return after(0)
  }
  const after = seconds => page.evaluate(s => { if (s) street.tick(s); return street.read() }, seconds)
  const button = (n, pressed) => page.evaluate(([n, pressed]) => {
    street.pad.buttons[n] = { value: Number(pressed), pressed }
  }, [n, pressed])
  const shot = async name => {
    if (!process.env.OUT) return
    await page.evaluate(() => clod.step(0))
    await painted(page)
    await page.screenshot({ path: process.env.OUT + '/neighbours-' + name + '.png' })
  }

  const key = page.keyboard
  // The same H key and stick clicks operate the car while seated.
  await key.press('h')
  await key.press('x')
  const seated = await page.evaluate(() => clod.input.read(1 / 60, true, false))
  assert.ok(seated.headlights && !seated.wave && !seated.kick)
  await button(10, true)
  await button(11, true)
  const sticks = await page.evaluate(() => clod.input.read(1 / 60, true, false))
  assert.ok(sticks.headlights && sticks.changeView && !sticks.wave && !sticks.kick)
  await button(10, false)
  await button(11, false)
  const onWay = await start(4.5, 'keys', -.04, true)
  assert.ok(onWay.act === 'walk' && onWay.next !== undefined)
  await key.press('h')
  const paused = await after(.59)
  assert.ok(paused.answering && paused.act === 'stand' && paused.z > onWay.z)
  const waving = await after(.5)
  assert.equal(waving.z, paused.z)
  const resumed = await after(.91)
  assert.ok(!resumed.answering && resumed.act === 'walk' && resumed.z > paused.z + .25, JSON.stringify(resumed))
  assert.equal(resumed.held, 'case')
  assert.equal(resumed.next, onWay.next)

  const far = await start(2.5)
  assert.deepEqual(far.hint, [true, false])
  // Expire the general tips first, then the greeting while still in sight.
  const tips = await page.evaluate(() => {
    const { hud } = clod.game
    const offer = (seconds, wave, kick, device = 'keys') => {
      hud.hints(seconds, device, { kind: 'foot', wave, kick })
      return document.querySelector('.hud .keys').textContent
    }
    return [offer(6, false, false), offer(.01, true, false), offer(6, true, false),
      offer(.01, true, true), offer(.01, false, false), offer(6, true, true), offer(.01, true, true, 'pad')]
  })
  assert.deepEqual(tips.map(t => t.includes('Kick')), [false, false, false, true, false, false, true])
  assert.ok(tips[1].includes('Wave') && !tips[0] && !tips[2] && !tips[4], JSON.stringify(tips))
  assert.ok(tips[6].includes('Click LS') && tips[6].includes('Click RS'), JSON.stringify(tips))
  for (const action of ['q', 'x', 'Space']) {
    await key.press('h')
    const before = await after(.6)
    await key.press(action)
    const first = await after(1 / hz)
    assert.ok(before.raised > .7 && !first.wave && first.raised > .49, 'arm snapped down on ' + action + ' ' + first.raised)
    if (action === 'q') {
      // The wind-up starts from the raised arm. Even a palm that
      // stays high can hide an instant twist at the shoulder or elbow.
      const rotation = q => new Quaternion().copy(q).normalize()
      const speed = part => rotation(before[part]).angleTo(rotation(first[part])) * hz
      assert.ok(speed('chest') < 6, 'chest snapped into a swat at ' + speed('chest') + ' rad/s')
      assert.ok(speed('forearm') < 18, 'forearm snapped into a swat at ' + speed('forearm') + ' rad/s')
    }
    assert.ok((await after(.43)).raised < .49, 'arm stayed up on ' + action)
    await after(.92)
  }
  await start(2.5)
  await key.down('h')
  const rising = await after(.16)
  assert.ok(rising.wave && !rising.answering)
  const together = await after(.5)
  assert.ok(together.raised > .73 && together.arm > 2 && together.answering)
  assert.ok(together.visible === 1 && !together.lines && !together.credited)
  assert.equal(together.held, 'case')
  assert.equal(together.yaw, 0)
  await shot('wave')
  const quiet = await after(1.29)
  assert.ok(!quiet.wave && !quiet.answering && quiet.arm < .5 && quiet.waiting < together.waiting)
  await key.up('h')
  await key.press('x')
  const miss = await after(.27)
  assert.equal(miss.boot, 'kick')
  assert.ok(miss.up && !miss.lines && !miss.credited)
  await after(.55)
  await key.press('h')
  await after(.1)
  await key.press('Space')
  const interrupted = await after(.3)
  assert.ok(!interrupted.wave && !interrupted.answering)
  assert.deepEqual(interrupted.hint, [false, false])

  await start(2.5)
  await key.press('h')
  assert.ok((await after(.6)).answering)
  await key.down('w')
  const close = await after(.47)
  await key.up('w')
  assert.ok(close.gap > .78 && close.gap < 1.13 && close.hint[1], JSON.stringify(close))
  await key.down('x')
  const raised = await after(.13)
  assert.ok(raised.boot === 'kick' && raised.up && !raised.lines && !raised.wave)
  const hit = await after(.13)
  assert.ok(!hit.up && !hit.answering && hit.credited && hit.lines === 1, JSON.stringify(hit))
  await shot('kick')
  const landed = await after(.68)
  await key.up('x')
  assert.ok(!landed.boot && landed.lines === 1 && landed.z < hit.z - .78, JSON.stringify({ hit, landed }))
  assert.equal(landed.hint[1], false)
  await shot('landed')

  await start(1, 'pad', .13)
  await button(10, true)
  const hello = await after(.63)
  assert.ok(hello.wave && hello.answering && hello.raised > .7)
  await button(10, false)
  await button(11, true)
  const pad = await after(.32)
  await button(11, false)
  assert.ok(!pad.up && !pad.wave && !pad.answering && pad.lines === 1)
  await after(.52)

  const wave = page.locator('.thumb.wave'), kick = page.locator('.thumb.kick')
  await start(2.6, 'touch')
  assert.ok(await wave.isVisible() && await kick.isHidden())
  await start(.97, 'touch', .07)
  for (const [width, height] of [[1024, 768], [568, 320], [320, 568], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await painted(page)
    await after(.05)
    assert.ok(await wave.isVisible() && await kick.isVisible())
    const conflicts = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('.thumb, .stick')].filter(e => e.checkVisibility())
      const list = []
      for (const e of buttons.filter(e => e.matches('.wave, .kick'))) {
        const r = e.getBoundingClientRect()
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) list.push(e.innerText)
        for (const b of buttons) {
          const t = b.getBoundingClientRect()
          if (e !== b && t.right > r.left && t.left < r.right && t.top < r.bottom && t.bottom > r.top) list.push(e.innerText + ' / ' + b.innerText)
        }
      }
      return list
    })
    assert.deepEqual(conflicts, [], width + ' × ' + height)
    await shot('touch-' + width)
  }
  await wave.tap()
  const phone = await after(.68)
  assert.ok(phone.wave && phone.answering && phone.visible === 1)
  await kick.tap()
  const fall = await after(.4)
  assert.ok(!fall.up && fall.lines === 1 && !fall.answering)
  assert.ok(await kick.isHidden())
  assert.deepEqual(errors, [])
  console.log('PASS', hz, 'Hz — returned wave, missed kick, interruption, walk-up, single contact, stick clicks and touch')
} finally { await browser.close() }
