// Both approaches to every parked car. Run against Vite or with BASE=file:///.../act-of-clod.html.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 848, height: 477 })
try {
  const count = await page.evaluate(() => {
    const { game: g, input, THREE: T, step } = clod
    const town = g.town, walker = g.walker
    const next = (n = 1) => step(n, 1 / 60, false)
    const tap = (key = 'KeyC') => { input.press(key); input.release(key); next() }
    const start = (index, side) => {
      bot.clean()
      g.play('single')
      // Hold traffic for the tests which would start in a live lane.
      town.life.traffic.most = 0
      for (const driver of town.life.traffic.drivers) driver.car.leave()
      next(4)
      const car = town.parked[index], axles = car.spec.axles
      const pos = new T.Vector3(side * 1.68, 0, axles.truck ? .72 : -.432).applyQuaternion(car.home.q).add(car.home.p)
      const way = new T.Vector3(-side, 0, 0).applyQuaternion(car.home.q)
      g.stroll(pos, Math.atan2(way.x, -way.z), false, () => {})
      next(12)
      const f = g.state.fling, d = f.foot.drive
      if (d.nearby !== car || !walker.body.isEnabled()) throw Error('missing prompt at ' + car.name)
      return { car, axles, d, f, w: walker, cabins: town.site.cabins }
    }
    window.visit = { next, start, tap }
    return town.parked.length
  })
  assert.ok(count >= 13)
  let worst = 0, lowest = 0, highest = 0, trips = 0
  for (let i = 0; i < count; i++) for (const side of [-1, 1]) {
    const report = await page.evaluate(({ i, side }) => {
      const { game: g, THREE: T, camera } = clod
      const { next, start, tap } = visit
      const { car, axles, d, f, w, cabins } = start(i, side)
      const assert = (ok, why) => { if (!ok) throw Error([why, i, car.name, side, d.transfer?.progress].join(' ')) }
      const rig = cabins.rigs.get(car)
      const matrix = new T.Matrix4(), pos = new T.Vector3(), bar = new T.Vector3(), bag = new T.Vector3()
      const local = new T.Matrix4(), doll = g.doll
      const mass = car.body.mass()
      let error = 0, foot = 0, head = 0
      assert(g.rig.reveal === 1 && camera.position.distanceTo(w.pos) >= 2.3, 'entry hidden behind scenery')
      for (const leaving of [false, true]) {
        const prior = camera.position.clone(), aim = camera.quaternion.clone()
        tap()
        const path = d.transfer?.path, door = path?.door
        assert(door && (leaving || door.side === side), 'wrong door')
        const pane = rig.windows.find(w => w.pane.door === door.side)
        let outer = 0, inner = 0, braced = 0, open = 0, closed = 0, latched = 0, stage = 'shut'
        let last, pocket = 0, tread = 0
        for (let n = 0; d.transfer && n < 265; n++, next()) {
          assert(g.moment.kind === 'boarding' && f.foot, 'controls leaked')
          assert(prior.distanceTo(camera.position) < .301, 'door camera jumped')
          assert(aim.angleTo(camera.quaternion) < .13, 'door camera spun')
          if (leaving) assert(g.rig.reveal === 1, 'faded in a clear exit view')
          prior.copy(camera.position)
          aim.copy(camera.quaternion)
          if (d.transfer.approaching) continue
          assert(!w.body.isEnabled(), 'hidden walker still solid')
          assert(Math.abs(mass - car.body.mass()) < .01, 'changed car mass')
          const p = d.transfer.progress, grip = g.ragdoll.reach
          doll.root.updateMatrixWorld(true)
          assert(doll.bag.visible && doll.grasp.visible === !doll.slot, 'case vanished during transfer')
          assert(Math.abs(doll.bag.getWorldScale(pos).x - path.scale) < .00001, 'scaled away the case')
          doll.bag.getWorldPosition(bag)
          if (last) assert(last.distanceTo(bag) < .145, 'case jumped between hands')
          last = bag.clone()
          if (doll.slot) {
            axles.chassis.updateWorldMatrix(true, false)
            local.copy(axles.chassis.matrixWorld).invert()
            bag.applyMatrix4(local)
            assert(Math.abs(bag.x) < .001 && Math.abs(bag.z - (axles.truck ? 1.154 : .014)) < .001, 'case slid with driver')
            if (doll.slot.down === 1) {
              assert(Math.abs(bag.y - .434 * path.scale - (axles.truck ? .117 : -.236)) < .001, 'case below footwell')
              assert(doll.loop.position.y < -.07, 'handle left up across the seat')
              pocket++
            }
          } else {
            const arm = doll.caseLeft ? 'L' : 'R'
            assert(!doll.hands[arm].visible, 'case in the hand on the door')
            g.ragdoll.hand(arm, pos).sub(path.pelvis).multiplyScalar(path.scale).add(path.pelvis)
            assert(pos.distanceTo(bag) < .022, 'case slipped from carrying hand')
          }
          if (axles.truck && p >= .448 && p < .514) {
            const shoe = doll.feet[door.side === 1 ? 'shinR' : 'shinL']
            const sole = pos.set(0, -.071, .05).applyMatrix4(shoe.matrixWorld)
            door.step.worldToLocal(sole)
            assert(door.step.visible && Math.abs(sole.x) < .152 && Math.abs(sole.z) < .215 &&
              Math.abs(sole.y) < .008, 'missed running board')
            tread++
          }
          if (grip?.weight === 1 && grip.curl === 1) {
            const hip = path.pelvis
            g.ragdoll.hand(grip.side, pos).sub(hip).multiplyScalar(g.doll.root.scale.x).add(hip)
            const latch = path.bracing ? door.rail : p > .5 ? door.lever : door.handle
            error = Math.max(error, pos.distanceTo(latch.getWorldPosition(bar)))
            const palm = doll.hands[grip.side]
            assert(palm.visible && palm.getWorldPosition(pos).distanceTo(bar) < .001, 'fingers missed the handle')
            if (path.bracing) braced++
            else if (p > .5) inner++
            else outer++
          }
          if (door.angle === 0 && (leaving ? door.release : door.pull) > .91) latched++
          if (door.angle > 0) {
            assert(latched && stage !== 'closed', 'early swing or rebound')
            stage = 'moving'
            assert(door.contact.isEnabled() && g.physics.ownerOf(door.contact)?.thing === car, 'ghost door')
            // Follow the actual instanced pane, not the target supplied to the hand.
            cabins.mesh.getMatrixAt(pane.slot, matrix)
            const glass = pos.setFromMatrixPosition(matrix)
            door.leaf.updateWorldMatrix(true, false)
            const window = bar.set(...pane.pane.at).applyMatrix4(door.leaf.matrixWorld)
            assert(glass.distanceTo(window) < .002, 'glass lagged behind frame')
            if (door.angle === path.arc) {
              open++
              // A point on the moving door skin, just below the outer
              // handle, should hit the same panel in the physics world.
              pos.copy(door.outer)
              pos.x -= door.side * .12
              pos.y -= .17
              pos.applyMatrix4(door.leaf.matrixWorld)
              let hit = false
              g.physics.world.intersectionsWithPoint(pos, c => {
                hit ||= c.handle === door.contact.handle
                return true
              })
              assert(hit, 'missing road contact')
              assert(Math.hypot(pos.x - car.home.p.x, pos.z - car.home.p.z) > 1.14, 'panel inside car')
            }
          } else if (stage !== 'shut') { stage = 'closed'; closed++ }
          if (!leaving) {
            camera.updateMatrixWorld()
            g.doll.head.shape.getWorldPosition(pos)
            pos.y += .25 * path.scale
            head = Math.max(head, pos.project(camera).y)
            for (const shoe of Object.values(g.doll.feet)) {
              shoe.getWorldPosition(pos)
              pos.y -= .071
              foot = Math.min(foot, pos.project(camera).y)
            }
          }
        }
        assert(!d.busy && !d.blocked && !!d.car !== leaving && axles.occupied !== leaving, 'unfinished trip')
        assert(w.body.isEnabled() === leaving && g.doll.grasp.visible === leaving && !!g.doll.slot !== leaving && g.doll.bag.visible, 'walker or bag missing')
        assert(pocket >= 2, 'never put the case down')
        if (axles.truck) assert(braced >= 11 && tread >= 6, 'missed grab rail or step')
        assert(outer >= 8 && inner >= 20 && open >= 30 && closed >= 6, 'skipped pose')
        assert(axles.doors.every(d => !d.contact.isEnabled() && !d.angle && !d.pull && !d.release && !d.step?.visible), 'door stayed out')
        assert(!f.claim.touched.has(car.id), 'billed for boarding')
        // Follow the actual camera around the rear wing. A lens that hops
        // over a cart and immediately drops back can pass a speed check.
        if (!leaving) {
          const velocity = new T.Vector3(), last = new T.Vector3()
          for (let k = 0; k < 100; k++) {
            prior.copy(camera.position)
            aim.copy(camera.quaternion)
            next()
            velocity.subVectors(camera.position, prior).multiplyScalar(60)
            assert(camera.position.distanceTo(w.pos) > 3, 'roof hid the road after latching on frame ' + k)
            assert(velocity.length() < 18.1 && aim.angleTo(camera.quaternion) < .09, 'cut to chase view')
            assert(velocity.distanceTo(last) < 6, 'chase camera jerked on frame ' + k)
            last.copy(velocity)
          }
          assert(camera.position.distanceTo(w.pos) > 5, 'chase view stayed beside the car')
        }
        next(6)
      }
      return { error, foot, head }
    }, { i, side })
    trips++
    worst = Math.max(worst, report.error)
    lowest = Math.min(lowest, report.foot)
    highest = Math.max(highest, report.head)
  }
  console.log(trips, 'round trips, largest grip error (m)', worst, 'vertical range', lowest, highest)
  assert.ok(worst < .001)
  assert.ok(highest < .94 && lowest > -.94)
  const hazards = await page.evaluate(() => {
    const { game: g, THREE: T, input } = clod
    const { next, start, tap } = visit
    const check = (ok, why) => { if (!ok) throw Error(why) }
    const open = (d) => {
      tap()
      for (let i = 0; i < 180 && d.transfer?.path.door.angle < 1.24; i++) next()
      check(d.transfer?.path.door.angle >= 1.24, 'door did not open')
      return d.transfer.path.door
    }
    {
      const { car, d, cabins, axles } = start(4, -1)
      const door = open(d)
      const before = door.angle, time = d.transfer.progress
      tap('KeyP')
      next(30)
      check(time === d.transfer.progress && door.angle === before, 'swing carried on during pause')
      tap('KeyP')
      next(10)
      check(time < d.transfer.progress, 'did not resume')
      const glass = cabins.rigs.get(car).windows.find(w => w.pane.door === door.side)
      const centre = new T.Matrix4()
      cabins.mesh.getMatrixAt(glass.slot, centre)
      cabins.strike(car, { at: new T.Vector3().setFromMatrixPosition(centre), speed: 5, v: new T.Vector3(1, 0, 0), by: null })
      check(glass.broken === 1, 'strike missed swung glass')
      bot.transfer(true)
      open(d)
      cabins.mesh.getMatrixAt(glass.slot, centre)
      check(!centre.determinant(), 'broken glass returned with the door')
      bot.transfer(false)
      check(axles.doors.every(d => !d.contact.isEnabled()), 'contact left in the street')
    }
    for (const key of ['KeyC', 'Space', 'KeyF']) {
      const { d, w, axles } = start(4, -1)
      tap()
      check(d.transfer.approaching, 'no approach')
      tap(key)
      next(4)
      check(!d.busy && !d.car && axles.doors.every(d => !d.angle), 'could not cancel approach with ' + key)
      if (key !== 'KeyF') check(w.on && w.body.isEnabled() && w.grounded === (key === 'KeyC'), 'wrong footing after ' + key)
      else check(!w.on && !g.state.fling.foot, 'dive lost')
    }
    for (const key of ['KeyE', 'KeyR']) for (const leaving of [false, true]) {
      const { d, axles, f } = start(4, -1)
      f.claim.feat('Fare', 150)
      if (leaving) { tap(); bot.transfer(true) }
      const door = open(d)
      tap(key)
      next(8)
      check(!d.busy && !axles.occupied && !door.angle && !door.contact.isEnabled(), 'orphaned door with ' + key)
      check(g.state.kind === 'claim' && g.doll.root.scale.x === (leaving ? .72 : 1), 'claim seat with ' + key)
    }
    {
      const { car, d, w } = start(4, -1)
      tap()
      bot.transfer(true)
      const lamps = g.town.site.lamps.slice(0, 2)
      for (const [i, lamp] of lamps.entries()) {
        const pos = new T.Vector3(i ? 1.49 : -1.49, 0, -.07).applyQuaternion(car.home.q).add(car.home.p)
        lamp.stirred = true
        lamp.body.setTranslation(pos.setY(lamp.home.p.y), false)
      }
      next(4)
      tap()
      check(d.blocked && !d.busy && d.car === car && !w.body.isEnabled(), 'escaped through a post')
      lamps[1].reset()
      next(4)
      tap()
      check(!d.blocked && d.transfer?.path.door.side === 1, 'did not use free passenger side')
      bot.transfer(false)
      check(w.body.isEnabled() && w.grounded && w.pos.x < 3, 'wrong exit')
      lamps[0].reset()
    }
    {
      const { d, w } = start(4, -1)
      tap()
      bot.transfer(true)
      input.press('KeyW')
      next(44)
      input.release('KeyW')
      const speed = w.vel.length()
      tap()
      check(speed > 4 && !d.transfer && d.busy && d.gear === 'Brake' && g.moment.kind === 'boarding', 'left a moving car')
      for (let i = 0; i < 75 && !d.transfer; i++) next()
      check(d.transfer && w.vel.length() < .5, 'never stopped to get out')
      bot.transfer(false)
      check(w.on && w.grounded && w.body.isEnabled(), 'missing driver after braking')
    }
    for (const i of [4, 7]) {
      const { car, d, w } = start(i, -1)
      tap()
      bot.transfer(true)
      next(35)
      // Just inside the threshold for starting an exit. A slide used
      // to trip the wreck fallback and skip the last part of the swing.
      const from = new T.Vector3().copy(car.body.translation())
      w.vel.set(0, 0, .47).applyQuaternion(car.home.q)
      car.body.setLinvel(w.vel, true)
      tap()
      let out = false, shut = 0
      for (let n = 0; n < 200 && d.transfer; n++, next()) {
        if (d.transfer.path.door.angle) out = true
        else if (out) shut++
        check(from.distanceTo(car.body.translation()) < .05, 'rolled during exit')
      }
      check(!d.busy && !d.car && w.body.isEnabled() && shut > 4, 'missed the closing swing after braking')
    }
    for (const tilt of [-.85, .85]) {
      const { car, d, w } = start(4, -1)
      tap()
      bot.transfer(true)
      const rotation = car.home.q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), tilt))
      const at = car.home.p.clone().add(new T.Vector3(0, .42, 0))
      car.body.setTranslation(at, true)
      car.body.setRotation(rotation, true)
      car.body.sleep()
      const lamp = g.town.site.lamps[0]
      const block = new T.Vector3(Math.sign(tilt) * 1.38, 0, -.08).applyQuaternion(car.home.q).add(at)
      lamp.stirred = true
      lamp.body.setTranslation(block.setY(lamp.home.p.y), false)
      lamp.body.sleep()
      next(3)
      check(!d.grounded && d.car === car, 'expected an immobilised car')
      tap()
      check(d.car === car && d.busy && !d.transfer && !w.body.isEnabled(), 'jumped out before the car landed')
      for (let i = 0; !d.transfer && i < 150; ++i) next()
      check(d.transfer?.path.door.side === -Math.sign(tilt), 'opened into a lamp after landing')
      bot.transfer(false)
      check(!d.car && !d.busy && w.body.isEnabled() && w.grounded, 'stuck after landing')
      lamp.reset()
    }
    // The soles have touched down. A car hit while the driver shuts the
    // door should move away without taking the driver along with it.
    for (const i of [4, 7]) {
      const { car, d, w } = start(i, -1)
      tap()
      bot.transfer(true)
      tap()
      check(d.transfer?.leaving, 'missing ordinary exit')
      const at = d.transfer.at.clone()
      for (let n = 0; d.transfer?.progress > .156 && n < 160; n++) next()
      check(d.transfer && !w.body.isEnabled(), 'missed the last step out')
      car.body.setLinvel(new T.Vector3(0, 0, 4).applyQuaternion(car.home.q), true)
      next(3)
      check(!d.car && !d.busy && w.grounded && w.body.isEnabled() && w.pos.distanceTo(at) < 1,
        'pulled back into the upright car after stepping onto the pavement')
      check(car.spec.axles.doors.every(door => !door.angle && !door.contact.isEnabled()), 'door left solid')
    }
    // A car balanced off the road can be upright and still stranded.
    // Also block all four escapes after the door has started to open.
    for (const i of [4, 7]) for (const pinned of [false, true]) {
      const { car, axles, d, w } = start(i, -1)
      tap()
      bot.transfer(true)
      next(16)
      const tyres = car.colliders.slice(-4)
      if (pinned) {
        tap()
        next(18)
        check(d.transfer?.path.door.angle && tyres.every(c => c.friction() > .4), 'no parking brake')
      } else {
        car.body.setTranslation(car.home.p.clone().add(new T.Vector3(0, .41, 0)), true)
        car.body.sleep()
      }
      const lamps = g.town.site.lamps.slice(0, pinned ? 4 : 2)
      for (const [j, lamp] of lamps.entries()) {
        const sign = j % 2 ? 1 : -1
        const z = j >= 2 ? sign * 2.36 : axles.truck && !pinned ? .95 : 0
        const pos = new T.Vector3(j < 2 ? sign * 1.49 : 0, 0, z).applyQuaternion(car.home.q).add(car.body.translation())
        lamp.stirred = true
        lamp.body.setTranslation(pos.setY(lamp.home.p.y), false)
      }
      next(2)
      if (pinned) {
        car.body.setLinvel(new T.Vector3(0, 0, 3.3).applyQuaternion(car.home.q), true)
        next(3)
        check(!d.busy && d.car === car && !w.body.isEnabled(), 'thrown into a post')
        check(tyres.every(c => c.friction() < .02) && axles.doors.every(door => !door.angle), 'brakes or door stuck')
      } else {
        check(!d.grounded && d.car === car, 'expected both axles off the road')
        tap()
        check(!d.busy && !d.car && w.body.isEnabled() && w.grounded, 'stranded off the road')
      }
      for (const lamp of lamps) lamp.reset()
      if (pinned) {
        next(5)
        input.press('KeyW')
        next(14)
        input.release('KeyW')
        check(w.vel.length() > 4, 'could not drive clear')
        tap()
        bot.transfer(false)
        check(!d.car && w.body.isEnabled(), 'could not get out after driving clear')
      }
    }
    for (const i of [4, 7]) for (const side of [-1, 1]) {
      const { car, d, w } = start(i, -1)
      const way = new T.Vector3(0, 0, -side).applyQuaternion(car.home.q)
      const at = car.home.p.clone().addScaledVector(way, -2.48)
      const floor = w.find(at.setY(at.y - .68), car.home.p.y)
      check(floor, 'no pavement at the bumper')
      w.start(floor, Math.atan2(way.x, way.z), false)
      g.rig.onFoot(w.pos, Math.atan2(way.x, -way.z))
      next(14)
      w.limp = [1, 0]
      check(d.nearby === car, 'no offer at the bumper')
      tap()
      bot.transfer(true)
      check(d.car === car, 'timed out walking round the bumper')
    }
    return 'Pause, moving windows, broken glass, cancellations, claim, blocked exits, parking brake, tilted cars, injured approaches'
  })
  console.log(hazards)
  const release = await page.evaluate(() => {
    const { game: g, input, camera, step, THREE: T } = clod
    const { start, next, tap } = visit
    const check = (ok, why) => { if (!ok) throw Error(why) }
    let longest = 0, fastest = 0
    for (const [index, hz, key] of [[4, 30, 'Space'], [4, 60, 'KeyF'], [4, 120, 'KeyC'], [7, 48, 'KeyA'], [7, 60, 'KeyS']]) {
      const { d, w, car } = start(index, -1)
      input.press('KeyC')
      next()
      bot.transfer(true)
      next(30)
      input.release('KeyC')
      check(!d.busy && d.car === car, 'holding C triggered an exit')
      const tick = () => step(1, 1 / hz, false)
      input.press('KeyC')
      tick()
      input.release('KeyC')
      const door = d.transfer?.path.door
      check(door?.side === -1, 'did not use driver side')
      let open = false, shut = 0, frame = 0
      const walking = key === 'KeyA' || key === 'KeyS'
      for (; d.busy && frame < hz * 4; frame++) {
        tick()
        open ||= !!door.angle
        if (open && !door.angle && !shut) {
          shut = frame + 1
          if (walking) input.press(key)
        }
      }
      check(shut && w.body.isEnabled() && g.doll.carryingLeft && !d.busy, 'missed release after ' + key)
      longest = Math.max(longest, (frame - shut) / hz)
      const from = w.pos.clone(), was = g.doll.bag.getWorldPosition(new T.Vector3())
      if (!walking) input.press(key)
      tick()
      if (!walking) input.release(key)
      if (key === 'KeyF') {
        check(!w.on && g.doll.carryingLeft, 'case jumped to right hand on dive')
        check(g.doll.bag.getWorldPosition(new T.Vector3()).distanceTo(was) < .38, 'case left wrist')
      } else if (key === 'KeyC') {
        check(d.transfer?.approaching, 'could not board during the handoff')
        bot.transfer(true)
        check(d.car === car && g.doll.slot, 'second entry lost the case')
      } else {
        const last = new T.Vector3()
        if (!walking) check(!w.grounded && w.vel.y > 0, 'jump lost after exit')
        for (let i = 0; i < hz * (walking ? .65 : 1.1); i++) {
          last.copy(camera.position)
          tick()
          fastest = Math.max(fastest, last.distanceTo(camera.position) * hz)
        }
        check(!g.doll.carryingLeft && g.doll.carrying && !d.busy, 'case handoff did not finish')
        if (walking) {
          input.release(key)
          check(from.distanceTo(w.pos) > 1.5, 'stuck after exit')
        }
      }
    }
    {
      const { d, axles, car, w } = start(7, -1)
      const cone = g.physics.things.find(t => t.name === 'Traffic cone')
      // Low enough to miss the door, but in the path of the van step.
      const at = new T.Vector3(-1.16, -.42, .46).applyQuaternion(car.home.q).add(car.home.p)
      cone.body.setTranslation(at, false)
      cone.body.sleep()
      next(2)
      tap()
      check(d.blocked && !d.busy && w.body.isEnabled() && axles.doors.every(d => !d.step.visible), 'step through cone')
      cone.reset()
      next(3)
      g.doll.carrying = false
      for (const enter of [true, false]) {
        tap()
        check(d.transfer && !d.transfer.path.carrying, 'unexpected case at latch')
        bot.transfer(enter)
        check(!g.doll.carrying && !g.doll.slot && !g.doll.grasp.visible, 'lost case reappeared')
      }
    }
    return { longest, fastest }
  })
  console.log('Post-latch control delay (s), peak camera speed (m/s)', release)
  assert.ok(release.longest <= .3 && release.fastest < 18)
  await page.evaluate(() => {
    const { game, camera, THREE } = clod
    const { start, next, tap } = visit
    const { d, w } = start(4, -1)
    tap()
    bot.transfer(true)
    next(75)
    tap()
    if (!d.transfer?.leaving) throw Error('no exit')
    const crowd = game.town.site.crowd, look = { ...crowd.figures[0].look, wide: 1 }
    const first = crowd.figures.length
    const beside = crowd.add(look), blocking = crowd.add(look), right = new THREE.Vector3()
    beside.shown = blocking.shown = true
    // Both cross the line of sight. One moves a metre aside while Gary
    // pulls the door shut. Follow the camera as it swings back behind him.
    const frame = x => {
      blocking.p.lerpVectors(camera.position, w.pos, .65)
      beside.p.copy(blocking.p).addScaledVector(right.setFromMatrixColumn(camera.matrixWorld, 0), x)
      next()
    }
    try {
      for (let i = 0; d.transfer && i < 200; i++) frame(d.transfer.progress < .3 ? 1 : 0)
      if (d.transfer || d.car || beside.opacity > .12) throw Error('lost the closing door behind a pedestrian')
      for (let i = 0; i < 40; i++) frame(1)
      if (beside.opacity !== 1 || blocking.opacity > .12) throw Error('wrong pedestrian faded after the exit')
    } finally {
      crowd.figures.splice(first, 2)
    }
  })
  assert.deepEqual(errors, [])
} finally { await browser.close() }
