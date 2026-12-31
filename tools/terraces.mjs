// Cross the verge, rap on a closed shop and drive through the set.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const result = await page.evaluate(() => {
    const { game: g, step, input, THREE: T } = clod
    const { town, physics, walker } = g, { site, life } = town, kit = site.goods
    let hz = 60
    const panels = physics.things.filter(t => t.name === 'Skyline, plywood')
    const pool = physics.things.filter(t => t.name === 'Painted plywood')
    const pieces = () => pool.filter(t => t.state !== 'gone')
    const need = (ok, why) => { if (!ok) throw Error(why) }
    const wait = (n = 1) => step(n, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key); wait() }
    const fresh = () => {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      life.wild = false
      life.traffic.most = 0
      for (const d of life.traffic.drivers) d.car.leave()
      wait(8)
      need(!pieces().length && panels.every(t => t.state === 'home'), 'did not rebuild the street')
    }
    const at = (p, yaw) => {
      g.stroll(p, yaw, false, () => {})
      wait(18)
    }
    const point = (panel, x, y, z) => new T.Vector3(x, y, z).applyQuaternion(panel.home.q).add(panel.home.p.clone().setY(0))
    const facing = panel => 2 * Math.atan2(panel.home.q.y, panel.home.q.w)
    fresh()

    // The river replaced the eastern arc of the old set. Match each
    // standing flat to its own sheets, independent of physics body order.
    const flat = block => {
      const shape = kit.shared.get('flat' + block)
      const item = kit.items.find(it => it.geo === shape)
      need(item, 'missing terrace ' + block)
      const at = new T.Vector3().setFromMatrixPosition(item.at)
      const panel = panels.find(t => point(t, 0, 0, 0).distanceTo(at) < .001)
      need(panel, 'no backing for terrace ' + block)
      return panel
    }

    // Compare timber and ironwork with the actual painted triangles.
    // A ray through a support used to travel all the way to the wall.
    const contact = (panel, from, toward, limit) => {
      const origin = point(panel, ...from), dir = new T.Vector3(...toward).applyQuaternion(panel.home.q)
      const seen = new T.Raycaster(origin, dir, 0, limit).intersectObject(kit.mesh, false)[0]
      const hit = physics.world.castRay({ origin, dir, pointAt: () => origin }, limit, true)
      need(seen && hit?.collider.parent().handle === panel.body.handle && Math.abs(hit.timeOfImpact - seen.distance) < .04,
        'missing support at ' + from + ', saw ' + seen?.distance + ' hit ' + hit?.timeOfImpact)
      return seen.distance
    }
    const rear = flat(0)
    const checkRear = () => contact(rear, [-2.83, 1.22, -5], [0, 0, 1], 4.6)
    const brace = checkRear()
    // The balcony has a solid floor and a separate rail, with room in between.
    const balcony = flat(71)
    const floor = contact(balcony, [2.18, 3.16, .67], [0, 1, 0], 1)
    // Cast from inside so the window box on the outside cannot mask the rail.
    contact(balcony, [2.18, 3.16 + floor + .97, .52], [0, 0, 1], .58)
    const along = z => {
      at(point(rear, -4.15, .91, z), Math.PI / 2 - facing(rear))
      input.press('KeyW')
      wait(54)
      input.release('KeyW')
      return walker.pos.clone().sub(rear.home.p).applyQuaternion(rear.home.q.clone().invert()).x
    }
    need(along(brace - 5) < -3, 'walked through the timber')
    need(along(-3.07) > -1.4, 'no passage behind the shops')
    fresh()

    // Both alcoves are several strides from the first mapped corner.
    // At 48 the nearest square is through the wall. At 62 it is clear
    // but walking straight towards the next turn would hit a prop.
    const clock = g.guide.places.find(p => p.symbol === 'clock')
    for (const block of [48, 62]) {
      const start = point(flat(block), 0, .94, -2.79), compass = g.guide.directions.preview()
      for (let i = 0; i < 30; i++) {
        const { aim } = compass.follow(start, g.guide.door(clock), 'walk', true)
        if (!i) need(Math.hypot(aim.x - start.x, aim.z - start.z) > 3, 'no longer in an alcove at ' + block)
        const delta = new T.Vector3(aim.x - start.x, 0, aim.z - start.z).clampLength(0, .21)
        const hit = physics.world.castShape(start, new T.Quaternion(), delta, walker.shape, 0, 1, true,
          undefined, undefined, undefined, undefined, c => panels.some(t => t.body.handle === c.parent().handle))
        need(!hit && delta.length() > .15, 'compass hit terrace ' + block + ' on step ' + i)
        start.add(delta)
      }
    }

    let paths = 0
    const walk = (x, z, yaw) => {
      at(new T.Vector3(x, .91, z), yaw)
      input.press('KeyW')
      input.press('ShiftLeft')
      const reach = () => Math.hypot(walker.pos.x / 74, (walker.pos.z + 20) / 122) / Math.sqrt(3)
      for (let i = 0; i < 540 && reach() < .931; i += 5) wait(5)
      input.release('KeyW')
      input.release('ShiftLeft')
      const side = (walker.pos.x - x) * Math.cos(yaw) + (walker.pos.z - z) * Math.sin(yaw)
      need(walker.on && reach() >= .931 && Math.abs(side) < .6, 'blocked ' + [x, z] + ' at ' + walker.pos.toArray())
      paths++
    }
    for (const side of [-1, 1]) {
      for (const z of [-114.4, -96.2, -81.2, 1.1, 12.4, 31, 53.7, 66.7, 86.4]) {
        if (side > 0 || z >= 0 || z < -107) walk(95.89 * side, z, side * Math.PI / 2)
      }
      walk(53 * side, -155.8, 0)
      walk(side < 0 ? -61.42 : 57, 115.7, Math.PI)
    }

    // Two panels on the west side. Follow the actual instance matrices,
    // including while a reset interrupts a knock.
    const block = 50, panel = flat(block), origin = panel.home.p.clone().setY(0)
    const ids = new Set(Array.from(kit.shared, ([key, id]) => key.startsWith('sheet' + block + '/') ? id : null))
    const sheets = kit.items.flatMap((item, i) => ids.has(item.geo) ? [i] : [])
    const matrix = new T.Matrix4(), pos = new T.Vector3()
    const offsets = () => sheets.map(i => {
      need(kit.attachment(i, origin, 60, matrix), 'lost a mounted sheet')
      return pos.setFromMatrixPosition(matrix).distanceTo(origin)
    })
    const sounds = [], play = site.sound.play.bind(site.sound)
    site.sound.play = (key, opts) => { sounds.push(key); play(key, opts) }
    need(sheets.length > 6, 'wrong test terrace')
    // The porch steps are to the left on the house beside this bay.
    // Check the sheet that has the actual steps, not just the strike.
    const house = flat(52), doorstep = point(house, -4.37, .91, 1.06)
    const measure = key => {
      const id = kit.items.findIndex(it => it.geo === kit.shared.get(key))
      const bounds = kit.mesh.getBoundingBoxAt(kit.mesh.getGeometryIdAt(id), new T.Box3())
      const depth = () => {
        need(kit.attachment(id, doorstep, 12, matrix), 'house panel missing')
        return pos.setFromMatrixPosition(matrix).distanceTo(point(house, 0, 0, 0))
      }
      return { bounds, depth }
    }
    const porch = measure('sheet52/0'), bay = measure('sheet52/1')
    at(doorstep, -facing(house))
    sounds.length = 0
    tap('KeyQ')
    let flex = 0
    for (let i = 0; i < 24; i++) {
      wait()
      flex = Math.max(flex, porch.depth())
      need(bay.depth() < .0003, 'knocking on a door flexed its bay')
    }
    need(flex > .029 && sounds.includes('latch'), 'porch did not respond')
    need(porch.bounds.max.z > .68 && porch.bounds.max.x <= -3.5 && bay.bounds.min.x >= -3.55, 'door carried the bay')
    const knock = () => {
      at(point(panel, .3, .91, 1.067), -facing(panel))
      sounds.length = 0
      tap('KeyQ')
      let peak = 0
      for (let i = 0; i < 22; i++) {
        wait()
        const distance = offsets().filter(d => d > .001)
        need(distance.length <= 1, 'a knock moved its neighbour')
        peak = Math.max(peak, ...distance)
      }
      need(peak > .029 && peak < .091 && sounds.some(k => k === 'latch' || k === 'clink'), 'no knock ' + [peak, sounds])
    }
    knock()
    wait(29)
    need(Math.max(...offsets()) < .0003, 'stuck after knock')
    knock()
    town.reset()
    need(Math.max(...offsets()) < .0003, 'stuck after reset')

    const bodies = physics.world.bodies.len(), runs = []
    const car = town.parked.find(t => t.name === 'Family hatchback'), b = car.body
    const aim = (rate, distance, speed) => {
      hz = rate
      fresh()
      tap('KeyC')
      bot.transfer(true)
      need(g.state.fling.foot.drive.car === car, 'wrong seat')
      b.setTranslation(point(panel, 0, .71, distance), true)
      b.setRotation(panel.home.q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI)), true)
      b.setLinvel(new T.Vector3(), true)
      b.setAngvel(new T.Vector3(), true)
      wait(rate / 2)
      sounds.length = 0
      b.setLinvel(new T.Vector3(0, 0, -speed).applyQuaternion(panel.home.q), true)
    }
    aim(60, 5, 8.7)
    wait(67)
    need(panel.state === 'loose' && !pieces().length && Math.min(...offsets()) > .08, 'flat did not tip in one piece')
    town.reset()
    need(Math.max(...offsets()) < .0003, 'flat stayed down')
    for (const rate of [30, 60, 120]) {
      aim(rate, 11, 23)
      let moved = 0, fastest = 0
      for (let i = 0; i < rate * 2; i++) {
        wait()
        for (const piece of pieces()) {
          const p = piece.body.translation()
          fastest = Math.max(fastest, new T.Vector3().copy(piece.body.linvel()).length())
          need(p.y > -.25 && p.y < 34 && fastest < 41, 'panel left the set at ' + [rate, p.y, fastest])
        }
        moved = Math.max(moved, offsets().filter(d => d > .2).length)
      }
      need(panel.state === 'gone' && moved === sheets.length && pieces().length === sheets.length,
        'did not separate at ' + [rate, panel.state, moved, pieces().length, sheets.length])
      need(sounds.includes('snap') && sounds.includes('crunch'), 'silent break')
      input.press('KeyS')
      wait(rate * 2)
      input.release('KeyS')
      const cleared = new T.Vector3().copy(b.translation()).sub(origin).applyQuaternion(panel.home.q.clone().invert()).z
      need(cleared > 4 && g.state.fling.foot.drive.car === car, 'trapped at ' + [rate, cleared])
      runs.push({ rate, moved, cleared, fastest })
      town.reset()
      need(!pieces().length && Math.max(...offsets()) < .0003 && physics.world.bodies.len() === bodies, 'bad rebuild')
    }
    // A knock after a rebuild must not leave the returned sheet just
    // far enough out of line to keep the front in separate draws.
    hz = 60
    fresh()
    knock()
    wait(29)
    const pose = kit.mesh.getMatrixAt(sheets[0], new T.Matrix4())
    need(sheets.every(id => kit.mesh.getMatrixAt(id, matrix).equals(pose)), 'shopfront split after reset and knock')
    // Overfill the pool from both ends of the street, even reusing
    // slots whose old panels are still in flight.
    fresh()
    const geo = new Set(Array.from(kit.shared, ([key, id]) => key.startsWith('sheet') ? id : null))
    const all = kit.items.flatMap((it, i) => geo.has(it.geo) ? [i] : [])
    const visible = () => all.filter(id => kit.mesh.getVisibleAt(id)).length
    need(visible() === all.length, 'missing sheets before reuse')
    let separated = 0
    for (const i of [50, 70, 52, 68, 54, 66, 56, 64]) {
      const t = flat(i), at = point(t, 0, 1, .1), v = new T.Vector3(0, 0, -18).applyQuaternion(t.home.q)
      const before = visible()
      t.spec.onStrike(t, { at, v, speed: 18 })
      need(t.state === 'gone' && visible() <= before, 'left the wall up')
      wait(2)
      separated++
    }
    need(pieces().length === pool.length && visible() < all.length - pool.length, 'did not recycle panels')
    for (const p of pieces()) {
      const half = p.colliders[0].halfExtents()
      need(new T.Vector3().copy(half).distanceTo(new T.Vector3(...p.spec.shapes[0].half)) < .0001, 'stale collision shape')
    }
    town.reset()
    need(!pieces().length && visible() === all.length && Math.max(...offsets()) < .0003 &&
      physics.world.bodies.len() === bodies, 'lost a panel during reuse')
    wait(2)
    need(Math.abs(checkRear() - brace) < .001, 'support moved during reset')
    return { paths, runs, separated, sheets: all.length }
  })
  assert.deepEqual(errors, [])
  console.log(JSON.stringify(result))
} finally {
  await browser.close()
}
