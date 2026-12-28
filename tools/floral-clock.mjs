// Approach from the path, pass the bedding and wind the brass key.
// The running hand yields to shoes. Only a successful jump pays.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 920, height: 518 })
try {
  const proof = await page.evaluate(() => {
    bot.clean()
    const { game: g, input, step, THREE: T } = clod
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key) }
    wait(19)
    const { town, walker: w } = g, { railway, site } = town
    const { key, hand, drive } = railway.clock, { x, z } = key.home.p
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, pos: w.pos, yaw: w.yaw,
        floor: w.floor?.name, spin: drive, t: site.time, paid, hint: railway.hint(w.pos) }))
    }
    const rewards = [], paid = []
    const award = site.events.reward
    site.events.reward = (text, value) => {
      if (text === 'Leap second') paid.push(value)
      award(text, value)
    }
    const approach = (a = 0) => {
      town.reset()
      g.stroll(new T.Vector3(x + 7.15 * Math.sin(a), .1, z + 7.15 * Math.cos(a)), -a, false, () => {})
      wait(Math.round(.57 * hz))
      input.press('KeyW')
      for (let n = 0; n < 3 * hz && Math.hypot(w.pos.x - x, w.pos.z - z) > .869; n++) wait()
      input.release('KeyW')
      wait(Math.round(.138 * hz))
      need(!drive.spinning(site.time) && railway.hint(w.pos)?.includes('key'), 'missing key prompt')
      tap('KeyQ')
      wait(Math.round(.32 * hz))
      need(drive.spinning(site.time) && railway.hint(w.pos)?.includes('Jump'), 'could not wind from ' + a)
      const lobe = new T.Vector3(.287, .261, 0).applyQuaternion(railway.clock.keyTop.quaternion).add(key.home.p)
      need(key.colliders[1].containsPoint(lobe), 'winding key turned without its collider')
    }
    const away = () => {
      wait(Math.round(.272 * hz))
      input.press('KeyS')
      wait(Math.round(.43 * hz))
      input.release('KeyS')
      wait(Math.round(.169 * hz))
    }
    const jump = () => {
      const eye = hand.spec.object, p = new T.Vector3()
      let max = 0
      for (let i = 0; i < hz * 8 && drive.spinning(site.time) && !drive.credit; ++i) {
        const a = drive.angle
        const arc = a - Math.atan2(w.pos.x - x, z - w.pos.z)
        if (w.grounded && (drive.paused || Math.cos(arc + .691) > .995)) tap('Space')
        wait()
        max = Math.max(max, (drive.angle - a) * hz)
        p.set(0, 0, -3.19).applyQuaternion(eye.quaternion).add(eye.position)
        need(hand.colliders[0].containsPoint(p), 'red hand moved without its collider')
      }
      need(drive.credit && max <= 2.51, 'jump missed, or clock skipped')
      wait(Math.ceil(hz * (8.2 - drive.age(site.time))))
      need(!drive.spinning(site.time) && w.grounded && g.state.fling.foot, 'bad landing')
    }
    for (const rate of [60, 30, 120]) {
      hz = rate
      paid.length = 0
      approach()
      away()
      const here = w.pos.clone()
      for (let i = 0; i < 4.5 * hz && !drive.paused; ++i) wait()
      const angle = drive.angle
      wait(Math.round(hz * .36))
      need(drive.paused && drive.angle === angle && here.distanceTo(w.pos) < .19, 'dragged a stationary player')
      need(!drive.credit && paid.length === 0, 'rewarded a miss')
      jump()
      need(paid.join() === '1500', 'missing jump award')
      input.press('KeyW')
      for (let n = 0; n < 2 * hz && w.pos.z - z > .79; n++) wait()
      input.release('KeyW')
      wait(Math.round(hz * .23))
      tap('KeyQ')
      wait(Math.round(hz * .334))
      need(drive.spinning(site.time) && !drive.credit, 'failed to re-arm')
      away()
      jump()
      need(paid.join() === '1500', 'paid twice')
      rewards.push(paid[0])
    }
    hz = 60
    for (const i of [3, 5, 7, 8, 9, 12, 14]) approach(i * Math.PI / 8)
    for (const part of [key, hand]) {
      part.loosen()
      wait(12)
      need(!railway.hint(w.pos), 'still offered a broken clock')
      town.reset()
      wait(2)
      need(hand.state === 'home' && key.state === 'home' && !drive.credit && !drive.spinning(site.time), 'failed reset')
    }
    return { rewards, angle: drive.angle }
  })
  assert.deepEqual(errors, [])
  console.log('Floral clock', proof)
} finally {
  await browser.close()
}
