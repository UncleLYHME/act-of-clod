// Walk on, slam the brass valve, ride all the way around and walk out.
// Interrupt it on the deck, in the air, at the crossing and in a wreck.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 900, height: 504 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, camera, THREE: T } = clod
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key) }
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(9)
    const { town, walker: w } = g, r = town.railway, { run, van, loco } = r
    const { body: t } = van, body = t.body, { x, z } = t.home.p
    const wheel = loco.body.spec.object.children.find(o => Math.abs(o.position.z + 1.074) < .001)
    const sounds = [], tickets = []
    const say = town.site.events.reward, play = g.sound.play.bind(g.sound)
    town.site.events.reward = (reason, value) => {
      if (reason === 'Return ticket') tickets.push(value)
      say(reason, value)
    }
    g.sound.play = (id, cue) => {
      if (['steam', 'chuff', 'drains'].includes(id)) sounds.push(id)
      play(id, cue)
    }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, run, p: w.pos, feet: w.floor?.name, riding: r.aboard,
        relative: van.relative(w.pos), dist: r.distance, lens: camera.position, sounds: sounds.length, tickets }))
    }
    const gate = shut => {
      for (const end of [-.291, .291]) {
        const p = new T.Vector3(.866, .413, end).applyQuaternion(body.rotation()).add(body.translation())
        need(t.colliders.some(c => c.containsPoint(p)) === shut, 'door collider disagrees with gate')
      }
    }
    const place = (px, py, shift = 0) => {
      g.stroll(new T.Vector3(px, py, z + shift), Math.PI / 2, false, () => {})
      wait(33)
    }
    const board = (shift = 0) => {
      place(x - 6.34, .1, shift)
      need(r.hint(w.pos)?.includes('Walk aboard'), 'platform instructions')
      input.press('KeyW')
      const lens = camera.position.clone()
      for (let i = 0; i < hz * 3 && w.pos.x < x + .08; ++i) {
        wait()
        need(g.rig.reveal === 1 && lens.distanceTo(camera.position) < 14 / hz, 'ducked under the canopy')
        lens.copy(camera.position)
      }
      input.release('KeyW')
      wait(17)
      need(w.floor === t && w.grounded && van.clear(w.pos) && run.phase === 'ready' && r.hint(w.pos).includes('whistle'), 'missed van')
      gate(false)
    }
    const start = () => {
      need(g.moment.ride?.action === 'Whistle', 'no control at the whistle')
      tap('KeyQ')
      wait(Math.round(hz * .267))
      need(run.phase === 'closing' && van.button.position.x < -.606, 'whistle did not move')
    }
    board(-.15)
    wait(17)
    const watching = camera.quaternion.clone()
    const nudge = .007 / (.0022 * input.sensitivity)
    input.look(nudge, nudge)
    wait(30)
    need(watching.angleTo(camera.quaternion) < .05, 'small nudge levelled the view')
    start()
    input.press('KeyS')
    for (let i = 0; i < 42; i++) {
      wait()
      need(w.pos.y >= t.home.p.y + .86, 'sank in the gap between the van and the platform')
    }
    input.release('KeyS')
    wait(54)
    need(run.phase === 'ready' && !run.gate && !run.distance && w.pos.x < x - 1.25, 'pinned on exit')
    gate(false)
    board()
    sounds.length = 0
    const from = van.relative(w.pos).clone(), eye = camera.position.clone()
    let drift = 0, shift = 0, frames = 0
    start()
    for (let n = 0; n < 1910 && run.phase !== 'ready'; n++) {
      wait()
      if (run.phase === 'rolling') {
        shift = Math.max(shift, eye.distanceTo(camera.position))
        drift = Math.max(drift, van.relative(w.pos).distanceTo(from))
        need(r.aboard && w.grounded && w.floor === t && drift < .034, 'lost passenger')
        need(g.rig.reveal > .99 && g.rig.dist > 3.1, 'camera in carriage')
        if (!(frames++ % 81)) {
          gate(true)
          need(Math.abs(wheel.rotation.x * .32 - run.distance) < .001, 'wheel slip')
        }
      }
      eye.copy(camera.position)
    }
    need(frames > 1500 && shift < .514 && run.phase === 'ready' && Math.abs(run.distance - 142.658) < .001, 'short trip or camera cut ' + [frames, shift])
    need(tickets.join() === '2250' && sounds[0] === 'steam' && sounds[1] === 'drains', 'ticket or whistle')
    const beats = sounds.filter(s => s === 'chuff').length
    need(beats === Math.floor(run.distance / (.16 * Math.PI)), 'stroke count ' + beats)
    gate(false)
    need(g.moment.ride?.exit === 'S', 'platform is behind the rider')
    const arrival = w.pos.clone()
    wait(336)
    const idle = w.pos.distanceTo(arrival)
    need(idle < .002 && ![loco, van, r.coach].some(t => t.body.before.length()), 'drifting after arrival ' + idle)

    // Second trip without resetting the world. Neither the wheel phase
    // nor the fare counter should go back to zero.
    const previous = wheel.rotation.x
    hz = 30
    start()
    wait(44)
    need(run.phase === 'rolling' && wheel.rotation.x > previous && wheel.rotation.x - previous < 1.36, 'phase reset')
    wait(92)
    tap('Space')
    wait(12)
    need(w.pos.y > 2.52 && !w.grounded, 'jump did not clear the rail')
    wait(27)
    need(w.grounded && w.floor === t && r.aboard, 'lost deck on landing')
    input.look(.31 / (.0022 * input.sensitivity), 0)
    wait()
    const chosen = g.rig.yaw
    wait(141)
    need(Math.abs(g.rig.yaw - chosen) < .002 && run.distance > 39, 'look taken over')
    wait(530)
    need(run.phase === 'ready' && tickets.length === 1 && w.floor === t, 'second ticket')
    gate(false)
    hz = 60
    g.rig.yaw = -Math.PI / 2
    wait(36)
    input.press('KeyW')
    wait(116)
    input.release('KeyW')
    wait(25)
    need(w.pos.x < x - 5.17 && w.grounded, 'could not leave')

    // Park a real car athwart the track before starting the train.
    town.reset()
    board()
    const car = town.parked[0]
    const leave = (at, where) => {
      car.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2), true)
      car.body.setTranslation(new T.Vector3(at, .813, where), true)
      car.body.setLinvel(new T.Vector3(), true)
      car.body.setAngvel(new T.Vector3(), true)
    }
    leave(x, 67.4)
    start()
    wait(338)
    need(run.waiting && run.distance > 4 && run.distance < 6.3 && loco.body.state === 'home', 'train drove through parked car')
    const stopped = run.distance
    wait(68)
    need(run.distance === stopped && !run.speed && r.hint(w.pos).includes('clear'), 'crept forward')
    leave(x + 9.14, 67.4)
    wait(139)
    need(!run.waiting && run.distance > stopped + 4 && r.aboard, 'did not resume')
    // A late obstruction can demand a shorter stop.
    const before = run.distance
    leave(x, 62.35)
    wait(44)
    need(run.waiting && !run.speed && run.distance < before + 1.5 && loco.body.state === 'home', 'missed late obstruction')
    r.coach.body.loosen()
    wait(75)
    need(run.phase === 'halted' && !run.gate && !loco.body.before.length() && t.state === 'home', 'did not halt')
    gate(false)
    town.reset()
    wait(9)
    need(!run.distance && !wheel.rotation.x && r.coach.body.state === 'home', 'reset after wreck')
    gate(false)

    // Calm camera, leaving over a low wall and recovery after a dive.
    hz = 120
    place(x + .14, .57)
    g.rig.calm = true
    start()
    wait(368)
    need(w.floor === t && run.phase === 'rolling' && Math.abs(g.rig.yaw - Math.PI / 2) < .002 && !g.rig.shoulder.railway, 'calm pan')
    g.rig.calm = false
    hz = 60
    town.reset()
    place(x + .14, .57)
    tap('KeyQ')
    // Clear the new crossing post before jumping into the field.
    wait(238)
    input.press('KeyD')
    wait(160)
    input.release('KeyD')
    need(w.floor === t && r.aboard, 'ran through guard')
    input.press('KeyW')
    tap('Space')
    wait(88)
    input.release('KeyW')
    need(w.grounded && w.pos.x > x + 3 && w.pos.z < 55 && !r.aboard && g.rig.reveal > .99, 'missed running jump')
    town.reset()
    place(x + .14, .57)
    tap('KeyQ')
    wait(395)
    tap('KeyF')
    const p = new T.Vector3()
    let closest = 100
    for (let i = 0; i < 447; ++i) {
      wait()
      if (i === 6) need(!g.state.fling.foot, 'dive ignored')
      closest = Math.min(closest, camera.position.distanceTo(g.ragdoll.position(p)))
    }
    need(closest > 2 && g.state.fling.foot && w.grounded, 'dive recovery ' + closest)
    // A passenger on the edge of the platform should not be told
    // to keep waiting when it is *them* the train is waiting for.
    const send = () => {
      town.reset()
      place(x + .14, .57)
      tap('KeyQ')
      wait(334)
      need(run.phase === 'rolling', 'departure')
    }
    send()
    place(x - 1.167, .61)
    wait(1350)
    need(run.waiting && r.hint(w.pos)?.includes('Step back'), 'waiting on platform edge')
    input.press('KeyS')
    wait(35)
    input.release('KeyS')
    wait(286)
    need(run.phase === 'ready' && tickets.length === 1, 'off the train on return')

    // A pedestrian who falls over is still an obstruction.
    send()
    g.stroll(new T.Vector3(70.82, .1, 68), Math.PI, false, () => {})
    wait(687)
    need(run.waiting && !run.speed, 'did not stop for walker')
    const hold = run.distance
    g.state.fling.flatten()
    wait(36)
    need(!g.state.fling.foot && run.distance === hold && run.waiting, 'drove into fallen walker')

    // Nana can jump higher than the roof of the adjoining coach.
    bot.clean()
    bot.seat('nana')
    g.play('roam')
    wait(9)
    send()
    const initial = van.relative(w.pos).clone()
    tap('Space')
    wait(31)
    const peak = w.pos.y
    need(peak > 3.51 && r.aboard && r.carrier(w.pos) === van, 'high jumper dropped')
    wait(57)
    need(w.grounded && w.floor === t && r.aboard && van.relative(w.pos).distanceTo(initial) < .017, 'high jumper shifted')
    // Getting to one's feet again restores the deck, not the ticket.
    send()
    g.state.fling.flatten()
    wait(441)
    need(g.state.fling.foot && w.grounded && w.floor === t && !r.aboard, 'no recovery on moving deck')
    const back = van.relative(w.pos).clone()
    tap('Space')
    wait(31)
    need(w.pos.y > 3.51 && r.carrier(w.pos) === van, 'lost recovered high jumper')
    wait(55)
    const slip = van.relative(w.pos).distanceTo(back)
    need(w.grounded && w.floor === t && !r.aboard && slip < .015, 'drift after recovery ' + slip)
    town.reset()
    return { frames, tickets, beats, drift, shift, stopped, closest, idle, peak, slip }
  })
  assert.deepEqual(errors, [])
  console.log('PASS Garden Halt', result)
} finally {
  await browser.close()
}
