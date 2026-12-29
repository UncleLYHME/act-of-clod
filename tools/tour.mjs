// Six real activities in one career. Travel between them is skipped.
// Reload the file in the same browser, then replay the sixth activity.
import assert from 'node:assert/strict'
import { open, ready } from './browser.mjs'
import { FIELD } from '../src/world/football.ts'
import { OUTINGS } from '../src/rules/outings.ts'

const query = '?manual&q=low&blank'
const { page, browser, errors } = await open(query, { width: 948, height: 578 })
try {
  const earned = await page.evaluate(z => {
    bot.clean()
    const { game: g, save, input, THREE, step } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = key => { input.press(key); input.release(key) }
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    wait(20)
    const { guide: book, town } = g
    const at = (x, y, z, yaw = 0) => {
      g.stroll(new THREE.Vector3(x, y, z), yaw, false, () => {})
      wait(42)
      return g.state.fling
    }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ p: g.walker.pos, stamps: save.outings,
        marks: [...(g.state.fling?.marks ?? [])], cash: save.people.gary.cash, advance: g.state.fling?.advance }))
    }
    // Shaking the building can ring the bell but cannot complete the climb.
    town.tower.door.spec.onKnock(town.tower.door, 11)
    wait(81)
    need(town.tower.peal.swing.moving && !book.completed, 'door paid for a pull')
    g.play('roam')
    at(0, 18.28, -90.08)
    tap('KeyQ')
    wait(10)
    need(!book.completed, 'credited before the clapper touched')
    wait(31)
    need(book.stamped(book.lookout), 'missed the pull')
    tap('KeyQ')
    wait(38)
    need(book.completed === 1, 'repeat peal')
    at(22, 1.23, -85.5)
    need(book.completed === 1, 'arrival stamp')
    tap('Space')
    wait(91)
    need(book.completed === 2, 'castle')
    at(-29.5, 1.12, 31)
    tap('Space')
    wait(91)
    need(book.completed === 3, 'trampoline')
    const door = town.gardens.glazed[0]
    const near = new THREE.Vector3(0, 0, 1.14).applyQuaternion(door.home.q).add(door.home.p)
    at(near.x, .1, near.z, -door.spec.ry)
    tap('KeyC')
    wait(96)
    need(book.completed === 4, 'glasshouse')
    g.setting({ mode: 'roam', time: 'day', weather: 'snow' })
    g.play('roam')
    at(-58, .02, -83.04)
    tap('KeyQ')
    wait(42)
    need(book.completed === 5 && !save.people.gary.cash, 'orchard out of season')
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    const f = at(-.73, .03, z, Math.PI / 2)
    tap('KeyQ')
    wait(111)
    need(book.completed === 6 && f.advance === 2500 && save.people.gary.cash === 2500, 'sixth stamp bonus')
    need(document.querySelector('.street > span').textContent.includes('6/24 places'), 'mistook a place bonus for an address')
    need(!book.count && !book.inspections.count, 'counted an address or room')
    // Gary earns ten per cent extra on the goal, and no extra on the
    // $2,500 already paid into the wallet for visiting six places.
    const total = 2500 + 2500 + 250
    f.finish()
    wait(14)
    need(save.people.gary.cash === total && save.lifetime === total, 'paid again at filing, expected ' + total + ' got ' + save.lifetime)
    return { stamps: save.outings, cash: total }
  }, FIELD.z)
  assert.deepEqual(earned.stamps, ['clock', 'castle', 'trampoline', 'garden', 'apple', 'ball'])
  await ready(page, query, errors)
  const after = await page.evaluate(z => {
    const { game: g, input, THREE, step, save } = clod
    g.play('roam')
    step(20, 1 / 60, false)
    g.stroll(new THREE.Vector3(-.73, .03, z), Math.PI / 2, false, () => {})
    step(42, 1 / 60, false)
    input.press('KeyQ')
    input.release('KeyQ')
    step(110, 1 / 60, false)
    const f = g.state.fling
    return { cash: save.people.gary.cash, stamps: save.outings, advance: f.advance, scored: f.marks.has('goal') }
  }, FIELD.z)
  assert.deepEqual(after, { ...earned, advance: 0, scored: true })
  await page.keyboard.press('m')
  await page.evaluate(() => clod.step(3, 1 / 60, false))
  const places = page.getByRole('button', { name: 'Places', exact: true })
  if (await places.count()) await places.click()
  assert.equal(await page.locator('.directory .checked').count(), 6)
  assert.equal(await page.locator('.atlas header b').innerText(), '6 / ' + Object.keys(OUTINGS).length + ' places')
  assert.match(await page.locator('.byline').innerText(), /5,000.*12/)
  assert.deepEqual(errors, [])
  console.log('Town tour', after)
} finally { await browser.close() }
