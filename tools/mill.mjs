// Follow the crossing to the mill, operate the grain gate with a palm
// and check it can only earn once. All distances are in metres.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 832, height: 468 })
try {
  const checks = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const { town, walker: w } = g, { grist, sails, yards } = town.districts
    const tap = () => { input.press('KeyQ'); input.release('KeyQ') }
    const report = []
    for (const hz of [30, 60, 120]) {
      bot.clean()
      const wait = (time = 1 / hz) => step(Math.ceil(hz * time), 1 / hz, false)
      g.setting({ time: 'day', weather: 'clear' })
      g.play('roam')
      wait(.25)
      const at = (x, z, yaw) => {
        g.stroll(new T.Vector3(x, .084, z), yaw, false, () => {})
        wait(.59)
        return g.state.fling
      }
      const check = (ok, message) => {
        if (!ok) throw Error(message + ' ' + JSON.stringify({ hz, p: w.pos, phase: grist.time, cap: grist.control.cap.position, load: grist.load }))
      }
      const gate = grist.control, { cap } = gate
      const run = at(-53, -140.11, Math.PI)
      const home = cap.position.z
      check(grist.load === 0 && grist.wheel.rotation.y === 0 && home === .142, 'stale gate')
      input.press('KeyW')
      for (let i = 0; i < 4 * hz; i++) {
        wait()
        if (w.pos.z > -130.57) break
      }
      input.release('KeyW')
      wait(.36)
      check(g.rig.reveal === 0 && town.indoors(w.pos) && gate.distance(w.pos) < .61, 'missed north door')
      tap()
      wait(.12)
      check(cap.position.z === home && grist.load === 0, 'pressed during windup')
      wait(.1)
      check(cap.position.z < home - .022 && grist.load > 0, 'hand failed to press gate')
      const angle = sails.angle
      wait(.499)
      tap()
      wait(1.32)
      check(grist.load > .9 && grist.wheel.rotation.y > 4 && grist.heap.position.y > .56 &&
        cap.position.z === home && sails.angle > angle + .266 && !run.marks.has('grist'), 'mill failed to run')
      wait(1.77)
      check(grist.load === 0 && run.marks.has('grist') && run.claim.total === 850, 'wrong pay')
      const last = grist.wheel.rotation.y
      tap()
      wait(3.95)
      check(grist.wheel.rotation.y > last + 4 && run.claim.total === 850, 'repeat batch ' + [last, grist.wheel.rotation.y, run.claim.total])
      at(-53, -127.61, 0)
      tap()
      wait(.73)
      check(grist.load === 0, 'pressed through the stones')
      const stalk = yards.crop[0]
      check(town.meadow.brushing(stalk.x, stalk.z) && town.meadow.mow(stalk.x, stalk.z, 0) > 0, 'cannot cut wheat')
      const path = [-53, -129]
      check(!town.meadow.brushing(...path), 'stems inside')
      // A reset during the cycle must cancel both flour and payment.
      at(-53, -130.56, Math.PI)
      tap()
      wait(.22)
      check(grist.load > 0, 'nothing to interrupt')
      town.reset()
      wait(3.2)
      check(!g.state.fling.marks.has('grist') && grist.load === 0 && grist.wheel.rotation.y === 0 && cap.position.z === home &&
        town.meadow.clippings === 0 && town.meadow.brushing(stalk.x, stalk.z), 'restart left work pending')
      report.push({ hz, wheat: yards.crop.length, payout: run.claim.total })
    }
    return report
  })
  assert.deepEqual(errors, [])
  console.log('Mill approach, palm, drive, pay and interrupted reset', checks)
} finally {
  await browser.close()
}
