// Open, inspect and shut each panel from the pavement. Use real controls.
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.evaluate(() => {
    const { g, start, stand, need, wait, until, input, tap, pad, town } = bay
    bay.visit = (model, index, device = 'keys') => {
      const { car } = start({ model, z: -13, yaw: 0, fuel: 15 })
      const a = car.spec.axles, list = [...a.doors, ...a.covers]
      const panel = list[index]
      const point = (panel.outer ?? panel.handle).clone()
      if (panel.outer) point.x += panel.side * .57
      else point.z += Math.sign(point.z) * .574
      const heading = panel.outer ? -panel.side * Math.PI / 2 : point.z < 0 ? Math.PI : 0
      point.add(car.body.translation())
      const foot = stand(point.x, point.z, heading)
      input.use(device)
      wait(.07)
      const open = () => {
        if (device !== 'pad') return tap('KeyB')
        pad.buttons[15].pressed = true; wait(.08); pad.buttons[15].pressed = false; wait()
      }
      const check = (ok, why) => need(ok, [model, index, why, g.moment.panel, g.walker.pos.toArray()].join(' / '))
      const window = town.site.cabins.rigs.get(car).windows.find(w => w.pane.door === panel.id)
      const glass = window?.local.clone()
      check(g.moment.panel?.startsWith('Open'), 'no open action')
      open()
      until(() => panel.angle > 1 && !foot.panels.busy, 2.6, model + ' failed to open ' + index)
      wait(.48)
      check(g.moment.panel?.startsWith('Close'), 'no close')
      check(!foot.drive.car && !foot.drive.busy && !foot.drive.intent.pending, 'entered car')
      check(list.every(p => p === panel || !p.angle), 'other panel moved')
      check(panel.contact.isEnabled(), 'missing contact')
      if (panel.motor) check(panel.motor.visible, 'no engine')
      if (glass) check(!window.local.equals(glass), 'window stayed behind')
      wait(.36)
      bay.inspect = { car, panel, foot, open, check, glass, window }
    }
    bay.close = () => {
      const { panel, foot, check, open, glass, window } = bay.inspect
      open()
      until(() => !panel.angle && !foot.panels.busy, 2.5, 'failed to close ' + panel.id)
      check(!panel.contact.isEnabled(), 'invisible contact')
      if (glass) check(window.local.equals(glass), 'window not reseated')
      if (panel.motor) check(!panel.motor.visible, 'motor leaked')
    }
  })
  await page.evaluate(() => {
    const { tap, wait, until, need } = bay
    bay.visit('Hot hatch', 0)
    const { car, foot, panel } = bay.inspect
    tap()
    tap()
    wait(.25)
    need(foot.drive.transfer && panel.angle > 1, 'open door slammed shut before boarding')
    until(() => foot.drive.car === car, 4, 'could not use the open driver door')
    need(panel.angle === 0 && !panel.contact.isEnabled(), 'door stayed open after boarding')
  })
  // An open rear door cuts across the mark used to reach the front latch.
  // Check both directions while the car has never moved.
  await page.evaluate(() => {
    const { start, stand, wait, need, tap, until } = bay
    const { car } = start({ model: 'Hot hatch', z: -13, yaw: 0, fuel: 15 })
    const [front,,, rear] = car.spec.axles.doors
    const foot = stand(53.6, -12.7, Math.PI / 2)
    rear.pose(1.36)
    wait(.16)
    tap(); tap()
    until(() => foot.drive.car === car, 5, 'rear door blocked entry')
    need(!rear.angle, 'rear did not shut before reaching front latch')
    rear.pose(1.36)
    wait(.16)
    tap(); tap()
    until(() => !foot.drive.car && !foot.drive.busy, 5, 'rear door blocked exit')
    need(!rear.angle && !front.angle, 'exited through opposite side')
    const next = stand(53.6, -12.7, Math.PI / 2)
    rear.pose(1.36)
    wait(.16)
    tap('KeyB')
    until(() => front.angle > 1 && !next.panels.busy, 3, 'rear door blocked front latch')
    need(!rear.angle, 'rear door did not clear the way')
  })
  await page.evaluate(() => {
    const { start, stand, wait, need, tap, until, g } = bay
    const { car } = start({ model: 'Hot hatch', z: -13, yaw: 0, fuel: 15 })
    const front = car.spec.axles.doors[0]
    const foot = stand(53.8, -11.8, Math.PI / 2)
    front.pose(1.36)
    wait(.16)
    tap(); tap()
    wait(.1)
    need(foot.drive.transfer?.approaching, 'could not start at the wing')
    tap()
    need(!foot.drive.busy && front.angle > 1.3, 'cancelling slammed an open door')
    tap(); tap()
    until(() => g.walker.pos.x < 52.96 && foot.drive.transfer?.approaching, 2, 'walked into door')
    until(() => foot.drive.car === car, 5, 'could not board round open door')
  })
  await page.evaluate(() => {
    const { start, stand, wait, need, tap, until, g } = bay
    const { car } = start({ model: 'Hot hatch', z: -13, yaw: 0, fuel: 15 })
    const front = car.spec.axles.doors[0]
    const foot = stand(53.8, -11.8, Math.PI / 2)
    front.pose(1.36)
    wait(.16)
    need(g.moment.panel === 'Close door', 'could not reach door from hinge side')
    tap('KeyB')
    until(() => g.walker.pos.x < 52.96 && foot.panels.busy, 2, 'did not walk round open panel')
    until(() => !front.angle && !foot.panels.busy, 4, 'could not close from the wing')
    need(!foot.drive.busy && !foot.drive.car, 'closing also boarded')
  })
  for (const [model, count] of [['Hot hatch', 6], ["Plumber's van", 5]]) {
    for (let i = 0; i < count; i++) {
      await page.evaluate(([model, index]) => bay.visit(model, index, index === 1 ? 'pad' : 'keys'), [model, i])
      await shot('open-' + (count === 6 ? 'car' : 'van') + '-' + i)
      if (i === 4 && count === 6) {
        await page.evaluate(() => { bay.input.use('touch'); bay.wait(.14) })
        await page.setViewportSize({ width: 320, height: 568 })
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => { bay.wait(.29); clod.step(1); resolve() })))
        await shot('inspect-touch')
        await page.locator('.thumb.car-part').tap()
        await page.evaluate(() => {
          bay.wait(1.6)
          bay.need(!bay.inspect.panel.angle && !bay.inspect.foot.drive.car, 'tap did not shut hood')
        })
        await page.setViewportSize({ width: 840, height: 470 })
      } else await page.evaluate(() => bay.close())
    }
  }
})
console.log('PASS at ' + hz + ' Hz. Four car doors, two van doors, hood, hatch, van grille and both cargo doors.')
