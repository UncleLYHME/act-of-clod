// Test each roadside plunger and both incoming lanes, then put a
// pedestrian and a parked car under the arm as the train sets off.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 864, height: 486 })
try {
  const report = await page.evaluate(() => {
    bot.clean()
    const { game: g, input, camera, step, THREE: T } = clod
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key) }
    g.setting({ time: 'night', weather: 'clear' })
    g.play('roam')
    wait(9)
    const { town, walker: w } = g, r = town.railway, { run, signals } = r
    const [near, far] = signals.crossings, [west, east] = near.arms, car = town.parked[0]
    const heard = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (id, opt) => { if (id === 'crossing') heard.push(town.site.time); play(id, opt) }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({
        hz, p: w.pos, run, gates: signals.crossings.map(c => [c.closed, ...c.arms.map(b => [b.working, b.signal, b.angle, b.obstructed()])]),
        car: car.body.translation(), heard: heard.length,
      }))
    }
    const at = (p, yaw) => {
      g.stroll(p, yaw, false, () => {})
      wait(31)
    }
    const point = (a, x, y, z) => new T.Vector3(x, y, z).applyQuaternion(a.post.home.q).add(a.post.home.p)
    const collider = (a, closed) => {
      const c = a.post.colliders.at(-1)
      for (const d of [.67, 1.99, 3.17]) {
        const p = point(a, .222 + d, 1.071, .134)
        const q = point(a, .222 + .036 * d, 1.071 + d, .134)
        need(c.containsPoint(p) === closed && c.containsPoint(q) !== closed, 'pole and collider disagree')
      }
    }
    const press = a => {
      at(point(a, -.051, .1, .94), a.post.home.q.y < 0 ? Math.PI / 2 : -Math.PI / 2)
      need(r.hint(w.pos)?.includes('test'), 'missing prompt')
      tap('KeyQ')
      wait(Math.round(.267 * hz))
      need(a.signal === 0 && a.button.position.z < .278 && heard.length === 1, 'no amber')
    }
    const times = []
    for (const c of [near, far]) for (const a of c.arms) {
      hz = [30, 60, 120, 60][times.length]
      heard.length = 0
      for (const arm of c.arms) collider(arm, false)
      press(a)
      let last = 0, low = 0, high = 0
      const lights = new Set()
      for (let i = 0; i < Math.ceil(6.27 * hz); ++i) {
        wait()
        const left = c.arms[0]
        need(left.signal === c.arms[1].signal && Math.abs(last - c.closed) < 1 / hz, 'unsynchronised arms')
        last = c.closed
        lights.add(left.signal)
        if (last === 1 && !low) {
          low = i
          for (const arm of c.arms) collider(arm, true)
        }
        if (low && last === 0 && !high) high = i
        if (i % 12 === 0) for (const arm of c.arms) {
          const tip = new T.Vector3(3.21, 0, 0).applyQuaternion(arm.boom.quaternion).add(arm.boom.position)
          need(arm.post.colliders.at(-1).containsPoint(tip.applyQuaternion(arm.post.home.q).add(arm.post.home.p)), 'moving contact')
        }
      }
      need(!c.closed && a.signal < 0 && a.button.position.z === .288, 'incomplete reset')
      need(lights.size === 4 && low && high && heard.length >= 17 && heard.length <= 20, 'flash and sound timing')
      times.push([hz, +(low / hz).toFixed(3), +(high / hz).toFixed(3), heard.length])
    }
    hz = 60
    const summon = () => {
      const start = r.van.body.home.p
      at(new T.Vector3(start.x + .14, .57, start.z), Math.PI / 2)
      tap('KeyQ')
      wait(99)
      need(near.closed > .05 && near.closed < .34 && !far.closed, 'expected lowering')
    }
    summon()
    // Occupy only the end of the sweep, clear of the rails themselves.
    at(point(west, 1.4, .12, .134), -Math.PI / 2)
    wait(189)
    need(west.obstructed() && !near.closed && run.waiting && run.distance < 4, 'stood under pole')
    input.press('KeyW')
    wait(31)
    input.release('KeyW')
    wait(141)
    need(!run.waiting && near.closed === 1 && run.distance > 4, 'failed to restart')
    const drive = (x, z, speed) => {
      car.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2), true)
      car.body.setTranslation(new T.Vector3(x, .716, z), true)
      car.body.setLinvel(new T.Vector3(speed, 0, 0), true)
      car.body.setAngvel(new T.Vector3(), true)
    }
    town.reset()
    summon()
    const line = west.post.home.p.x
    drive(line - 1.456, 65.859, 0)
    wait(270)
    const stop = run.distance
    need(run.waiting && !near.closed && stop < 4 && !car.knocked, 'trapped car')
    drive(line - 4.141, 65.859, 0)
    wait(306)
    need(run.distance > 16 && !run.waiting && near.closed === 1 && west.working, 'did not clear parking lane')
    wait(147)
    need(!near.closed && !far.closed, 'late opening')
    wait(429)
    need(far.closed === 1 && !near.closed && run.distance < far.at, 'east crossing not protected')
    wait(282)
    need(!far.closed && far.arms.every(a => a.signal === -1), 'east crossing occupied after train')
    // Vault toward the verge, right into the post on the approach.
    // A second jump into open grass is checked in railway.mjs.
    town.reset()
    summon()
    wait(26)
    input.press('KeyD')
    wait(112)
    input.release('KeyD')
    input.press('KeyW')
    tap('Space')
    wait(88)
    input.release('KeyW')
    need(w.grounded && !r.aboard && w.pos.distanceTo(east.post.home.p) < 1.32 && w.pos.x < east.post.home.p.x &&
      camera.position.distanceTo(w.pos) > 3 && g.rig.reveal > .99, 'jumped through signal')
    const exits = []
    // A left-hand traffic test in world coordinates, independent of
    // the same local axes the arms use for their sweep and collider.
    for (const c of signals.crossings) for (const side of [-1, 1]) {
      town.reset()
      heard.length = 0
      const approach = c.arms[side < 0 ? 0 : 1], other = c.arms[side < 0 ? 1 : 0]
      const rail = (approach.post.home.p.x + other.post.home.p.x) / 2
      press(approach)
      wait(175)
      const gate = approach.post.colliders.at(-1)
      const stem = approach.post.home.p.x + side * .134
      const inLane = 67.4 + side * 1.534, outLane = 67.4 - side * 1.534
      need(gate.containsPoint(new T.Vector3(stem, 1.071, inLane)) &&
        !gate.containsPoint(new T.Vector3(stem, 1.071, outLane)), 'wrong side of road')
      drive(rail, outLane, side * 16)
      wait(26)
      const exit = side * (car.body.translation().x - rail)
      need(approach.working && other.working && exit > 4.65 && !car.knocked, 'blocked exit lane ' + exit)
      exits.push(+exit.toFixed(2))
      drive(stem + side * 3.78, inLane, -side * 17)
      wait(21)
      need(!approach.working && other.working, 'missed entry barrier')
    }
    town.reset()
    wait(8)
    for (const c of signals.crossings) for (const a of c.arms) {
      need(a.working && a.signal === -1, 'damaged signal did not reset')
      collider(a, false)
    }
    return { times, stop, exits }
  })
  assert.deepEqual(errors, [])
  console.log('PASS level crossings', report)
} finally {
  await browser.close()
}
