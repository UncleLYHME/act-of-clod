// Exercise the actual strike. Check the visible press, its refill,
// delayed credit and the market stock in both orientations.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 912, height: 513 })
try {
  for (const [width, height] of [[912, 513], [390, 844]]) {
    await page.setViewportSize({ width, height })
    const result = await page.evaluate(() => {
      const { game: g, input, step, camera, THREE: T } = clod
      const { town, physics, rig, walker } = g, { press } = town.districts
      const maker = town.districts.rounds.people.find(p => p.round.name === 'Juice maker').actor
      const { cap } = press.control, { ram, juice, flow, nut, crop } = press.parts
      const tap = () => { input.press('KeyQ'); input.release('KeyQ') }
      const report = []
      for (const hz of [30, 60, 120]) {
        bot.clean()
        const wait = seconds => step(Math.round(hz * seconds), 1 / hz, false)
        const at = (x, z, yaw = Math.PI / 2) => {
          g.stroll(new T.Vector3(x, .14, z), yaw, false, () => {})
          wait(.89)
          return g.state.fling
        }
        const check = (ok, reason) => {
          if (!ok) throw Error(reason + ' ' + JSON.stringify({ hz, at: walker.pos, t: press.time, cap: cap.position,
            ram: ram.position, juice: juice.position, score: g.state.fling.claim.total }))
        }
        g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
        g.play('roam')
        wait(.223)
        const run = at(-72.21, -81.915)
        check(!press.busy && !juice.visible && !flow.visible, 'previous batch')
        input.press('KeyW')
        wait(1.95)
        input.release('KeyW')
        wait(.93)
        check(press.control.distance(walker.pos) < .662 && rig.reveal === 0, 'could not walk up to PRESS')
        const yaw = rig.yaw
        tap()
        wait(.1)
        check(!press.busy && cap.position.z === .142, 'early press')
        wait(.13)
        check(press.busy && cap.position.z < .128, 'missed the cap')
        wait(.592)
        check(ram.position.y < -.064 && !flow.visible && !juice.visible, 'first turn')
        tap()
        wait(.872)
        const level = juice.position.y
        check(flow.visible && juice.visible && level > .089 && level < .26 && nut.rotation.y > 22, 'no flow')
        wait(.51)
        const pose = maker.fig.limbs
        check(maker.up && Math.max(Math.abs(pose.legL), Math.abs(pose.legR)) < .09 &&
          pose.kneeL + pose.kneeR < .08, 'attendant lifted both feet')
        camera.updateMatrixWorld()
        const p = new T.Vector3(-67.34, .442, -81.2).project(camera)
        check(p.z < 1 && Math.abs(p.x) < .768 && Math.abs(p.y) < .739 && Math.abs(rig.yaw - yaw) < .01,
          'lost the spout or changed heading ' + JSON.stringify(p))
        check(juice.position.y > level && ram.position.y < -.496 && !run.marks.has('pressed'), 'wrong stroke')
        wait(.9)
        check(run.marks.has('pressed') && run.claim.total === 725 && !flow.visible, 'pay')
        wait(1.082)
        check(crop.basket.children.every(a => !a.visible), 'pulp inflated again')
        wait(1.525)
        check(!press.busy && ram.position.y === 0 && crop.basket.children.every(a => a.visible) &&
          juice.position.y > .36, 'did not reload')
        tap()
        wait(5.87)
        check(run.claim.total === 725 && !press.busy, 'repeat order')
        at(-68.811, -74.155)
        const oranges = physics.things.filter(t => t.name === 'Loose oranges')
        const box = physics.things.find(t => t.name === 'Oranges crate')
        check(oranges.length === 4 && oranges.every(t => t.state === 'gone') && !box.knocked, 'fruit escaped')
        tap()
        wait(.654)
        check(box.knocked && oranges.every(t => t.state !== 'gone' && t.body.isDynamic()), 'failed to spill')
        const interrupted = at(-67.97, -81.918)
        tap()
        wait(.81)
        check(press.busy, 'nothing to interrupt')
        town.reset()
        wait(3.8)
        check(!press.busy && !interrupted.marks.has('pressed') && !interrupted.claim.total &&
          !juice.visible && !flow.visible && ram.position.y === 0 && oranges.every(t => t.state === 'gone') &&
          !box.knocked && box.state === 'home', 'reset left fruit, payment or movement')
        report.push({ hz, received: run.claim.total, screen: [+p.x.toFixed(3), +p.y.toFixed(3)] })
      }
      if (camera.aspect > 1) {
        const crates = physics.things.filter(t => t.name.endsWith(' crate') &&
          Math.abs(t.home.p.x + 67.731) < .1 && Math.abs(t.home.p.z + 81.2) < 8)
        if (crates.length !== 8) throw Error('market stock')
        for (const crate of crates) {
          town.reset()
          step(8, 1 / 60, false)
          const { x, z } = crate.home.p
          g.stroll(new T.Vector3(x - 4.224, .14, z), Math.PI / 2, false, () => {})
          step(27, 1 / 60, false)
          input.press('KeyW')
          step(93, 1 / 60, false)
          input.release('KeyW')
          step(14, 1 / 60, false)
          tap()
          step(33, 1 / 60, false)
          if (walker.pos.y > .95 || !crate.knocked || crates.filter(t => t.knocked).length !== 1) {
            throw Error('could not reach ' + crate.name + ' from the pavement')
          }
        }
      }
      return report
    })
    console.log('Farm shop', width, height, result)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
