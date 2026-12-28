// A moving contact shadow must follow the rendered model on the same
// frame. In particular the bottom of a rolling bale is not a fixed point.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 720, height: 405 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, THREE: T, input, camera } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    g.play('roam')
    wait(15)
    const contact = g.contact, mesh = contact.patches
    let most = 0
    const nearest = (p, radius = .025) => {
      most = Math.max(most, mesh.count)
      const arr = mesh.instanceMatrix.array
      const found = []
      for (let i = 0; i < mesh.count * 16; i += 16) {
        const error = Math.hypot(p.x - arr[i + 12], p.z - arr[i + 14])
        if (error < radius) found.push({ error, strength: arr[i + 9], y: arr[i + 13] })
      }
      return found
    }
    const draw = eye => contact.draw(g.physics, g.town, g.walker, g.ragdoll, false, eye)
    const find = name => g.physics.things.find(t => t.name === name)
    const bale = g.physics.things.find(t => t.name === 'Hay, round' && t.home.p.x === 40)
    const o = bale.spec.object
    g.stroll(new T.Vector3(0, -.725, 1.328).applyQuaternion(bale.home.q).add(bale.home.p),
      -bale.spec.ry, false, () => {})
    wait(44)
    input.press('KeyQ')
    input.release('KeyQ')
    let lag = 0
    for (let i = 0; i < 110; ++i) {
      wait()
      const [hit] = nearest(o.position)
      if (!(hit?.strength > .5)) throw Error('no contact under roll at ' + i)
      lag = Math.max(lag, hit.error)
    }
    const travel = o.position.distanceTo(bale.home.p)
    const ghost = nearest(bale.home.p, .08).length
    bale.remove()
    draw(camera.position)
    const gone = nearest(o.position, .45).length
    const ball = g.town.pitch.ball, centre = ball.spec.object.position
    const rises = [0, .34, 1.9].map(y => {
      centre.y = ball.home.p.y + y
      draw(centre)
      return nearest(centre)[0]?.strength ?? 0
    })
    ball.reset()
    const farm = [find('Cow, uninsured'), find('Lawnmower, petrol')].map(t => {
      const model = t.spec.object
      draw(model.position)
      const planted = t.spec.footprint.patches.filter(a => a.rest < .15)
      const touching = planted.filter(a => nearest(model.localToWorld(new T.Vector3(...a.at))).length === 1)
      return touching.length
    })
    return { lag, travel, ghost, gone, rises, farm, most, capacity: mesh.instanceMatrix.count }
  })
  assert.ok(result.lag < .0001 && result.travel > .55)
  assert.equal(result.ghost + result.gone, 0)
  const [low, mid, high] = result.rises
  assert.ok(low > mid && mid > 0 && high === 0)
  assert.deepEqual(result.farm, [4, 4])
  assert.ok(result.most < result.capacity)
  assert.deepEqual(errors, [])
  console.log('Ground contact', result)
} finally { await browser.close() }
