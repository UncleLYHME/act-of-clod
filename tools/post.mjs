// Run the postal round in a real van. --drive follows the published
// directions all the way. The shorter check starts at each approach.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { REPAIRS, WASH } from '../src/world/layout.ts'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 896, height: 504 })
try {
  const result = await page.evaluate(({ long, bay, wash }) => {
    const { game: g, step, input, THREE: T, save } = clod
    const { guide, town, walker: w } = g, { post, rounds } = town.districts
    const { van, boxes } = post, { body } = van
    const wait = (n = 1) => step(n, 1 / 30, false)
    const tap = key => { input.press(key); input.release(key); wait() }
    const here = () => [w.pos.x, w.pos.z, w.yaw, w.vel.length()].map(x => +x.toFixed(2))
    const need = (ok, why) => { if (!ok) throw Error(why + ' · ' + post.progress + ' at ' + here()) }
    const fresh = () => {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.wild = false
      town.life.traffic.most = 0
      for (const driver of town.life.traffic.drivers) driver.car.leave()
      wait(10)
    }
    const key = guide.places.find(a => a.symbol === 'post')
    function board(pin) {
      const entry = guide.door(key).clone()
      const q = body.rotation(), facing = new T.Vector3(1, 0, 0).applyQuaternion(q)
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
    fresh()
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (k, o) => { sounds.push(k); play(k, o) }
    const postbox = boxes[1]
    const freshPose = box => {
      // Like a render with an unmoving parent. A flap or flag that
      // forgot to wake the scenery batch can be ten pictures late.
      const root = box.flap.parent
      root.updateMatrixWorld()
      for (const part of [box.plate, box.flap]) {
        const expected = new T.Matrix4().compose(part.position, part.quaternion, part.scale)
        expected.premultiply(root.matrixWorld)
        need(expected.elements.every((x, i) => Math.abs(x - part.matrixWorld.elements[i]) < .00001),
          'stale ' + (part === box.plate ? 'flag' : 'flap'))
      }
      const shaft = new T.Vector3(1, 0, 0).applyQuaternion(box.plate.quaternion)
      need(Math.abs(shaft.y) < .00001, 'flag came off the hinge')
    }
    g.stroll(postbox.at.clone().add(new T.Vector3(0, 0, 1.08)), 0, false, () => {})
    wait(31)
    freshPose(postbox)
    tap('KeyQ')
    let open = 0
    for (let i = 0; i < 18; i++) {
      wait()
      open = Math.min(open, postbox.flap.rotation.x)
      freshPose(postbox)
    }
    need(open < -1.32 && !post.firing && post.current === boxes[0] && sounds.includes('paper'), 'failed knock')
    fresh()
    tap('KeyC')
    bot.transfer(true)
    const ordinary = g.state.fling.foot.drive.car
    ordinary.body.setTranslation({ x: 86.87, y: .719, z: boxes[0].at.z + 2.25 }, true)
    wait(25)
    need(g.state.fling.foot.drive.car === ordinary && boxes[0].at.distanceTo(ordinary.body.translation()) < 7, 'lost the hatchback')
    tap('KeyF')
    wait(49)
    need(sounds.includes('horn') && !post.firing && post.current === boxes[0], 'ordinary car collected mail')
    fresh()
    board(guide.garage)
    need(guide.target === guide.garage, 'replaced the driver’s pin')
    need(guide.routeTo(key)?.metres === 0 && guide.trail.metres > 20, 'preview sent the van out of the bay or lost the repair pin')
    tap('KeyF')
    wait(11)
    need(post.firing, 'missed start')
    input.press('KeyW')
    wait(26)
    input.release('KeyW')
    wait(15)
    need(!post.firing && post.current === boxes[0] && !post.letters.some(a => a.visible), 'drove off and kept the letters')
    need(boxes[0].at.distanceTo(body.translation()) < 7 && post.hint(w.pos, van, true)?.includes('Missed'),
      'no feedback for a near miss')
    // A blast during the collection destroys the van and cancels the pin.
    fresh()
    board()
    tap('KeyF')
    wait(14)
    need(post.firing, 'no active collection before fire')
    van.spec.onStrike(van, { at: new T.Vector3().copy(body.translation()), v: new T.Vector3(0, 0, 22), speed: 22, by: null })
    wait(2)
    need(van.spec.burning() && !guide.canTow, 'fire did not catch')
    wait(54)
    need(van.state !== 'home' && !guide.available(key) && !guide.target &&
      !post.firing && post.current === boxes[0], 'destroyed van collected')
    fresh()
    board()
    tap('KeyF')
    wait(102)
    const park = (x, z) => {
      body.setTranslation({ x, y: .83, z }, true)
      body.setRotation(new T.Quaternion(0, 1, 0, 0), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      wait(21)
    }
    const tally = () => document.querySelector('.tally').textContent
    park(wash.x, wash.z + wash.gate + 4)
    need(tally().includes('Rollers ahead'), 'mail hid wash directions · ' + tally())
    park(81, -119)
    const { wear } = van.spec.axles
    wear.strike(town.site.time, 8, 0, .97)
    wait(89)
    need(tally().includes('Find repairs'), 'mail hid repair directions · ' + tally())
    wear.strike(town.site.time, 23, .99, .72)
    wait(63)
    need(guide.recovery.offer === van && guide.canTow, 'no tow')
    tap('KeyT')
    need(guide.recovery.active, 'no recovery started')
    wait(272)
    need(!wear.damaged && Math.abs(body.translation().z - bay.z) < 1 &&
      guide.vehicle === van && post.current === boxes[1] && guide.door(key) === boxes[1].aim, 'tow lost the round')
    fresh()
    // Watch a complete trip at the counter. A van can be on its way
    // before the porter returns, at which point distant walkers pause.
    if (long) {
      const porter = rounds.people.find(p => p.round.name === 'Post runner')
      const { stops } = porter.round
      const a = porter.actor
      g.stroll(new T.Vector3(99, .85, -87.6), 0, false, () => {})
      let next = 0
      for (let frame = 0; frame < 750 && next <= stops.length; ++frame) {
        wait()
        const [x, z] = stops[next % stops.length]
        const load = next < 3 ? 'sack' : 'none'
        if (a.up && Math.hypot(a.at.x - x, a.at.z - z) < .26 && a.fig.prop === load) ++next
      }
      need(next === stops.length + 1, 'missed a parcel at stop ' + next + ' · ' + JSON.stringify(a.at))
    }
    const drive = board()
    need(guide.target === key && guide.driveUp, 'no collection route')
    guide.pin(null)
    wait(3)
    need(!guide.target, 'cannot clear the collection pin')
    guide.pin(key)
    const trip = []
    const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
    for (const [i, box] of boxes.entries()) {
      need(post.current === box && guide.target === key && guide.door(key) === box.aim, 'lost the postbox')
      const trail = guide.trail
      if (i) need(trail?.legs.length && trail.legs.every(p => p.by === 'drive') &&
        gap(trail.legs.at(-1), box.aim) < 4, 'no route to ' + box.name)
      let frames = 0
      if (long) {
        // Isolate the driving directions from refuelling stops between rounds.
        if (i % 5 === 0) van.spec.axles.tank.fill(Infinity)
        let closest = Infinity, stale = 0
        while (gap(w.pos, box.aim) > 3.5) {
          const { aim, metres } = guide.trail
          if (metres < closest) { closest = metres; stale = 0 }
          const angle = Math.atan2(aim.x - w.pos.x, aim.z - w.pos.z) - w.yaw
          const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
          input.stick.x = -Math.max(-1, Math.min(1, turn * 3.62))
          input.stick.y = w.vel.length() < (Math.abs(turn) > .41 || metres < 12 ? 6.2 : 10.6) ? 1 : 0
          wait()
          ++frames
          if (++stale > 180 || frames > 3900 || drive.car !== van)
            throw Error('stuck ' + JSON.stringify({ i, frames, here: here(), metres, aim, route: guide.trail?.legs.slice(0, 5) }))
        }
        input.stick.x = input.stick.y = 0
      } else if (i) {
        body.setTranslation(box.aim, true)
        body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (i - 2) * Math.PI / 2), true)
        body.setLinvel(new T.Vector3(), true)
        body.setAngvel(new T.Vector3(), true)
      }
      input.press('Space')
      wait(24)
      sounds.length = 0
      need(post.hint(w.pos, van, true)?.includes('horn'), 'no prompt')
      need(guide.trail?.metres === 0 && document.querySelector('.street .pin').hidden, 'directions disagree with the collection prompt')
      tap('KeyF')
      let active = 0, height = 0
      for (let f = 0; f < 54; f++) {
        wait()
        freshPose(box)
        const visible = post.letters.filter(l => l.visible)
        active = Math.max(active, visible.length)
        for (const l of visible) height = Math.max(height, l.position.y)
      }
      input.release('Space')
      need(active === 3 && height > 2.9 && sounds.includes('horn') && sounds.includes('stamp'), 'failed to launch')
      need(!post.firing && box.tick.visible && post.current === boxes[i + 1], 'did not collect')
      if (post.current) need(guide.trail.metres > 20 && !document.querySelector('.street .pin').hidden, 'lost the next box')
      const extras = g.state.fling.claim.lines.filter(l => l.text === 'Extra mail round' && l.amount === 2500)
      need(extras.length === Math.max(0, Math.floor((i + 1) / 5) - 1), 'wrong number of extra payments')
      need(guide.stamped(key) === (i >= 4), 'wrong first stamp')
      trip.push({ box: box.name, metres: trail?.metres ?? 0, frames, height: +height.toFixed(2) })
    }
    const delivered = () => g.state.fling.claim.lines.filter(l => l.text === 'First class service' && l.amount === 2500).length
    tap('KeyF')
    wait(48)
    need(delivered() === 1 && save.outings?.includes('post') && !guide.target && guide.stamped(key), 'incorrect payout')
    fresh()
    board()
    tap('KeyF')
    wait(17)
    need(post.letters.some(l => l.visible), 'nothing to interrupt')
    town.reset()
    need(!post.firing && post.current === boxes[0] && !post.letters.some(l => l.visible) &&
      boxes.every(b => b.number.visible && !b.tick.visible && !b.flap.rotation.x), 'dirty restart')
    return trip
  }, { long: process.argv.includes('--drive'), bay: REPAIRS, wash: WASH })
  assert.deepEqual(errors, [])
  console.table(result)
} finally { await browser.close() }
