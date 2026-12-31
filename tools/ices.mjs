// One round by road, or alternate serving windows in the quick check.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 896, height: 504 })
try {
  const result = await page.evaluate(long => {
    const { game: g, step, input, THREE: T, save } = clod
    const { guide, town, walker: w } = g, { ices } = town.districts
    const { van, shop, buyers } = ices, { body } = van, bays = Array.from(buyers.keys())
    const pillars = g.physics.things.filter(t => t.name.startsWith('Air Mail · '))
    const wait = (n = 1) => step(n, 1 / 30, false)
    const tap = key => { input.press(key); input.release(key); wait() }
    const here = () => [w.pos.x, w.pos.z, w.yaw, w.vel.length()].map(x => +x.toFixed(2))
    const need = (ok, why) => { if (!ok) throw Error(why + ' · ' + ices.progress + ' at ' + here()) }
    const key = guide.places.find(a => a.symbol === 'ices')
    const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (k, o) => {
      // Count both strokes of the van's bell, even near a station.
      if (k !== 'ding' || !o?.at || gap(o.at, body.translation()) < 1.2) sounds.push(k)
      play(k, o)
    }
    const fresh = () => {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.wild = false
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      wait(10)
      sounds.length = 0
    }
    const tally = () => document.querySelector('.tally').textContent
    const board = pin => {
      const entry = guide.door(key).clone()
      const facing = new T.Vector3(1, 0, 0).applyQuaternion(body.rotation())
      g.stroll(entry, Math.atan2(facing.x, -facing.z), false, () => {})
      wait(16)
      const drive = g.state.fling.foot.drive
      if (pin) guide.pin(pin)
      need(drive.nearby === van, 'no van at the map pin')
      tap('KeyC')
      bot.transfer(true)
      wait(18)
      need(drive.car === van && guide.vehicle === van, 'not in the van')
      return drive
    }
    const park = (bay, out, along, angle) => {
      body.setTranslation(bay.point(out, along), true)
      body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), bay.yaw + angle), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      wait(22)
    }
    const shut = () => !ices.serving && !ices.scoop.visible && !ices.cradle.visible && shop.shutters.every(p => !p.rotation.x)
    const serve = (bay, ring, side) => {
      const a = buyers.get(bay), count = ices.progress
      const before = a.at.clone(), angle = [], active = new Set()
      let near = Infinity, cone, cream = false, wafer = false, visible = false
      sounds.length = 0
      tap(ring)
      for (let i = 0; i < 246; i++) {
        wait()
        active.add(a.act)
        if (ices.scoop.visible) {
          cone = ices.scoop.position.clone()
          wafer ||= !ices.top.visible && ices.cradle.visible
          cream ||= ices.top.visible && ices.top.scale.y > .2 && ices.top.scale.y < .8
        }
        angle.push(shop.shutters[side > 0 ? 1 : 0].rotation.x)
        need(!shop.shutters[side > 0 ? 0 : 1].rotation.x, 'opened the traffic side')
        near = Math.min(near, a.at.distanceTo(body.translation()))
        if (a.act === 'collect' && cone) {
          const point = cone.clone().project(clod.camera)
          visible ||= Math.max(Math.abs(point.x), Math.abs(point.y)) < .86 && point.z < 1
        }
        if (a.fig.prop === 'cornet') break
      }
      need(a.fig.prop === 'cornet' && cone && gap(cone, a.at) < .73 && near < 2 &&
        ices.progress !== count, 'no handoff at ' + bay.name + ' · ' + tally() + ' · ' + JSON.stringify(a.at))
      need(sounds.filter(s => s === 'ding').length === 2 && sounds.includes('coin') && !sounds.includes('alarm'),
        'no service bell · ' + sounds.join())
      need(visible && wafer && cream && active.has('collect') && active.has('walk') && Math.min(...angle) < -1.49, 'missed animation')
      wait(165)
      need(gap(before, a.at) < .16 && shut() && a.fig.prop === 'cornet', 'did not return to ' + bay.name)
    }
    fresh()
    const first = bays[0]
    g.stroll(first.point(0, -2.73), Math.PI / 2, false, () => {})
    wait(24)
    need(tally().includes('BELL'), 'no hint at rear button · ' + tally())
    serve(first, 'KeyQ', 1)
    tap('KeyQ')
    wait(25)
    need(shut() && ices.progress === '1/4', 'duplicate order')
    // Slap the bodywork away from the button. It should still set off the alarm.
    g.stroll(first.point(.71, -2.638), Math.PI / 2, false, () => {})
    wait(28)
    sounds.length = 0
    tap('KeyQ')
    wait(22)
    need(sounds.includes('alarm') && !sounds.includes('ding'), 'ordinary body panel rang the bell')
    fresh()
    board(guide.garage)
    need(guide.target === guide.garage, 'overrode active route')
    tap('KeyF')
    wait(29)
    need(ices.serving && ices.scoop.visible, 'order never started')
    input.press('KeyW')
    wait(46)
    input.release('KeyW')
    need(shut() && ices.progress === '0/4' && buyers.get(first).fig.prop === 'none', 'served while moving')
    sounds.length = 0
    tap('KeyF')
    wait(24)
    need(sounds.includes('horn') && !ices.serving, 'failed to honk in motion')
    park(first, 0, 0, Math.PI / 2)
    tap('KeyF')
    wait(29)
    need(shut(), 'served across both lanes')
    park(first, 0, 0, 0)
    tap('KeyF')
    wait(32)
    need(ices.serving, 'no order before fire')
    van.spec.onStrike(van, { at: new T.Vector3().copy(body.translation()), v: new T.Vector3(0, 0, 22), speed: 22, by: null })
    wait(57)
    need(shut() && ices.progress === '0/4' && !guide.available(key), 'served after explosion')
    fresh()
    board()
    tap('KeyF')
    wait(32)
    need(ices.serving, 'no order before restart')
    town.reset()
    need(shut() && ices.current === first && [...buyers.values()].every(a => a.fig.prop === 'none'), 'dirty restart')
    fresh()
    board()
    park(bays[2], .18, .79, -.12)
    need(guide.trail?.metres === 0 && guide.trail.aim === bays[2].aim && guide.door(key) === bays[2].aim &&
      document.querySelector('.street .pin').hidden, 'sent a parked van away from a waiting customer')
    park(bays[2], 0, 6, 0)
    need(guide.door(key) === first.aim && guide.trail?.metres > 0, 'changed the route without a sale')
    park(bays[2], .18, .79, -.12)
    serve(bays[2], 'KeyF', 1)
    need(ices.current === bays[3] && ices.progress === '1/4', 'missed an out of order sale')
    const { wear } = van.spec.axles
    wear.strike(town.site.time, 23, .99, .72)
    wait(65)
    need(guide.recovery.offer === van && guide.canTow, 'no tow')
    tap('KeyT')
    wait(268)
    need(!wear.damaged && ices.progress === '1/4' && guide.door(key) === bays[3].aim && guide.vehicle === van,
      'tow erased order book')
    fresh()
    const drive = board()
    need(guide.driveUp && guide.target === key, 'no route')
    need(pillars.length === 15 && bays.length === 12, 'postboxes or serving bays missing')
    guide.pin(null)
    wait(8)
    need(!guide.target, 'cannot clear pin')
    guide.pin(key)
    const trip = []
    if (!long) {
      // A crash before the first sale must not strand the whole route.
      const a = buyers.get(first)
      a.thing.loosen()
      a.thing.body.setLinvel({ x: -16, y: 6, z: 0 }, true)
      wait(52)
      need(gap(first.stand, a.thing.body.translation()) > 7, 'did not throw the customer clear · ' + JSON.stringify(a.thing.body.translation()))
      tap('KeyF')
      need(!ices.serving, 'served a falling customer')
      // A replacement may start at either end of the queue. Wait for
      // the actual walk back to finish, including the post-fall delay.
      for (let n = 0; n < 390 && (!a.up || gap(first.stand, a.at) >= .17); n++) wait()
      need(a.up && gap(first.stand, a.at) < .17, 'queue never recovered · ' + JSON.stringify(a.at))
    }
    for (const [i, bay] of bays.entries()) {
      const trail = guide.trail
      if (!i) need(trail?.metres === 0, 'sent a parked van back onto the road')
      need(guide.target === key && ices.current === bay && guide.door(key) === bay.aim, 'wrong stop')
      if (i) need(trail?.legs.length && trail.legs.every(l => l.by === 'drive') &&
        gap(trail.legs.at(-1), bay.aim) < 2, 'no route to ' + bay.name + ' · ' + JSON.stringify(trail))
      let frames = 0, side = 1
      if (long) {
        // Isolate the driving directions from refuelling stops between rounds.
        if (i % 4 === 0) van.spec.axles.tank.fill(Infinity)
        let closest = Infinity, stale = 0
        while (gap(w.pos, bay.aim) > 2.08) {
          const { aim, metres } = guide.trail
          if (metres < closest) { closest = metres; stale = 0 }
          const angle = Math.atan2(aim.x - w.pos.x, aim.z - w.pos.z) - w.yaw
          const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
          input.stick.x = -Math.max(-1, Math.min(1, turn * 3.62))
          input.stick.y = w.vel.length() < (Math.abs(turn) > .41 || metres < 13 ? 5.7 : 10.6) ? 1 : 0
          wait()
          for (const p of pillars) if (gap(p.home.p, w.pos) < 5.5) {
            for (const a of p.colliders) for (const c of van.colliders) {
              const hit = a.contactCollider(c, .65)
              need(!hit || hit.distance >= .65, 'cut too close to ' + p.name + ' · ' + hit?.distance)
            }
          }
          ++frames
          if (++stale > 180 || frames > 3600 || drive.car !== van)
            throw Error('stuck ' + JSON.stringify({ i, frames, here: here(), metres, aim, route: guide.trail?.legs.slice(0, 5) }))
        }
        input.stick.x = input.stick.y = 0
      } else if (i) {
        side = i % 2 ? -1 : 1
        park(bay, -.38, .84, (side < 0 ? Math.PI : 0) - .135)
      }
      input.press('Space')
      wait(24)
      need(tally().includes('horn'), 'no prompt · ' + tally() + ' ' + JSON.stringify(trail?.legs.slice(-5)))
      need(guide.trail?.metres === 0 && document.querySelector('.street .pin').hidden, 'directions disagree with the serving prompt')
      if (long) side = Math.cos(w.yaw - bay.yaw) < 0 ? -1 : 1
      serve(bay, 'KeyF', side)
      if (ices.current) need(guide.trail.metres > 20 && !document.querySelector('.street .pin').hidden, 'lost the next bay')
      input.release('Space')
      const extras = g.state.fling.claim.lines.filter(l => l.text === 'Extra ice cream round' && l.amount === 2500)
      need(extras.length === Math.max(0, Math.floor((i + 1) / 4) - 1), 'wrong number of extra payments')
      need(guide.stamped(key) === (i >= 3), 'wrong first stamp')
      trip.push({ stop: bay.name, frames, metres: trail?.metres, side, where: here() })
    }
    tap('KeyF')
    wait(32)
    const paid = g.state.fling.claim.lines.filter(l => l.text === 'Outstanding soft service' && l.amount === 2500)
    need(shut() && paid.length === 1 && save.outings?.includes('ices') && !guide.target && guide.stamped(key), 'incorrect payout')
    return trip
  }, process.argv.includes('--drive'))
  assert.deepEqual(errors, [])
  console.table(result)
} finally { await browser.close() }
