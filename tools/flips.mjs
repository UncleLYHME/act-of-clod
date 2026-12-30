// Measure the doll, including the sign of a turn. A counter alone can pass
// even if the person just hangs upright for another second.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const result = await page.evaluate(hz => {
    const { game: g, input, step, THREE: T, camera } = clod
    const { walker: w, ragdoll: { limbs } } = g
    const tick = (n = 1) => step(n, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key) }
    const need = (ok, why) => { if (!ok) throw Error(why + ' at ' + w.pos.toArray().map(x => x.toFixed(2))) }
    const start = () => {
      bot.clean()
      g.play('single')
      // Isolate contact with a flat pavement from a passing vehicle.
      g.town.life.traffic.most = 0
      for (const d of g.town.life.traffic.drivers) d.car.leave()
      for (const c of g.town.parked) if (c.home.p.z > 30) c.remove()
      tick(3)
      tap('KeyE')
      tick(Math.ceil(hz * .46))
      need(w.grounded && g.guide.roof, 'did not leave the sling')
    }
    const hud = () => document.querySelector('.hud').innerText
    const up = () => new T.Vector3(0, 1, 0).applyQuaternion(limbs.pelvis.body.rotation())
    const head = () => limbs.head.body.translation().y - limbs.pelvis.body.translation().y
    const jump = (kind, runUp = 0) => {
      start()
      g.rig.calm = kind === 'calm'
      if (runUp) {
        if (kind === 'sprint') input.press('ShiftLeft')
        input.press('KeyW')
        tick(Math.round(hz * runUp))
      }
      const f = g.state.fling, origin = w.pos.clone(), eye = camera.position.clone()
      const ahead = new T.Vector3(0, 0, 1).applyQuaternion(limbs.pelvis.body.rotation())
      let peak = 0, landing = 0, flipped = 0, roll = 0, sense = 0, speed = 0, rollStart = 0, cameraSpeed = 0
      let low = Infinity, high = -Infinity, rise = 0, last = 0, visible = 1, pan = 0
      let checkedDescent = false
      const view = camera.quaternion.clone()
      if (kind === 'held') input.press('Space')
      else tap('Space')
      for (let i = 0; i < hz * (runUp ? 3.25 : 1.55); i++) {
        if (i === Math.round(.16 * hz) && ['front', 'back', 'coast', 'double', 'calm', 'sprint'].includes(kind)) {
          if (!runUp) need(hud().includes('Backflip') && !hud().includes('Face EXIT'), 'stair directions at takeoff')
          if (kind === 'back') input.press('KeyS')
          tap('Space')
        }
        if (kind === 'back' && i === Math.round(.16 * hz) + 1) input.release('KeyS')
        if (kind === 'late' && i === Math.round(.58 * hz)) tap('Space')
        if (kind === 'coast' && i === Math.round(.7 * hz)) input.release('KeyW')
        if (kind === 'double' && i === Math.round(.9 * hz)) tap('Space')
        if (kind === 'sprint' && i === Math.round(2.32 * hz)) { input.release('ShiftLeft'); input.release('KeyW') }
        tick()
        if (!f.foot) {
          input.release('KeyW')
          return { kind, fell: true, at: w.pos.y, flipped }
        }
        const axis = up()
        visible = Math.min(g.rig.reveal, visible)
        cameraSpeed = Math.max(cameraSpeed, eye.distanceTo(camera.position) * hz)
        pan = Math.max(pan, view.angleTo(camera.quaternion) * hz)
        view.copy(camera.quaternion)
        if (!sense && Math.abs(axis.dot(ahead)) > .42) sense = Math.sign(axis.dot(ahead))
        if (!w.grounded) {
          if (w.vel.y > 0 && last <= 0) rise++
          last = w.vel.y
          speed = Math.max(-w.vel.y, speed)
          if (!checkedDescent && w.vel.y < -12) {
            need(!hud().includes('Jump') && !hud().includes('Flip'), 'offered a jump before landing')
            checkedDescent = true
          }
          peak = Math.max(peak, w.pos.y - origin.y)
          if (axis.y < -.8 && head() < 0) flipped++
        } else if (rise) {
          if (!landing) { landing = (i + 1) / hz; rollStart = w.pos.z }
          if (axis.y < -.6) roll++
          low = Math.min(low, limbs.head.body.translation().y - w.pos.y + .88)
          high = Math.max(high, limbs.head.body.translation().y - w.pos.y + .88)
        }
        eye.copy(camera.position)
      }
      input.release('KeyW')
      input.release('Space')
      need(w.grounded && head() > .68 && !w.recovering, kind + ' did not finish upright')
      return { kind, peak, landing, flipped, sense, rise, roll, travel: rollStart - w.pos.z, low, high, speed, cameraSpeed, pan, visible }
    }
    const plain = jump('held'), front = jump('front'), back = jump('back')
    need(!plain.flipped && !plain.roll && plain.rise === 1, 'holding jump started a flip')
    for (const trial of [front, back]) {
      need(trial.flipped && trial.sense === (trial === front ? 1 : -1), trial.kind + ' did not turn ' + JSON.stringify(trial))
      need(Math.abs(plain.peak - trial.peak) < .025 && trial.rise === 1 && trial.landing === plain.landing, 'extra lift')
      need(!trial.roll && trial.cameraSpeed < 14, 'standing jump moved the camera too fast')
    }
    const late = jump('late')
    need(!late.flipped && !late.fell && late.rise === 1, 'late tap spun into the pavement')
    const drop = jump('front', .39)
    need(drop.flipped && drop.roll && drop.travel > 1.6 && !drop.fell && drop.speed > 19, 'missed rooftop roll ' + JSON.stringify(drop))
    need(drop.low > .22 && drop.high > 1.55, 'head clipped the road or stayed tucked')
    need(drop.visible > .98 && drop.cameraSpeed < 25 && drop.pan < 5, 'lost sight of the landing ' + JSON.stringify(drop))
    const again = jump('double', .68)
    need(again.flipped > drop.flipped && again.roll && !again.fell && again.landing === drop.landing, 'second turn or roll failed ' + JSON.stringify(again))
    const coast = jump('coast', .39)
    need(coast.roll && coast.travel > 1 && !coast.fell, 'lost all forward momentum with no input ' + JSON.stringify(coast))
    const sprint = jump('sprint', .25)
    need(sprint.roll && sprint.travel > 2 && !sprint.fell, 'sprint hit the road like a wall ' + JSON.stringify(sprint))
    const calm = jump('calm', .39)
    need(calm.roll && calm.visible > .9 && calm.cameraSpeed < 26 && calm.pan < 5, 'abrupt camera in calm mode ' + JSON.stringify(calm))
    const miss = jump('single', .39)
    need(miss.fell && miss.at > 5, 'ordinary fall lost its ragdoll')
    // Both a short landing on the windowsill and a full sprint into the
    // brickwork should hand the turning body to physics.
    const crash = wall => {
      start()
      w.start(wall ? new T.Vector3(0, .12, 41.4) : new T.Vector3(2.7, .12, 44.2), 0, false)
      g.rig.onFoot(w.pos, Math.PI)
      tick(Math.round(hz * .25))
      input.press('KeyW')
      if (wall) input.press('ShiftLeft')
      tick(Math.round(hz * (wall ? .25 : .15)))
      tap('Space')
      tick(Math.round(hz * .13))
      tap('Space')
      const f = g.state.fling
      let inverted = false
      for (let j = 0; j < hz && f.foot; j++) {
        tick()
        if (up().y < -.8) inverted = true
      }
      input.release('KeyW')
      input.release('ShiftLeft')
      const spin = limbs.pelvis.body.angvel().x
      // A 30 Hz frame includes four physics steps. The collision may
      // already have reversed the spin by the first loose frame.
      need(inverted && !f.foot && Math.abs(spin) > 2 && w.pos.y > 1.5, (wall ? 'wall' : 'sill') + ' lost spin ' + spin)
      return spin
    }
    return { hz, plain, front, back, late, drop, again, coast, sprint, calm, miss, sill: crash(false), wall: crash(true) }
  }, Number(process.argv[2] ?? 60))
  console.log(JSON.stringify(result))
  assert.deepEqual(errors, [])
} finally { await browser.close() }
