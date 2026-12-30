// Controls, case and camera as the door shuts. Uses the same parked cars as boarding.mjs.
import assert from 'node:assert/strict'

export async function afterLatch(page) {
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
      for (let n = 0; !d.busy && n < hz * .5; ++n) tick()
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
        check(d.intent.pending && !d.busy, 'missed first tap during the handoff')
        tap('KeyC')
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
}
