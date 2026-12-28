// Approach, mow a corner and back up. Track both meshes through the
// reach and the release, even when still holding the movement keys.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 876, height: 516 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, input, step, THREE: T, camera } = clod
    const { town, walker: w, doll } = g
    const rigs = town.gardens.mowers.filter(m => m.forwardDrive)
    const tap = key => { input.press(key); input.release(key) }
    const p = new T.Vector3(), center = p.clone(), previous = p.clone(), parent = new T.Matrix4(), mat = parent.clone()
    const timer = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (cue, o) => { if (cue === 'putter') timer.push(o.at.x); play(cue, o) }
    let hz, m, body, arm, held = 0, closest = Infinity, worst = 0, stepSize = 0, pan = 0
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, held, p: w.pos, mower: body.translation(), grip: arm.grip, closest, worst }))
    }
    const wait = n => step(Math.round(n * hz), 1 / hz, false)
    const start = (rig, dx = 0, dz = 1.58, heading = 0) => {
      g.play('roam')
      wait(.16)
      m = rig
      body = m.mower.body
      const { x, z } = m.mower.home.p
      g.stroll(new T.Vector3(x + dx, .055, z + dz), heading, false, () => {})
      wait(.43)
      arm = g.state.fling.foot.mowing
      timer.length = 0
      previous.copy(w.pos)
    }
    const last = new T.Quaternion()
    function follow(seconds) {
      last.copy(camera.quaternion)
      for (let frame = 0; frame < Math.round(seconds * hz); frame++) {
        step(1, 1 / hz, false)
        stepSize = Math.max(stepSize, w.pos.distanceTo(previous) * hz)
        pan = Math.max(pan, last.angleTo(camera.quaternion) * hz)
        previous.copy(w.pos)
        last.copy(camera.quaternion)
        if (!arm.grip) continue
        if (arm.grip === 1) held++
        doll.root.updateMatrixWorld(true)
        parent.makeRotationFromQuaternion(m.root.quaternion).setPosition(m.root.position).invert()
        center.set(0, .139, 0).applyQuaternion(m.bail.quaternion).add(m.bail.position)
        for (const hand of [doll.hands.L, doll.hands.R]) {
          if (hand === doll.hands.R && doll.carrying) continue
          need(hand.visible, 'missing hand')
          mat.copy(parent).multiply(hand.matrixWorld)
          if (arm.grip === 1) {
            p.setFromMatrixPosition(mat)
            worst = Math.max(worst, Math.hypot(Math.abs(p.x) - .148, p.y - .813, p.z - .995))
            need(worst < .005 && hand.bend === 1, 'slipped off the grip')
          }
          if (arm.grip === 1 && frame % 8) continue
          const v = hand.geometry.getAttribute('position')
          for (let j = 0; j < v.count; j++) {
            p.fromBufferAttribute(v, j).applyMatrix4(mat)
            if (Math.abs(p.x) < .278) closest = Math.min(closest, Math.hypot(p.y - .816, p.z - 1.007) - .0235)
            if (Math.abs(p.x) < .24) closest = Math.min(closest, Math.hypot(p.y - center.y, p.z - center.z) - .008)
          }
          need(closest > -.001, 'finger through the grip')
        }
      }
    }
    const distances = []
    for (hz of [30, 60, 120]) {
      g.setting({ time: 'day', weather: hz === 60 ? 'rain' : hz === 120 ? 'snow' : 'clear' })
      start(rigs[hz === 60 ? 1 : 0], hz === 60 ? -.54 : .38, 2.08, hz === 120 ? 2.72 : -.52)
      doll.carrying = hz === 60
      need(arm.action === 'Mow' && g.moment.car === 'Mow', 'missing prompt')
      tap('KeyC')
      follow(.28)
      need(!timer.length && !m.rev, 'motor started without a grip')
      follow(.83)
      need(arm.grip === 1 && g.moment.car === 'Let go' && arm.revs && m.rev && timer.length === 1, 'no ignition')
      input.press('KeyW')
      follow(1.35)
      const run = m.mower.home.p.z - body.translation().z
      distances.push(run)
      need(run > 2.3 && run < 2.8, 'forward')
      input.press('KeyD')
      follow(1.16)
      input.release('KeyD')
      input.release('KeyW')
      follow(.4)
      const { x } = body.translation()
      need(x > m.mower.home.p.x + 1 && Math.abs(m.wheels[0].rotation.x - m.wheels[2].rotation.x) > 5, 'not steering')
      input.press('KeyS')
      follow(.87)
      input.release('KeyS')
      need(body.translation().x < x - .79, 'reverse')
      tap('KeyQ')
      input.press('KeyW')
      follow(.53)
      need(timer.length === 1 && arm.grip === 1 && !g.state.fling.foot.smack.reach, 'working hand slapped again')
      tap('KeyC')
      follow(.79)
      input.release('KeyW')
      need(!arm.busy && !m.rev && !arm.revs && !m.mower.knocked && m.root.quaternion.x ** 2 + m.root.quaternion.z ** 2 < .002, 'let go tipped the mower')
      wait(.2)
      tap('KeyC')
      wait(.7)
      need(arm.grip === 1, 'second start')
      tap('Space')
      wait(.17)
      need(!w.grounded && !arm.busy && !arm.revs, 'jump held the handle')
      wait(.44)
      need(!m.rev, 'motor outlived the operator')
    }
    need(Math.max(...distances) - Math.min(...distances) < .08 && stepSize < 4.3 && pan < 6, 'frame dependent')
    hz = 60
    start(rigs[0], 0, -1.6, Math.PI)
    tap('KeyC')
    wait(.7)
    need(!arm.action && !m.rev && !arm.busy, 'reached over a running blade')
    start(rigs[0])
    const { x, z } = m.mower.home.p
    town.site.add({ name: 'Test wall', cover: 'hazard', value: 0, at: [x, 1, z - 2.2], nature: 'fixed',
      shapes: [{ kind: 'box', half: [3, 1, .12] }] })
    tap('KeyC')
    wait(.64)
    input.press('KeyW')
    wait(2)
    input.release('KeyW')
    need(body.translation().z > z - 1.71 && w.pos.z > z - 1 && !m.mower.knocked, 'ploughed through the wall')
    g.play('roam')
    wait(.32)
    need(!m.rev && m.bail.rotation.x === .125 && !m.mower.displaced && !g.state.fling.foot.mowing.busy, 'restart')
    town.site.add({ name: 'Behind the operator', cover: 'hazard', value: 0, at: [x, 2, z + 2.91], nature: 'fixed',
      shapes: [{ kind: 'box', half: [5, 2, .12] }] })
    start(rigs[0])
    doll.carrying = false
    tap('KeyC')
    wait(1)
    const sleeves = doll.limbs.filter(l => l.upper.startsWith('arm'))
    need(!doll.opacity && arm.grip === 1 && sleeves.length === 2, 'no eye-level grip')
    for (const l of sleeves) {
      const hand = doll.hands[l.upper.at(-1)]
      need(camera.layers.test(l.limb.mesh.layers) && camera.layers.test(hand.layers), 'floating hand at eye level')
      hand.getWorldPosition(p).project(camera)
      need(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1, 'grip out of frame')
    }
    input.press('KeyW')
    wait(.15)
    tap('KeyC')
    wait(.083)
    const from = w.pos.z
    tap('Space')
    wait(.34)
    input.release('KeyW')
    // Shins can meet the bar during takeoff. Measure travel across
    // the jump, not the instantaneous velocity during that collision.
    need(!arm.busy && !w.grounded && w.wish.z < -.9 && w.pos.z < from - .17, 'still braking through a jump')
    return { held, distances, worst, closest, stepSize, pan }
  })
  assert.deepEqual(errors, [])
  assert.ok(result.held > 400)
  console.log('Mowing at 30, 60 and 120 Hz', result)
} finally { await browser.close() }
