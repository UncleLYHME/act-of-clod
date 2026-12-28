// Follow the actual brass in the WebGL instance buffer, from both faces of
// a room, an inward-opening stair door, a hall, the playground gates and the street entrances.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { checkReturns } from './grip-view.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 896, height: 504 })
try {
  await page.evaluate(() => {
    const { game: g, THREE: T, step, input } = clod
    const next = (n = 1) => step(n, 1 / 60, false)
    const tap = (key = 'KeyC') => { input.press(key); input.release(key) }
    const cues = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (cue, options) => {
      if (['latch', 'hinge', 'shut'].includes(cue)) cues.push(cue)
      return play(cue, options)
    }
    const start = (index, side, who = 'gary', distance = 1.03, building = 4) => {
      bot.clean()
      if (who !== 'gary') bot.seat(who)
      g.play('single')
      next(4)
      const w = g.walker, doors = g.town.doors
      const door = index < 0 ? g.town.playground.gates[-1 - index].leaf
        : g.town.buildings[building].shell.doors[index].thing
      const forward = new T.Vector3(0, 0, -side).applyQuaternion(door.home.q)
      const pos = door.home.p.clone().setY(.76).addScaledVector(forward, -distance)
      g.stroll(pos, Math.atan2(forward.x, -forward.z), false, () => {})
      next(12)
      const f = g.state.fling, d = f.foot.doorway
      const local = () => w.pos.clone().sub(door.home.p).applyQuaternion(door.home.q.clone().invert())
      if (d.action !== 'Open' || d.nearby !== door) throw Error('missing prompt at ' + door.name)
      cues.length = 0
      return { f, d, door, doors, w, local, cues, swing: () => doors.swing(door) }
    }
    window.visit = { tap, next, start }
  })
  let count = 0, catches = 0, worst = 0, maxStep = 0
  for (const index of [-1, -2, 0, 1, 2, 4, 5, 6]) for (const side of [1, -1]) for (const pull of [false, true]) {
    const report = await page.evaluate(({ index, side, pull }) => {
      const { game: g, THREE: T, input, camera } = clod, { start, tap, next } = visit
      const { f, d, door, doors, w, local, cues, swing } = start(index, side)
      const shape = door.spec.shapes[0], width = shape.half[0], glass = shape.half[1] > 1.3
      const moving = doors.handles, mesh = moving.mesh, body = g.ragdoll
      let stop = 0, close = 0, pushed = 0, held = 0, caught = 0, angle = 0, error = 0
      let open = false, shut = 0, returning = false, step = 0, orbit = 0, turned = 0, arrived
      const startAngle = new T.Quaternion(), pullBack = pull ? !door.spec.inward || side === 1 : door.spec.inward && side === 1
      const previous = camera.position.clone(), before = camera.quaternion.clone()
      const inv = new T.Quaternion(), point = new T.Vector3(), matrix = new T.Matrix4(), grip = new T.Vector3()
      const rotation = new T.Quaternion(), last = new T.Quaternion()
      let wrist, bends = 0
      const check = (ok, why) => { if (!ok) throw Error([door.name, side, pull ? 'C W C' : 'W C', d.touch?.phase, why].join(' ')) }
      if (pull) tap()
      for (let n = 1; n <= 345; n++) {
        if (n === (pull ? 20 : 1)) input.press('KeyW')
        next()
        const touch = d.touch, sw = swing(), hand = body.reach
        check(f.foot && !f.claim.touched.has(door.id) && door.state === 'home', 'damage from ordinary use')
        step = Math.max(step, previous.distanceTo(camera.position))
        orbit = Math.max(orbit, before.angleTo(camera.quaternion))
        previous.copy(camera.position)
        before.copy(camera.quaternion)
        const here = door.body.translation()
        inv.copy(door.body.rotation()).invert()
        g.doll.root.updateMatrixWorld(true)
        const head = g.doll.head.shape.getWorldPosition(point).sub(here).applyQuaternion(inv)
        check(Math.hypot(Math.max(0, Math.abs(head.x) - width), Math.max(0, Math.abs(head.z) - .05)) > .256, 'head through door')
        for (const x of [-.066, .066]) for (const y of [-.435, -.116]) for (const z of [.226, -.226]) {
          point.set(x, y, z).applyMatrix4(g.doll.bag.matrixWorld).sub(here).applyQuaternion(inv)
          check(Math.abs(point.x) > width || Math.abs(point.z) >= .05, 'case through door')
        }
        // A wrist at the right spot can still have the wrong twist or a
        // finger through the solid part of the bar. Check the drawn mesh.
        const palm = hand?.lever && g.doll.hands[hand.side]
        if (palm?.visible) {
          palm.getWorldQuaternion(rotation)
          if (wrist === palm) check(last.angleTo(rotation) < 1.1, 'wrist flipped')
          last.copy(rotation)
          if (hand.alignment === 1 && palm.bend > 0 && palm.bend < 1) bends++
          matrix.makeRotationFromQuaternion(hand.frame).setPosition(hand.at).invert().multiply(palm.matrixWorld)
          const vertices = palm.geometry.getAttribute('position')
          for (let i = 0; i < vertices.count; i++) {
            point.fromBufferAttribute(vertices, i).applyMatrix4(matrix)
            if (Math.abs(point.x) < .07) check(point.y ** 2 + point.z ** 2 > .012 ** 2, 'finger through the lever')
            if (point.z < 0 && point.z > -.083) {
              check((point.x * touch.face - .104) ** 2 + point.y ** 2 > .019 ** 2, 'finger through the spindle')
            }
            // The bar tilts on its spindle. Measure the outer edge of the
            // wood in the moving door's own frame as the hand drops.
            point.fromBufferAttribute(vertices, i).applyMatrix4(palm.matrixWorld).sub(here).applyQuaternion(inv)
            check(Math.abs(point.x) >= width || Math.abs(point.z) >= .04, 'finger through the panel')
          }
        }
        wrist = palm?.visible ? palm : undefined
        if (hand?.curl === 1 && hand.weight === 1 && touch?.door === door) {
          check(palm?.visible && palm.getWorldPosition(point).distanceTo(hand.at) < .015, 'missing grasp')
          check(g.doll.bag.visible && g.doll.bag.parent.visible && g.doll.grasp.visible, 'lost the briefcase')
          check(g.doll.caseLeft !== (hand.side === 'L'), 'same hand on the case and the latch')
          const spindle = point.set(width - .117, glass ? -.366 : -.074, 0).applyQuaternion(door.body.rotation()).add(here)
          let found = false
          for (let j = 0; j < mesh.count; j++) {
            mesh.getMatrixAt(j, matrix)
            if (grip.setFromMatrixPosition(matrix).distanceTo(spindle) < .001) { found = true; break }
          }
          check(found, 'brass missing')
          grip.set(-.104, 0, .153 * touch.face).applyMatrix4(matrix)
          error = Math.max(error, body.hand(hand.side, point).distanceTo(grip))
          if (touch.phase === 'press') {
            angle = Math.max(angle, Math.asin(matrix.elements[1]))
            held++
          }
          if (touch.phase === 'push') pushed++
          if (sw?.closing) {
            turned = Math.max(turned, startAngle.angleTo(inv))
            camera.updateMatrixWorld()
            grip.project(camera)
            check(Math.abs(grip.x) < 1 && Math.abs(grip.y) < 1 && grip.z < 1, 'closing hand out of sight')
            caught++
          }
        }
        if (sw) {
          if (sw.progress > .001) check(held && angle > .36, 'swung before unlatching')
          if (sw.progress === 1) {
            if (!open) startAngle.copy(inv)
            open = true
          }
          if (returning) check(sw.closing, 'bounced back')
          returning ||= sw.closing
        } else if (open) {
          if (!shut) shut = n
          if (n - shut > 32) break
        }
        if (close && pullBack) check(g.guide.inside?.suite === arrived, 'a reach back counted as a new visit')
        if (!stop && local().z * side < -.51) { input.release('KeyW'); stop = n }
        if (stop && n - stop >= 6 && !close && open && d.action === 'Close') {
          check(d.nearby === door, 'chose the wrong door')
          arrived = g.guide.inside?.suite
          close = n
          tap()
        }
      }
      input.release('KeyW')
      check(open && stop && local().z * side < -.5 && returning && shut, 'did not walk through and latch')
      check(close && caught >= 5, 'did not catch handle')
      check(bends >= 4, 'hand snapped straight into a fist')
      check(turned > (pullBack ? 1.52 : .11), 'let go before moving the door ' + turned)
      check(!d.busy && !d.reach && !doors.handles.active, 'still working the latch')
      check(pushed > 0 && held >= 4 && error < .015, 'lost grip ' + error)
      check(!door.stirred && door.home.p.distanceTo(door.body.translation()) < .001, 'did not seat')
      check(step < .28 && orbit < .14, 'camera jumped ' + step + ' / ' + orbit)
      check(cues.join() === 'latch,hinge,shut', 'unexpected sound sequence ' + cues)
      return { caught, error, step }
    }, { index, side, pull })
    count++
    if (report.caught) catches++
    worst = Math.max(worst, report.error)
    maxStep = Math.max(maxStep, report.step)
  }
  console.log(count, 'crossings,', catches, 'manual returns, grip error (m)', worst, 'largest camera step (m)', maxStep)
  const parked = await page.evaluate(() => {
    const { game: g, THREE: T, input } = clod, { next, tap } = visit
    const town = g.town, car = town.parked[4], door = town.buildings[4].shell.doors.find(d => d.outside).thing
    const check = (ok, why) => { if (!ok) throw Error(why) }
    // Stand between two reachable handles. A pull would leave no
    // space for the visitor to get around the outer edge of the panel.
    const at = (z, y) => new T.Vector3(.15, 0, z).applyQuaternion(door.home.q).add(door.home.p).setY(y)
    for (const drive of [false, true]) {
      bot.clean()
      g.play('single')
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      for (const c of town.life.streets.people) c.actor.leave()
      next(4)
      car.stirred = true
      car.body.setTranslation(at(3, car.home.p.y + .14), false)
      car.body.sleep()
      const way = new T.Vector3(0, 0, drive ? 1 : -1).applyQuaternion(door.home.q)
      g.stroll(at(1.1, .76), Math.atan2(way.x, -way.z), false, () => {})
      next(10)
      const f = g.state.fling
      check(g.moment.car === (drive ? 'Get in' : 'Open'), 'wrong handle offered')
      tap()
      next()
      if (drive) {
        bot.transfer(true)
        check(f.foot.drive.car === car && !door.stirred, 'stepped into shop instead of car')
        continue
      }
      next(100)
      check(g.moment.car === 'Close' && town.doors.swing(door)?.side === 1, 'opened against parked car')
      tap()
      next(195)
      check(!f.foot.drive.car && !door.stirred && !f.rooms && !f.claim.total && !g.guide.inside, 'paid for a reach')
      g.rig.yaw = Math.atan2(way.x, -way.z)
      input.press('KeyW')
      for (let i = 0; !f.rooms && i < 140; i++) next()
      input.release('KeyW')
      check(f.rooms === 1 && g.guide.inside && f.claim.total > 0, 'missed the actual visit')
    }
    return 'Two handles in reach, close from the pavement, visit on entry only'
  })
  console.log(parked)
  const scenarios = await page.evaluate(() => {
    const { game: g, input, step } = clod, { start, tap, next } = visit
    const check = (ok, why) => { if (!ok) throw Error(why) }
    for (const [index, side, who, hz] of [[4, 1, 'gary', 30], [1, 1, 'nana', 60], [0, -1, 'unit', 90], [5, -1, 'dusty', 120]]) {
      const { swing, w, door, local, cues } = start(index, side, who)
      tap()
      let opened = false, grasped = false, waited = 0
      for (let i = 0; i < 4.6 * hz; i++) {
        step(1, 1 / hz, false)
        const sw = swing()
        if (sw?.progress === 1) { opened = true; waited++ }
        if (g.ragdoll.reach?.curl === 1 && g.town.doors.handles.press > .7) grasped = true
        check(w.on && local().z * side > .32, 'C alone walked through the door')
      }
      check(opened && waited >= hz && grasped && !swing() && !door.stirred && cues.join() === 'latch,hinge,shut', who + ' at ' + hz + ' Hz')
    }
    for (const key of ['Space', 'KeyS', 'KeyA', 'KeyD', 'KeyF']) {
      const { d, w, door, swing, cues } = start(4, 1)
      tap()
      next(9)
      check(d.reach, 'no hand before interruption')
      input.press(key)
      next(4)
      input.release(key)
      check(!d.reach && !swing() && !g.town.doors.handles.active && !cues.length, 'still reaching after ' + key)
      // A deliberate head-first dive can knock the entire door loose.
      if (key !== 'KeyF') check(!door.stirred, 'moved a door after cancelling')
      if (key === 'Space') check(!w.grounded && w.vel.y > 0, 'lost jump')
      if (key === 'KeyF') check(!w.on && !g.state.fling.foot, 'lost dive')
      if (key === 'KeyS') check(w.on && w.grounded && w.vel.length() > 0, 'lost back step')
    }
    for (const key of ['KeyA', 'KeyD']) {
      const { d, door, swing, cues, local } = start(4, 1)
      input.press('KeyW')
      for (let i = 0; i < 45 && d.touch?.phase !== 'press'; i++) next()
      check(d.touch?.phase === 'press', 'no automatic press')
      const x = local().x
      input.release('KeyW')
      input.press(key)
      next(14)
      input.release(key)
      check(!d.touch && !swing() && !door.stirred && !cues.length, 'opened while turning away with ' + key)
      check((local().x - x) * (key === 'KeyA' ? -1 : 1) > .32, 'lost side step')
    }
    // Open can land just before the last step along a row of doors.
    // Continuing down the hall must leave control with the player.
    const along = [['KeyW', 30, 4, 1], ['KeyD', 60, 2, 1], ['KeyW', 120, 0, 1], ['KeyW', 60, 4, -1]]
    for (const [key, hz, index, side] of along) for (const hold of [.1, .32]) {
      const { d, door, swing, local, cues } = start(index, side)
      if (key === 'KeyW') g.rig.yaw += Math.PI / 2
      input.press(key)
      const tick = () => step(1, 1 / hz, false)
      for (let i = 0; i < .08 * hz; i++) tick()
      check(d.action === 'Open' && d.nearby === door, 'lost the door while walking past')
      const x = local().x
      tap()
      for (let i = 0; i < Math.round(hold * hz); i++) tick()
      input.release(key)
      if (hold > .2) check((local().x - x) * side > .65, 'held up in the hall')
      for (let i = 0; i < 2 * hz; i++) tick()
      const opened = swing()?.progress === 1 && cues.join() === 'latch,hinge'
      check(opened === (hold < .2), 'Open while walking past with ' + key + ' held ' + hold + 's at ' + hz + ' Hz')
      if (hold > .2) check(!d.touch && !door.stirred && !cues.length, 'stale Open after walking away')
    }
    // A lower pavement means the closing step is uphill. The returning
    // glass must keep pace with a slow walker all the way to the latch.
    for (const [building, index, limp] of [[9, 8, 1 / 3], [16, 4, 1]]) {
      const { d, w, door, local, swing, cues } = start(index, 1, 'gary', 1.03, building)
      tap()
      next(19)
      input.press('KeyW')
      for (let i = 0; i < 150 && local().z > -.51; i++) next()
      input.release('KeyW')
      next(6)
      check(d.action === 'Close' && local().z < -.5, 'could not enter from the pavement')
      w.limp = [limp, 0]
      tap()
      const point = new clod.THREE.Vector3(), inverse = new clod.THREE.Quaternion()
      let held = 0
      for (let i = 0; i < 240 && swing(); i++) {
        next()
        if (swing()?.closing && g.ragdoll.reach?.curl === 1) held++
        const head = g.doll.head.shape.getWorldPosition(point).sub(door.body.translation())
          .applyQuaternion(inverse.copy(door.body.rotation()).invert())
        const edge = Math.max(0, Math.abs(head.x) - door.spec.shapes[0].half[0])
        check(Math.hypot(edge, Math.max(0, Math.abs(head.z) - .05)) > .256, 'head hit the glass on the way up')
      }
      check(held > 70 && !door.stirred && local().z < -.46 && cues.join() === 'latch,hinge,shut', 'lost the uphill pull')
    }
    // The last walking step and the Close button often overlap by a
    // few frames. A spring return alone isn't a successful hand catch.
    for (const [index, hz] of [[4, 30], [0, 60], [4, 120], [1, 120]]) for (const extra of [.1, .34]) {
      const { d, door, swing, local, cues } = start(index, 1)
      const tick = () => step(1, 1 / hz, false)
      tap()
      for (let i = 0; i < .32 * hz; i++) tick()
      input.press('KeyW')
      for (let i = 0; i < 2 * hz && local().z > -.51; i++) tick()
      check(d.action === 'Close' && d.nearby === door && local().z < -.5, 'missed the threshold')
      tap()
      for (let i = 0; i < Math.round(extra * hz); i++) tick()
      input.release('KeyW')
      let caught = false
      for (let i = 0; i < 3.6 * hz && swing(); i++) {
        tick()
        if (d.touch?.manual && swing()?.closing && g.ragdoll.reach?.curl === 1) caught = true
      }
      check(caught === (extra < .2), door.name + ' Close with Forward held for ' + extra + 's at ' + hz + ' Hz')
      check(!swing() && local().z < -.5 && cues.join() === 'latch,hinge,shut', 'did not latch after the final step')
    }
    // A folding door takes a little longer to reach the wall than the
    // walk into this hallway. Close mustn't flash Open for the facing room.
    for (const depth of [.51, 1.04]) {
      const { d, door, local, swing, cues } = start(2, 1)
      const across = g.town.buildings[4].shell.doors[3].thing
      input.press('KeyW')
      for (let n = 0; n < 100 && local().z > -depth; n++) {
        next()
        if (local().z > -.9) check(d.nearby !== across, 'offered the opposite room too soon')
      }
      input.release('KeyW')
      if (depth > 1) {
        next(8)
        check(d.nearby === across && d.action === 'Open', 'could not choose the next room')
        continue
      }
      check(d.nearby === door && d.action === 'Close', 'lost the folding door during the last step')
      tap()
      let caught = false
      for (let i = 0; i < 170 && swing(); i++) {
        next()
        if (d.touch?.manual && swing()?.closing && g.ragdoll.reach?.curl === 1) caught = true
      }
      check(caught && !door.stirred && !across.stirred && cues.join() === 'latch,hinge,shut', 'opened the opposite room')
    }
    // Brake in the hall opposite a closed room. Momentum can take the
    // last stride into reach after the player has released Forward.
    for (const slide of [false, true]) {
      const { d, local, door, swing, cues } = start(1, 1, 'gary', 1.15)
      input.press('KeyW')
      for (let i = 0; i < 8 && local().z > .975; i++) next()
      input.release('KeyW')
      check(!d.touch, 'already reaching before the stop')
      if (slide) input.press('KeyD')
      next(5)
      input.release('KeyD')
      check(local().z < .94, 'did not coast into reach')
      check(!d.touch && !door.stirred, 'coasted into an unwanted reach')
      next(4)
      check(!swing() && !cues.length, 'worked the latch while braking')
      input.press('KeyW')
      next(4)
      input.release('KeyW')
      check(d.touch?.door === door, 'braking locked out the next step')
    }
    // Jumping towards a door brings it within reach in midair. Don't
    // reserve the handle then, or make them wait for a second collision.
    for (const hz of [30, 60, 120]) {
      const { w, d, door, swing, local } = start(4, 1)
      tap('Space')
      input.press('KeyW')
      let near = false, landed = 0, touched = 0
      for (let n = 1; n <= 2 * hz; n++) {
        step(1, 1 / hz, false)
        if (!w.grounded) {
          near ||= local().z < .94
          check(!d.touch && !swing(), 'reached while airborne')
        } else if (near && !landed) landed = n
        if (d.touch?.door === door) { touched = n; break }
      }
      input.release('KeyW')
      check(near && landed && touched >= landed && (touched - landed) / hz < .06, 'delayed reach on landing at ' + hz)
    }
    {
      const { swing, local, w, door, cues } = start(4, 1)
      input.press('KeyW')
      for (let i = 0; i < 90 && local().z > .06; i++) next()
      input.release('KeyW')
      next(150)
      check(swing()?.progress === 1 && Math.abs(local().z) < .4, 'shut on a stationary player')
      input.press('KeyS')
      next(30)
      input.release('KeyS')
      next(120)
      check(w.on && local().z > 1 && !swing() && !door.stirred && cues.join() === 'latch,hinge,shut', 'did not latch after backing away')
    }
    {
      const { swing, local, f, door, cues } = start(4, 1)
      input.press('KeyW')
      for (let i = 0; i < 105 && !swing()?.closing; i++) next()
      check(swing()?.closing, 'no automatic catch')
      input.release('KeyW')
      input.press('KeyS')
      for (let i = 0; i < 105 && local().z < 1; i++) next()
      input.release('KeyS')
      next(120)
      check(f.foot && !f.claim.touched.has(door.id) && local().z > 1 && !swing() && cues.join() === 'latch,hinge,shut', 'reversal crushed player')
    }
    {
      const { swing, local, w } = start(0, 1)
      input.press('KeyW')
      for (let i = 0; i < 120 && local().z > -1.46; i++) next()
      input.release('KeyW')
      for (let i = 0; i < 210; i++) {
        next()
        check(w.on && swing()?.progress === 1, 'folded leaf kept trying to shut into an occupied hallway')
      }
    }
    {
      // A straggler can arrive after the latch turns. The short route
      // past the handle is blocked by Gary, but the hinge side is free.
      const { door, local, swing, d, cues } = start(4, 1)
      const guest = g.town.life.streets.people.find(c => c.actor.up && c.actor.at.distanceTo(door.home.p) > 10)
      tap()
      next(20)
      input.press('KeyW')
      next(20)
      const { actor, feet } = guest
      guest.mind = { kind: 'walk' }
      feet.reset()
      const out = new clod.THREE.Vector3(0, 0, 1).applyQuaternion(door.home.q)
      actor.at.set(.43, 0, 1.45).applyQuaternion(door.home.q).add(door.home.p).setY(1)
      actor.yaw = Math.atan2(out.z, -out.x)
      actor.place()
      const previous = clod.camera.position.clone()
      let waited = false
      for (let i = 0; i < 150 && local().z > -.66; i++) {
        next()
        waited ||= swing()?.stalled > .01
        check(previous.distanceTo(clod.camera.position) < .28, 'camera jumped past the stalled door')
        previous.copy(clod.camera.position)
        const gap = door.colliders[0].contactCollider(actor.thing.colliders[0], .1)?.distance ?? 1
        check(gap > -.005, 'swung through the pedestrian')
      }
      input.release('KeyW')
      next(6)
      check(waited && local().z < -.6 && d.action === 'Close', 'blocked by pedestrian')
      tap()
      next(190)
      check(!door.stirred && cues.join() === 'latch,hinge,shut', 'failed to latch after giving way')
    }
    for (const obstacle of ['stays', 'moves', 'props']) {
      const { swing, w, door, doors, d, cues } = start(4, 1)
      const cone = g.physics.things.find(t => t.name === 'Traffic cone')
      const prop = obstacle === 'props'
      if (prop) { tap(); next(79) }
      const at = new clod.THREE.Vector3(-.54, 0, .98).applyQuaternion(door.home.q).add(door.home.p).setY(.48)
      cone.body.setTranslation(at, false)
      cone.body.sleep()
      next(2)
      check(d.nearby === door && d.action === (prop ? 'Close' : 'Open'), 'wrong action before ' + obstacle)
      const from = w.pos.clone()
      tap()
      let open = false, warned = false
      for (let n = 0; n < 310; n++) {
        if ((n === 74 && obstacle === 'moves') || (n === 146 && prop)) cone.reset()
        next()
        const gap = door.colliders[0].contactCollider(cone.colliders[0], .5)?.distance ?? 1
        check(gap > 0, 'opened into the cone')
        if (prop && n < 146) {
          check(from.distanceTo(w.pos) < .04 && swing()?.progress === 1, 'tried to pull a propped door shut')
        }
        warned ||= doors.jammed(w.pos)
        open ||= swing()?.progress === 1
      }
      cone.reset()
      check(warned && !doors.jammed(w.pos) && open === (obstacle !== 'stays'), 'obstruction ' + obstacle)
      check(!swing() && !door.stirred && cues.join() === 'latch,hinge,shut', 'did not recover after ' + obstacle)
    }
    return 'Four characters, 30–120 Hz, manual open, stop and strafe, jump, dive, retreat, occupied hallway, blocked swings and reversal'
  })
  console.log(scenarios)
  await checkReturns(page)
  assert.deepEqual(errors, [])
} finally { await browser.close() }
