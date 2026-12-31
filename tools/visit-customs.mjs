import assert from 'node:assert/strict'
import { forecourt } from './forecourt.mjs'
import { CUSTOMS } from '../src/world/layout.ts'

/** Park in the lane at Clod Customs. Board through a real door. */
export async function visitCustoms(hz, run) {
  await forecourt(hz, async (page, shot) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(6000)
    await page.evaluate(({ x, z }) => {
      const { start, input, wait, tap, stand, park, g, need, until, pad } = bay
      bay.visit = (model = 'Hot hatch', device = 'keys', time = 'day', passenger = false) => {
        const { car } = start({ model, z: -13, fuel: 24, yaw: 0 })
        if (time !== 'day') g.setting({ mode: 'roam', time, weather: 'clear' })
        park(car, x, z, 0)
        const a = car.spec.axles, side = passenger ? 1 : -1
        const { drive } = stand(x + 1.57 * side, z + (a.truck ? 1.03 : .071), -side * Math.PI / 2)
        input.use(device)
        wait(.25)
        need(drive.nearSeat === +passenger && drive.entry === 'Get in', model + ' could not reach handle')
        tap()
        tap()
        until(() => drive.car === car && !drive.busy, 5, 'did not board ' + model)
        wait(.38)
        Object.assign(bay, { car, drive, a, vehicle: g.customs.get(car) })
      }
      bay.press = i => {
        pad.buttons[i].pressed = true
        wait()
        pad.buttons[i].pressed = false
        wait(.11)
      }
      bay.funds = () => clod.save.people[clod.save.outfit]
    }, CUSTOMS)
    const tick = () => page.evaluate(() => bay.wait(.09))
    const key = async k => { await page.keyboard.press(k); await tick() }
    const tap = async selector => { await page.locator(selector).tap(); await tick() }
    const size = async (width, height) => {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => { bay.wait(.07); resolve() })))
    }
    await run({ page, shot, tick, tap, key, size })
    assert.deepEqual(errors, [])
  })
}
