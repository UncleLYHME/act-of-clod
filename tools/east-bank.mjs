// Open actual doors with forward movement, including a diagonal and a
// street-facing business. Keep these tests usable with the portable game.
import assert from 'node:assert/strict'
import { open, painted } from './browser.mjs'
import { lots } from '../src/world/city/blocks.ts'

const hz = Number(process.argv[2] ?? 60)
const { page, browser, errors } = await open('?manual&blank&q=' + (process.env.QUALITY ?? 'low'), { width: 1050, height: 610 })
const shoot = async name => {
  if (!process.env.OUT) return
  await painted(page)
  await page.screenshot({ path: process.env.OUT + '/' + name + '.png' })
}
try {
  const initial = await page.evaluate(hz => {
    bot.clean()
    const { game: g, input, step, THREE: T } = clod, { town, walker: w } = g
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const wait = (n = 1) => step(n, 1 / hz, false)
    window.street = {
      show(lot) {
        const { x, z, path, sin, cos, ry } = lot
        g.stroll(new T.Vector3(x + sin * (path + 1.05), .18, z + cos * (path + 1.05)), -ry, false, () => {})
        wait(Math.ceil(hz * .65))
        step(0)
        return w.pos
      },
      enter(lot) {
        const { x, z, sin, cos, d } = lot
        const depth = () => d / 2 - (w.pos.x - x) * sin - (w.pos.z - z) * cos
        input.press('KeyW')
        const door = town.doors.entranceAt(new T.Vector3(x + sin * d / 2, 1, z + cos * d / 2), 1)
        let swung = false
        for (let f = 0; f < hz * 5 && depth() < 2; ++f) {
          wait()
          swung ||= !!door && !!town.doors.swing(door)
        }
        input.release('KeyW')
        wait(Math.ceil(hz * .35))
        step(0)
        return { in: town.east.inside(w.pos)?.use, sheltered: town.sheltered(w.pos), depth: depth(), p: w.pos, swung }
      },
    }
    wait(6)
    return { windows: town.site.glass.mesh.count, doors: town.east.doors.size, fixtures: g.physics.things.length, bodies: g.physics.world.colliders.len() }
  }, hz)
  console.log(initial)
  assert.equal(initial.doors, lots.filter(l => l.use !== 'shed').length)
  for (const [name, use, x, z] of [
    ['bungalow', 'house', 916, -170], ['diagonal', 'house', 740, 154],
    ['store', 'shop', 253, 21], ['office', 'office', 364, 8], ['cargo', 'shed', 314, 194],
  ]) {
    const distance = l => Math.hypot(l.x - x, l.z - z)
    const lot = lots.filter(l => l.use === use && (name !== 'diagonal' || Math.abs(l.sin * l.cos) > .1))
      .sort((a, b) => distance(a) - distance(b))[0]
    assert.ok(lot)
    await page.evaluate(l => street.show(l), lot)
    await shoot(name)
    const outcome = await page.evaluate(l => street.enter(l), lot)
    console.log(name, lot.street.name, lot.variant, JSON.stringify(outcome))
    await shoot(name + '-in')
    assert.equal(outcome.swung, use !== 'shed', 'unexpected door movement at ' + name)
    assert.ok(outcome.depth > 1.6 && outcome.in === use && outcome.sheltered, 'could not enter ' + name)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
