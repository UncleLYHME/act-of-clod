// Follow the parts of furnished rooms that move independently of the player.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 640, height: 360 })
try {
  const report = await page.evaluate(() => {
    const { game, camera, THREE, step } = clod
    bot.clean()
    game.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    game.play('roam')
    step(4, 1 / 60, false)
    const { life, site, blinds } = game.town, { residents, appliances, lights } = life
    const expect = (ok, name) => { if (!ok) throw new Error(name) }
    const look = (at, eye) => {
      camera.clearViewOffset()
      camera.position.copy(eye)
      camera.lookAt(at)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      blinds.update(eye, true)
    }
    const wait = (frames) => {
      for (let i = 0; i < frames; i++) residents.update(1 / 60, camera)
    }
    const front = thing => new THREE.Vector3(0, 0.5, 2.5).applyQuaternion(thing.home.q).add(thing.home.p)
    const spot = new THREE.Vector3(), matrix = new THREE.Matrix4()
    const at = (mesh, p) => {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        if (spot.setFromMatrixPosition(matrix).distanceTo(p) < 0.001) return true
      }
      return false
    }
    const draw = (dt = 0.1, weather = 'clear') => appliances.draw(dt, camera.position, lights, 'day', weather)
    const { screens, rotors, picture } = appliances
    const { tv, suite, piece } = appliances.sets[0]
    look(tv.home.p, front(tv))
    lights.set(suite, 'telly')
    draw()
    expect(at(screens, tv.home.p), 'a powered set was blank')
    const v = picture.version
    draw()
    expect(picture.version > v, 'forecast did not advance')
    lights.calm = true
    const calm = picture.version
    draw()
    expect(calm === picture.version, 'forecast moved in Calm')
    draw(0, 'rain')
    expect(calm !== picture.version, 'weather did not change in Calm')
    lights.calm = false
    tv.knocked = true
    draw()
    expect(!at(screens, tv.home.p), 'detached set left its programme hanging')
    tv.knocked = false
    site.goods.hide(piece, true)
    draw()
    expect(!at(screens, tv.home.p), 'screen left behind by hidden cabinet')
    site.goods.hide(piece, false)
    lights.outage(1)
    draw()
    expect(!screens.count, 'TV on during a power cut')
    lights.outage(0)
    draw()
    expect(at(screens, tv.home.p), 'power restored with no picture')
    const fan = appliances.fans[0]
    look(fan.pivot, fan.pivot.clone().add(new THREE.Vector3(0, -1, 1)))
    const first = fan.angle
    draw()
    expect(fan.angle !== first && at(rotors, fan.pivot), 'stationary fan')
    const next = fan.angle
    lights.calm = true
    draw()
    expect(next === fan.angle, 'fan moved in Calm')
    lights.calm = false
    lights.trip(fan.suite, 1)
    draw()
    expect(next === fan.angle, 'fan moved with its breaker tripped')
    lights.trip(fan.suite, 0)
    fan.suite.lost = true
    draw()
    expect(!at(rotors, fan.pivot), 'fan left floating after a collapse')
    fan.suite.lost = false

    const { fish } = life
    const { bodies, tails, air, water, tanks } = fish
    const tank = tanks.find(t => !t.lobster), box = tank.suite.goods.find(g => g.piece === tank.piece).thing
    look(box.home.p, front(box))
    lights.set(tank.suite, 'on')
    const pose = mesh => Array.from(mesh.instanceMatrix.array.subarray(0, mesh.count * 16)).join()
    const swim = () => {
      fish.draw(1 / 30, camera.position, lights)
      const visible = tanks.filter(t => site.goods.attachment(t.piece, camera.position, 19, matrix))
      expect(water.count === visible.length, 'missing water')
      expect(bodies.count === 3 * visible.filter(t => !t.lobster).length && tails.count === bodies.count, 'fish separated from tank')
      expect(at(water, box.body.translation()), 'glass left its frame')
      return [pose(bodies), pose(tails), pose(air)]
    }
    const active = swim()
    expect(active.every((x, i) => x && x !== swim()[i]), 'still aquarium')
    lights.calm = true
    const frozen = swim()
    expect(frozen.every((x, i) => x === swim()[i]), 'aquarium moved in Calm')
    lights.calm = false
    lights.outage(1)
    expect(swim()[0] !== frozen[0] && !air.count, 'power failure should stop only the air pump')
    lights.outage(0)
    const local = new THREE.Matrix4(), body = new THREE.Matrix4(), v3 = new THREE.Vector3()
    const checkTank = () => {
      swim()
      local.copy(matrix).invert()
      let inside = 0
      for (let i = 0; i < bodies.count; i++) {
        bodies.getMatrixAt(i, body)
        const { x, y, z } = v3.setFromMatrixPosition(body).applyMatrix4(local)
        if (Math.abs(x) < 0.47 && y > 0.15 && y < 0.47 && Math.abs(z) < 0.15) inside++
      }
      expect(inside === 3, 'fish escaped')
    }
    for (let i = 0; i < 320; i++) checkTank()
    box.loosen()
    box.body.setTranslation(box.home.p.clone().addScalar(0.75), true)
    box.body.setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1.2, -0.45, 0.21).normalize(), 1.38), true)
    box.sync()
    checkTank()
    const beforeRemoval = bodies.count
    box.remove()
    fish.draw(0, camera.position, lights)
    expect(beforeRemoval - bodies.count === 3, 'removed aquarium left fish in midair')

    const still = p => !p.walking && !p.plan && p.actor.up && p.stops[p.i]?.on
    const seated = residents.people.filter(p => still(p)?.seat)
    const reader = seated.find(p => p.actor.act === 'read')
    expect(reader && seated.some(p => p.actor.act !== 'read'), 'no seated reader and spectator')
    const { actor: a, suite: room } = reader, chair = still(reader).support
    reader.wait = 100
    look(a.at, front(chair))
    const yaw = a.yaw
    wait(50)
    expect(a.fig.prop === 'paper' && a.fig.seated && a.fig.limbs.kneeR > 1.2, 'standing reader')
    const who = site.events.claimant
    try {
      site.events.claimant = () => room.at
      reader.scared = 'hail'
      reader.scare = 3
      wait(30)
      expect(a.fig.seated && a.fig.limbs.kneeR > 1.2 && Math.abs(a.yaw - yaw) < 0.001, 'turned through chair')
      expect(a.fig.prop !== 'paper', 'floating newspaper')
      expect(Math.abs(a.eyes.turn) <= 1.1, 'turned head backwards')
      chair.body.setTranslation(chair.home.p.clone().addScalar(0.25), true)
      chair.stirred = true
      wait(48)
      expect(reader.scare > 0 && !a.fig.seated && !still(reader), 'sat on missing chair')
      expect(Math.abs(a.at.y - room.spot(0, 0).y) < 0.001, 'floated through reaction')
    } finally { site.events.claimant = who }

    const asleep = residents.people.find(p => still(p)?.lie)
    expect(asleep, 'no sleeper')
    asleep.wait = 100
    const sleeper = asleep.actor, bed = still(asleep).support
    look(sleeper.at, front(bed))
    wait(30)
    const before = sleeper.fig.q.clone()
    expect(sleeper.fig.blink === 1, 'asleep with eyes open')
    asleep.scare = 3
    wait(30)
    expect(sleeper.act === 'wake' && sleeper.fig.blink < 1, 'did not wake up')
    expect(before.angleTo(sleeper.fig.q) < 0.01, 'stood up through the bed')
    bed.remove()
    wait(1)
    const turn = before.angleTo(sleeper.fig.q)
    expect(turn > 0 && turn < 0.1, 'snapped up after losing bed')
    wait(45)
    expect(Math.abs(sleeper.at.y - asleep.suite.spot(0, 0).y) < 0.001, 'floated after losing bed')
    return { seats: seated.length, sets: appliances.sets.length, fans: appliances.fans.length, tanks: tanks.length }
  })
  // The tall resident by the door used to duck into the visitor's
  // first-person camera. Keep checking while the visitor presses forward.
  const visit = await page.evaluate(() => {
    const { game: g, camera, input, step, THREE: T } = clod
    bot.clean()
    g.play('single')
    step(5, 1 / 60, false)
    const room = g.town.buildings[6].shell.rooms.get(3)
    const resident = g.town.life.residents.people.find(p => p.suite === room)
    const { actor } = resident, { fig } = actor, { limbs, look } = fig
    const door = room.spot(room.doorX, room.front ? room.deep - 1 : 1)
    g.stroll(door, Math.atan2(actor.at.x - door.x, door.z - actor.at.z), false, () => {})
    resident.scared = 'cower'
    resident.scare = resident.wait = 8
    step(48, 1 / 60, false)
    const head = new T.Vector3(), scale = new T.Vector3(look.wide, look.tall, look.wide)
    const euler = camera.rotation.clone().set(0, 0, 0, 'YXZ')
    let clearance = Infinity
    input.press('KeyW')
    for (let i = 0; i < 64; i++) {
      step(1, 1 / 60, false)
      head.set(0, 0.18, 0).applyEuler(euler.set(limbs.nod, limbs.turn, 0))
      head.y += 0.38
      head.multiply(scale).applyEuler(euler.set(limbs.lean, limbs.spin, limbs.roll))
      head.y += limbs.up + 0.85 * (look.tall - 1)
      head.applyQuaternion(fig.q).add(fig.p)
      clearance = Math.min(clearance, camera.position.distanceTo(head) - 0.244 * Math.max(look.tall, look.wide) - camera.near)
    }
    input.release('KeyW')
    return { clearance, distance: g.walker.pos.distanceTo(actor.at), act: actor.act, seated: fig.seated, smile: fig.face.smile }
  })
  assert.ok(visit.distance < 0.8 && !visit.seated && visit.clearance > 0.04, JSON.stringify(visit))
  assert.ok(visit.act === 'cower' && visit.smile < -0.6, JSON.stringify(visit))
  // Recreate the shopper who filled the screen as the handle came
  // into view. Walk past, check the return, then try with the gap full.
  const shop = await page.evaluate(() => {
    const { game: g, step, input } = clod
    bot.clean()
    g.play('roam')
    step(5, 1 / 60, false)
    const { residents } = g.town.life
    const room = [...g.town.buildings[4].shell.rooms.values()].find(s => s.front && s.through)
    const host = (x, offset) => {
      const p = residents.people.filter(p => p.actor.up && !p.actor.fig.seated && !p.stops[p.i].on)[offset]
      const job = { x, z: 3.37, yaw: room.yaw, act: 'scratch', prop: 'none', secs: [100, 100], on: null, window: false }
      // People out of view can have up to half a second to catch up on.
      Object.assign(p, { suite: room, walking: false, i: 0, wait: 100, scare: 0, stops: [job],
        plan: null, before: null, last: residents.t - .31, near: -1 })
      p.actor.at.copy(room.spot(x, job.z))
      p.actor.place()
      return p.actor
    }
    for (const p of residents.people) if (p.suite === room) p.actor.leave()
    const shopper = host(-1.03, 0), from = shopper.at.clone()
    const enter = () => g.stroll(room.spot(-.37, 1.05), -room.yaw, false, () => {})
    enter()
    const prev = from.clone()
    let clearance = Infinity, speed = 0, walked = false
    input.press('KeyW')
    for (let i = 0; i < 65; i++) {
      step(1, 1 / 60, false)
      speed = Math.max(speed, prev.distanceTo(shopper.at) * 60)
      walked ||= shopper.act === 'walk'
      prev.copy(shopper.at)
      clearance = Math.min(clearance, shopper.at.distanceTo(g.walker.pos))
    }
    input.release('KeyW')
    const back = shopper.at.distanceTo(from)
    g.stroll(room.spot(0, -3.5), -room.yaw, false, () => {})
    step(266, 1 / 60, false)
    const restored = shopper.act === 'scratch' && shopper.at.distanceTo(from) < .01
    const neighbour = host(-1.81, 1)
    step(3, 1 / 60, false)
    enter()
    step(46, 1 / 60, true)
    return { walked, speed, clearance, back, restored, gap: neighbour.at.distanceTo(shopper.at) }
  })
  assert.ok(shop.walked && shop.speed <= 1.86 && shop.clearance > 1.43 && shop.back > .77, JSON.stringify(shop))
  assert.ok(shop.restored && shop.gap > .54, JSON.stringify(shop))
  assert.deepEqual(errors, [])
  console.log('PASS household', report, visit, shop)
} finally { await browser.close() }
