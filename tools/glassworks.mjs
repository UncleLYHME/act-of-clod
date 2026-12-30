// Follow the same two people and the same physical sheet, including
// when a door, a player or an empty rack changes the way home.
import assert from 'node:assert/strict'
import { makeRng } from '../src/core/math.ts'
import { GLASSWORKS as shop, LOOP } from '../src/world/layout.ts'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank')
try {
  await page.evaluate(shop => {
    const { game: g, step, camera, THREE: T } = clod
    const { town } = g, { life, doors, glassworks: shopfloor } = town
    const b = life.glaziers, { bays } = shopfloor, stock = bays.flatMap(bay => bay.panes)
    const doorZ = shop.z + shop.halfDepth
    const tick = (frames = 6) => {
      for (let k = 0; k < frames; k += 6) {
        const h = Math.min(6, frames - k)
        step(h, 1 / 60, false)
        life.draw(h / 60, camera)
      }
    }
    const fresh = () => {
      bot.clean()
      g.play('roam')
      bot.last = g.state.fling
      tick(12)
    }
    const wait = (done, seconds, how, check) => {
      for (let i = 0; i < seconds * 10 && !done(); i++) { tick(); check?.() }
      if (!done()) throw Error(JSON.stringify([how, b.job.kind, b.sheet.id, b.at, b.crew.map(p => p.actor.at),
        b.collection.trips.map(t => [t.phase, t.path[0], t.blocked])]))
    }
    const stand = (x, z, yaw = Math.PI) => {
      const p = g.walker.find(new T.Vector3(x, .4, z), 1.4)
      if (!p || Math.hypot(p.x - x, p.z - z) > .25) throw Error('no footing at ' + [x, z])
      g.walker.start(p, yaw, false)
      g.rig.onFoot(g.walker.pos, yaw)
      tick(8)
    }
    // Put the initial load in the square. From the first break onwards
    // only the town moves either worker or a sheet.
    const square = (x = -28.6, z = -61.9) => {
      fresh()
      b.trail = []
      b.push(x - 2, z)
      b.push(x + 2, z)
      b.s = 3.85
      b.pose(...b.ends(b.s), 0)
      b.sheet.appear(b.at)
      tick(1)
    }
    const breakIt = () => {
      const old = b.sheet
      bot.hit(old)
      tick(2)
      if (old.state !== 'gone' || old.body.isEnabled() || b.job.kind !== 'row') throw Error('unbroken sheet')
      return old
    }
    Object.assign(window, { works: { g, b, town, doors, shopfloor, shop, bays, stock, doorZ, tick, wait, stand, fresh, square, breakIt } })
  }, shop)
  const trips = await page.evaluate(() => {
    const { g, b, doors, bays, stock, doorZ, tick, wait, square, breakIt } = works
    square()
    const seen = new Set(), logs = []
    for (let n = 0; n < stock.length; n++) {
      const old = breakIt()
      const last = b.crew.map(p => p.actor.at.clone())
      const both = new Set()
      let loading, crossed = false, height = 0
      const check = () => {
        for (const [i, p] of b.crew.entries()) {
          const now = p.actor.at
          if (now.distanceTo(last[i]) > .26) throw Error('a worker jumped ' + now.distanceTo(last[i]))
          if ((now.z < doorZ) !== (last[i].z < doorZ)) {
            const bay = bays.find(bay => Math.abs(bay.x - now.x) < .5)
            if (!bay || !(doors.swing(bay.door)?.progress > .9)) throw Error('through a wall or a closed door')
            if (now.z < doorZ) both.add(p)
          }
          last[i].copy(now)
        }
        if (old.state !== 'gone' || old.body.isEnabled()) throw Error('the old sheet came back')
        if (b.sheet === old) return
        const sheet = b.sheet, at = sheet.body.translation()
        if (!loading) {
          if (both.size !== 2 || !stock.includes(sheet) || seen.has(sheet) ||
              b.crew.some(p => Math.hypot(p.actor.at.x - sheet.home.p.x, Math.abs(p.actor.at.z - sheet.home.p.z) - 1.85) > .03) ||
              sheet.home.p.distanceTo(at) > .035) throw Error('picked up before both were in place')
          loading = sheet
          seen.add(sheet)
        }
        if (loading !== sheet || !sheet.body.isEnabled() || sheet.spec.solidGlass || !sheet.colliders[0].isSensor()) throw Error('different glass')
        if (Math.abs(at.z - doorZ) < .13) crossed = true
        height = Math.max(height, at.y - sheet.home.p.y)
        if (b.at.distanceTo(at) > .03 || b.at.distanceTo(previous) > .14) throw Error('sheet jumped')
        previous.copy(b.at)
      }
      let previous
      wait(() => b.job.kind === 'carry', 45, 'return from workshop', () => {
        if (!previous && b.sheet !== old) previous = b.sheet.home.p.clone()
        check()
      })
      if (!crossed || height < .18 || stock.filter(t => t.spec.solidGlass).length !== stock.length - n - 1) throw Error('wrong rack count or lift')
      logs.push(loading.id)
      if (n === stock.length - 1) {
        const out = b.at.clone()
        wait(() => b.at.distanceTo(out) > 5, 18, 'stuck on the pavement', check)
      }
    }
    // A driver hits the final sheet after it has left its rack. Put the
    // car across the sheet for the fleet query, keeping its own speed.
    const last = b.sheet
    const { thing } = g.town.life.traffic.drivers.find(({ car }) => car.driving &&
      Math.hypot(car.thing.before.x, car.thing.before.z) > 2 && !g.blame.mine(car.thing)).car
    const pos = thing.body.translation()
    thing.body.setTranslation({ x: b.at.x, y: pos.y, z: b.at.z }, true)
    try { b.step(1 / 60) } finally { thing.body.setTranslation(pos, true) }
    if (last.state !== 'gone' || g.state.fling.claim.touched.has(last.id)) throw Error('driver billed the last sheet to the player')
    wait(() => b.job.kind === 'rest', 10, 'out of stock')
    tick(600)
    if (b.sheet !== last || b.job.kind !== 'rest' || stock.some(t => t.state !== 'gone' || t.body.isEnabled())) throw Error('free refill')
    return logs
  })
  assert.equal(new Set(trips).size, 4)
  console.log('PASS both people collected all four sheets, a driver broke the last without credit, then they ran out', trips)

  const detour = await page.evaluate(() => {
    const { b, doors, bays, doorZ, tick, wait, stand, square, breakIt } = works
    square()
    breakIt()
    wait(() => b.job.kind === 'load', 24, 'first load')
    const { bay } = b.job, door = bays.find(other => other !== bay).door, sheet = b.sheet
    stand(bay.x, doorZ + .5)
    wait(() => b.at.z >= doorZ - .1, 24, 'detour around player', () => {
      if (doors.swing(bay.door)) throw Error('opened a door through the player')
    })
    const closing = doors.close(door)
    tick(24)
    const held = doors.swing(door)?.progress > .88
    wait(() => b.job.kind === 'carry', 9, 'clear the exit')
    return [b.sheet === sheet, Math.abs(b.at.x - door.home.p.x) < .14, closing && held]
  })
  assert.deepEqual(detour, [true, true, true])
  console.log('PASS player blocks the first door, crew backs up and a closing door rebounds off the carried glass')

  const passing = await page.evaluate(() => {
    const { b, town, doorZ, wait, square, breakIt } = works
    square()
    breakIt()
    wait(() => b.job.kind === 'load', 24, 'load before crossing')
    const { streets } = town.life, { x } = b.job.bay, z = doorZ + 2.75
    const c = streets.people.find(p => p.actor.up)
    c.actor.at.set(x, 1, z)
    c.actor.place()
    c.feet.reset()
    c.mind = { kind: 'idle', act: 'stand', prop: null, left: 20 }
    const distance = () => Math.hypot(b.front[0] - c.actor.at.x, b.front[1] - c.actor.at.z)
    let nearest = Infinity
    const check = () => { nearest = Math.min(nearest, distance()) }
    // Hold the pedestrian still long enough to see the glaziers wait.
    streets.step = () => {}
    try {
      wait(() => distance() < 1.1 && b.job.blocked > .5, 14, 'wait for the bystander', check)
    } finally { delete streets.step }
    wait(() => b.job.kind === 'carry', 8, 'bystander steps aside', check)
    return [nearest > .65, c.actor.up && Math.abs(c.actor.at.x - x) > .7]
  })
  assert.deepEqual(passing, [true, true])
  console.log('PASS the load stops for a bystander and they step aside to let it pass')

  const recovery = await page.evaluate(() => {
    const { b, square, stand } = works
    square()
    const { x, z } = b.crew[0].actor.at
    stand(x + .95, z, -Math.PI / 2)
    return b.sheet.id
  })
  await page.keyboard.press('q')
  const again = await page.evaluate(() => {
    const { g, b, tick, wait, stand, doorZ } = works
    const { actor } = b.crew[0]
    tick(24)
    if (actor.up || b.sheet.state !== 'gone' || !g.state.fling.marks.has('pane')) throw Error('lost grip did not drop the pane')
    stand(-25, -57)
    let last = actor.thing.body.translation()
    wait(() => actor.up, 18, 'get up', () => { if (!actor.up) last = actor.thing.body.translation() })
    if (Math.hypot(last.x - actor.at.x, last.z - actor.at.z) > .3) throw Error('jumped back to the job')
    // Close the door behind the first visitor. The second must operate it.
    let closed, shut = false, reopened = false
    wait(() => b.job.kind === 'load', 32, 'return together', () => {
      const job = b.collection.order
      if (!closed && job && job.back.actor.at.z < doorZ - 1.35 && job.front.actor.at.z > doorZ + .46 &&
          works.doors.close(job.entry.door)) closed = job.entry.door
      if (!closed) return
      const angle = works.doors.swing(closed)?.progress ?? 0
      shut ||= angle < .1
      reopened ||= shut && angle > .96
    })
    if (!reopened) throw Error('second visitor never reopened the door')
    if (g.blame.mine(actor.thing)) throw Error('still blamed for the old fall')
    b.site.events.unprompted(() => actor.thing.loosen())
    tick(2)
    if (b.sheet.state !== 'gone' || g.state.fling.claim.touched.has(b.sheet.id)) throw Error('billed for an unrelated fall')
    return b.sheet.id
  })
  assert.notEqual(again, recovery)
  console.log('PASS Q knocks one carrier down, they recover, reopen the door and a later accident gets no credit')

  const interrupted = await page.evaluate(() => {
    const { b, square, tick, wait, breakIt } = works
    square()
    breakIt()
    wait(() => b.collection.trips[0]?.phase === 'rack', 22, 'arrive at rack')
    const expected = b.collection.order.pane
    bot.hit(expected)
    tick(2)
    wait(() => b.job.kind === 'load', 10, 'choose another sheet')
    const second = b.sheet
    tick(140)
    breakIt()
    wait(() => b.job.kind === 'carry', 28, 'fetch again from inside')
    return [new Set([expected, second, b.sheet]).size, expected.state, second.state, b.sheet.state]
  })
  assert.deepEqual(interrupted, [3, 'gone', 'gone', 'home'])
  console.log('PASS stock broken during collection and a second break inside the workshop')

  await page.evaluate(() => {
    const { fresh, stand, bays, doorZ } = works
    fresh()
    stand(bays[0].x, doorZ + 2.2, 0)
  })
  await page.keyboard.down('w')
  const walkedIn = await page.evaluate(() => {
    const { g, town, tick, shop } = works
    tick(132)
    return town.sheltered(g.walker.pos) && Math.abs(g.walker.pos.z - shop.z) < .6
  })
  await page.keyboard.up('w')
  assert.ok(walkedIn)
  await page.evaluate(() => works.stand(-28.706, -69.91, -.234))
  await page.keyboard.press('q')
  const rack = await page.evaluate(() => {
    const { tick, bays } = works, { frame, rack, panes } = bays[0]
    tick(27)
    const moved = Math.abs(frame.rotation.z) > .001
    tick(70)
    return [moved, Math.abs(frame.rotation.z), rack.state, panes.every(t => t.state === 'home')]
  })
  assert.deepEqual(rack, [true, 0, 'home', true])
  await page.evaluate(() => works.stand(works.bays[0].x + .28, works.shop.z, -Math.PI / 2))
  await page.keyboard.press('q')
  await page.evaluate(() => works.tick(32))
  await page.keyboard.down('w')
  const panel = await page.evaluate(() => {
    const { g, bays, tick } = works, [near, far] = bays[0].panes
    tick(47)
    return [near.state, far.state, g.walker.pos.x - far.home.p.x > .27,
      g.state.fling.marks.has('pane'), g.state.fling.claim.lines.some(l => l.text.includes(near.name))]
  })
  await page.keyboard.up('w')
  assert.deepEqual(panel, ['gone', 'home', true, false, true])
  console.log('PASS walked in, rattled the rack, broke one pane and stopped against the next without the street bonus')

  const wreck = await page.evaluate(() => {
    const { g, b, bays, fresh, shopfloor, stock, tick, wait, breakIt, town, shop } = works
    fresh()
    const [left, right] = bays
    const chest = g.ragdoll.limbs.chest
    bot.hit(left.rack, 14, chest)
    if (left.rack.state !== 'loose' || left.next || left.panes.some(p => p.state !== 'gone') || !right.next) throw Error('loose rack kept glass afloat')
    const origin = b.sheet
    breakIt()
    bot.hit(shopfloor.shell, 30, chest)
    tick(4)
    if (shopfloor.standing || town.sheltered(new clod.THREE.Vector3(shop.x, 1, shop.z)) ||
        stock.some(p => p.state !== 'gone') || bays.some(bay => bay.door.state === 'home' || bay.rack.state === 'home')) throw Error('floating shop fixtures')
    wait(() => b.job.kind === 'rest', 12, 'shop gone')
    fresh()
    return [origin === b.sheet, b.sheet.state, shopfloor.standing, ...stock.map(t =>
      t.state === 'home' && t.body.isEnabled() && t.spec.solidGlass && !t.colliders[0].isSensor() &&
      t.home.p.distanceTo(t.body.translation()) < .01 && !t.spec.mark)]
  })
  assert.deepEqual(wreck, [true, 'home', true, true, true, true, true])
  console.log('PASS a hard blow spills the rack, a wrecked shop stays closed and a fresh town restores stock')

  const otherDoor = await page.evaluate(() => {
    const { b, bays, square, tick, wait, breakIt, doorZ, stand } = works
    square()
    const [empty, stocked] = bays, expected = stocked.next
    for (const pane of empty.panes) bot.hit(pane)
    breakIt()
    stand(stocked.x, doorZ + .5)
    wait(() => b.job.kind === 'carry', 43, 'one clear door, stock on the other side')
    const through = Math.abs(b.at.x - empty.x) < .1
    // Backing out of a tight spot must not spin the panel between them.
    const old = new clod.THREE.Quaternion().copy(b.sheet.body.rotation())
    const at = b.crew.map(p => p.actor.at.clone())
    b.about()
    tick(3)
    const now = new clod.THREE.Quaternion().copy(b.sheet.body.rotation())
    return [through, b.sheet === expected, Math.abs(old.dot(now)) > .999,
      b.crew.every((p, i) => p.actor.at.distanceTo(at[i]) < .02)]
  })
  assert.deepEqual(otherDoor, [true, true, true, true])
  console.log('PASS collect through the empty aisle, then change leaders without spinning the load')

  const turns = await page.evaluate(() => {
    const { b, g, stock, tick } = works
    bot.clean()
    bot.fling({ mode: 'annual', pull: .2 })
    bot.hit(stock[0])
    tick(145)
    if (bot.finish().state !== 'claim') throw Error('missing claim')
    g.retry()
    tick(15)
    const missing = stock.filter(t => t.state === 'gone')
    return [g.state.kind, missing.length, missing[0] === stock[0], b.original.body.isEnabled()]
  })
  assert.deepEqual(turns, ['aim', 1, true, true])
  console.log('PASS the same gap stays on the rack between turns in Five flings')

  const indoors = await page.evaluate(() => {
    const { b, doors, town, wait, stand, square, breakIt } = works
    const leave = (x, z, block = false) => {
      square()
      breakIt()
      // Land in a closed ground-floor room and get up on the spot.
      const { actor } = b.crew[0], { body } = actor.thing
      actor.thing.loosen()
      body.setTranslation({ x, y: 1, z }, true)
      body.sleep()
      if (block) stand(33, -2.35)
      wait(() => actor.up, 18, 'get up indoors')
      const building = town.buildings.find(d => !d.spec.base && d.near(actor.at.x, actor.at.z, 0))
      if (!building || Math.hypot(actor.at.x - x, actor.at.z - z) > .45) throw Error('lost the landing')
      if (z === -.78 && building.local(actor.at).z <= -.7) throw Error('missed the strip just inside the shopfront')
      const leaves = building.shell.doors.filter(d => d.thing.home.p.y < 3), used = new Set()
      const before = actor.at.clone()
      const inside = () => building.near(actor.at.x, actor.at.z, 0)
      const bank = building.spec.name === 'The Old Bank'
      let outside, stepped = false
      wait(() => outside && !inside() && actor.at.distanceTo(outside.home.p) > 2, 23, 'stuck in ' + building.spec.name, () => {
        if (before.distanceTo(actor.at) > .25) throw Error('jumped to the exit')
        // 15 cm of slab, 85 cm to the actor's centre and 1 cm clearance.
        if (inside() && Math.abs(actor.at.y - 1.01) > .035) throw Error('off the floor at ' + actor.at.y)
        if (bank && outside) {
          const out = -building.local(actor.at).z - building.spec.d
          if (out > .2 && out < .55) {
            stepped = true
            if (Math.abs(actor.at.y - .94) > .03) throw Error('missed the 8 cm step into the yard')
          }
        }
        for (const { thing, outside: street } of leaves) {
          const swing = doors.swing(thing), { p, q } = thing.home
          if (block && street && p.z < 0 && swing) throw Error('door hit a waiting player')
          const inFrame = point => point.clone().sub(p).applyQuaternion(q.clone().invert())
          const here = inFrame(actor.at)
          if (Math.abs(here.x) > thing.spec.shapes[0].half[0] || (here.z < 0) === (inFrame(before).z < 0)) continue
          if (!swing || swing.progress < .96) throw Error('crossed the shut ' + thing.name)
          used.add(thing)
          if (street) outside = thing
        }
        before.copy(actor.at)
      })
      if (bank && !stepped) throw Error('never crossed the back step')
      return [outside.name, used.size]
    }
    // The sofa at Flatpack Court blocks the direct path to the handle.
    return [leave(31, -.78), leave(31, 2.55), leave(31, 2.55, true), leave(39, -72), leave(-27.875, -16.95)]
  })
  const front = ['Knock Off Shop, front door', 1]
  assert.deepEqual(indoors, [front, front, ['Back door', 2], ['Back door', 3], ['Back door', 3]])
  console.log('PASS kept their feet on the floor, escaped the shopfront strip, tried the rear, crossed a bank and skirted a sofa')

  // A wreck interrupted the errand on the zebra crossing. Hold the rest
  // of the town still to separate the worker's decision from the next car.
  const crossing = await page.evaluate(() => {
    const { b, town, square, breakIt } = works
    const { streets } = town.life
    const step = () => { b.site.time += .05; b.step(.05) }
    square()
    breakIt()
    for (let i = 0; i < 160 && b.job.kind !== 'fetch'; i++) step()
    if (b.job.kind !== 'fetch') throw Error('road errand')
    const [first, second] = b.crew.map(p => p.actor)
    first.at.set(3.18, .88, -1.62)
    second.at.set(-.96, .88, -2)
    first.place()
    second.place()
    second.thing.loosen()
    const last = first.at.clone()
    let stride = 0
    for (let i = 0; i < 65; i++) {
      step()
      stride = Math.max(stride, first.at.distanceTo(last))
      last.copy(first.at)
    }
    const clear = first.at.x > 5.3 && !second.up && stride < .17
    second.down = 16
    step()
    // Both entrances are unavailable. The second worker still needs
    // to leave the road before waiting for the shop to reopen.
    for (const bay of town.glassworks.bays) b.collection.avoid.set(bay.door, b.site.time + 12)
    for (let i = 0; i < 80; i++) step()
    const both = first.at.x > 5.3 && second.at.x < -5.3
    const coming = streets.coming
    let looked = false, waited = true, crossed = false
    try {
      streets.coming = () => { looked = true; return true }
      for (let i = 0; i < 245; i++) {
        step()
        if (first.at.x < 4.95 || second.at.x > -4.95 || Math.min(first.at.z, second.at.z) < -3.95) waited = false
      }
      streets.coming = () => false
      for (let i = 0; i < 360 && !crossed; i++) { step(); crossed = Math.max(first.at.z, second.at.z) < -12.1 }
    } finally { streets.coming = coming }
    return { clear, both, looked, waited, crossed }
  })
  assert.deepEqual(crossing, { clear: true, both: true, looked: true, waited: true, crossed: true })
  console.log('PASS step out of traffic after a knock, wait on the kerb, cross when clear')

  const secondHit = await page.evaluate(loop => {
    const { b, square, breakIt } = works
    square()
    breakIt()
    const [a, c] = b.crew.map(p => p.actor)
    a.at.set(3.18, .88, -1.62)
    c.at.set(loop.x, .88, 27)
    a.place()
    c.place()
    const step = () => { b.site.time += .05; b.step(.05) }
    for (let i = 0; i < 6; i++) step()
    // One worker was heading east but landed on the west pavement.
    a.thing.loosen()
    step()
    a.thing.body.setTranslation({ x: -5.55, y: 1, z: -2 }, true)
    a.down = 16
    for (let i = 0; i < 47; i++) step()
    const safe = a.up && a.at.x < -5.3 && c.at.x > loop.x + loop.half + .28
    const { streets } = b, coming = streets.coming
    let looked = false, waited = true
    try {
      streets.coming = x => { if (Math.abs(x - loop.x) < loop.half) looked = true; return true }
      for (let i = 0; i < 170; i++) { step(); if (c.at.x < loop.x + loop.half) waited = false }
      streets.coming = () => false
      for (let i = 0; i < 260 && c.at.x >= loop.x - loop.half; i++) step()
    } finally { streets.coming = coming }
    return [safe, looked, waited, c.at.x < loop.x - loop.half]
  }, LOOP)
  assert.deepEqual(secondHit, [true, true, true, true])
  console.log('PASS stay on the new pavement after a second hit and look before crossing the ring road')

  // Throw one carrier clear of the pavement network. Leave the town
  // still while they negotiate the service lane behind the buildings.
  const stranded = await page.evaluate(() => {
    const { b, town, fresh, breakIt } = works
    fresh()
    breakIt()
    const { actor } = b.crew[0], { map } = town.life.streets
    const distance = () => {
      const { x, z } = actor.at, c = map.corner(map.nearest(x, z))
      return Math.hypot(c.x - x, c.z - z)
    }
    actor.at.set(33, 1, 28)
    actor.place()
    if (distance() <= 16) throw Error('not far enough from a corner')
    let longest = 0
    const last = actor.at.clone()
    for (let k = 0; k < 900 && distance() > 1.3; k++) {
      b.site.time += .05
      b.step(.05)
      longest = Math.max(longest, last.distanceTo(actor.at))
      last.copy(actor.at)
    }
    return [distance() <= 1.3, longest < .17, b.job.kind]
  })
  assert.deepEqual(stranded, [true, true, 'fetch'])
  console.log('PASS a carrier stranded beyond the gardens walked back onto the pavement')

  // The default street is live in the tests above. Here hold everything
  // else still to repeat tight starting angles beside the kerb and walls.
  const escaped = await page.evaluate(`(() => {
    const { fresh, b } = works
    fresh()
    const { site } = b, before = site.rng, distance = []
    try {
      for (const i of [12, 23, 37, 47, 55]) {
        site.rng = (${makeRng})(i * 39281)
        b.cast(site.rng, true)
        const start = b.at.clone()
        for (let j = 0; j < 500 && b.at.distanceTo(start) < 5; j++) b.step(.05)
        distance.push(b.at.distanceTo(start))
      }
      return distance
    } finally { site.rng = before }
  })()`)
  assert.ok(escaped.every(d => d >= 5), 'boxed in or turning on the spot ' + escaped)
  console.log('PASS each tight start travelled at least five metres')

  assert.deepEqual(errors, [])
} finally { await browser.close() }
