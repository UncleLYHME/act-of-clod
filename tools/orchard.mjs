// A fruit follows its stem right up to contact. One falls per shake,
// each making the same trip from the rendered branch to the physics floor.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 880, height: 504 })
try {
  const check = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    wait(14)
    const trees = g.town.site.trees, row = trees.all.filter(t => t.crop)
    const { crop, thing } = row.find(t => t.thing.home.p.x === -58 && t.thing.home.p.z === -84)
    const p = thing.home.p, all = row.flatMap(t => t.crop.branches)
    const tally = () => all.filter(b => b.apple.visible && b.loose.state === 'gone').length
    g.stroll(new THREE.Vector3(p.x, .02, p.z + .96), 0, false, () => {})
    wait(34)
    // These two oblique shots originally passed right through the crown.
    const grazes = [
      [[-50.8956, 19.21052, -75.99432], [-.3937843, -.7149532, -.5777333], -58],
      [[90.7727, 35.61469, -3.77467], [-.416643, -.283897, -.8636036], 50],
    ].map(([o, d, x]) => {
      const origin = new THREE.Vector3(...o), dir = new THREE.Vector3(...d)
      const hit = g.physics.world.castRay({ origin, dir, pointAt: () => origin }, 120, true)
      return row.some(t => t.thing.home.p.x === x && hit?.collider.parent()?.handle === t.thing.body.handle)
    })
    const picked = [], positions = [], early = [], heard = []
    const start = tally(), play = g.sound.play.bind(g.sound)
    g.sound.play = (cue, opts) => {
      if (opts?.at?.y < .25 && Math.hypot(opts.at.x - p.x, opts.at.z - p.z) < 3.5) heard.push(cue)
      play(cue, opts)
    }
    for (const { apple, loose } of crop.branches) {
      const appear = loose.appear.bind(loose)
      loose.appear = at => {
        positions.push(apple.getWorldPosition(new THREE.Vector3()).distanceTo(at))
        appear(at)
      }
    }
    if (g.state.fling.marks.has('orchard')) throw Error('Awarded before a shake')
    for (let i = 0; i < 4; i++) {
      input.press('KeyQ')
      input.release('KeyQ')
      wait(9)
      early.push(positions.length)
      wait(5)
      picked.push(crop.branches.filter(b => !b.apple.visible && b.loose.state !== 'gone').length)
      if (i < 3 && crop.branches[i].loose.body.linvel().y >= 0) throw Error('Fruit lodged in the crown')
      wait(51)
    }
    if (!g.state.fling.marks.has('orchard')) throw Error('Missed an orchard shake')
    const result = { start, grazes, early, picked, positions: [...positions], landed: heard.filter(h => h === 'thud').length }
    g.town.reset()
    wait(4)
    for (const t of row) t.crop.drop(t.thing, true)
    wait(90)
    result.down = all.filter(({ apple, loose }) => !apple.visible && loose.state !== 'gone' && loose.body.translation().y < .56).length
    g.town.reset()
    wait(4)
    result.reset = tally()
    trees.cast(g.town.life.rng, 'snow', false)
    for (const t of row) t.crop.drop(t.thing, true)
    result.winter = all.every(b => !b.apple.visible && b.loose.state === 'gone')
    trees.cast(g.town.life.rng, 'clear', false)
    result.spring = tally()
    // Wind and shock can take leaves off earlier than the actual knock.
    // Don't let either silently erase the crop or shrink it into the trunk.
    trees.scare(p.clone(), 3)
    trees.scare(p.clone(), 3)
    result.shaken = tally()
    g.stroll(p.clone().setY(.08).add(new THREE.Vector3(-12, 0, 2)), 0, false, () => {})
    wait(6)
    g.state.fling.explode(p.clone().add(new THREE.Vector3(.9, 0, 0)), .48)
    wait(15)
    result.wrecked = thing.knocked && crop.branches.every(b => !b.apple.visible && b.loose.state !== 'gone')
    return result
  })
  assert.deepEqual(errors, [])
  console.log(check)
  assert.deepEqual(check.grazes, [true, true])
  assert.deepEqual(check.early, [0, 1, 2, 3])
  assert.deepEqual(check.picked, [1, 2, 3, 3])
  assert.deepEqual(check.positions, [0, 0, 0])
  assert.equal(check.landed, 3)
  assert.equal(check.start, 66)
  assert.equal(check.down, check.start)
  assert.equal(check.reset, check.start)
  assert.equal(check.winter, true)
  assert.equal(check.spring, check.start)
  assert.equal(check.shaken, check.start)
  assert.equal(check.wrecked, true)
} finally {
  await browser.close()
}
