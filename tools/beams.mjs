// Read the road pixels on both sides of a real collider. A bright bulb
// on the model isn't evidence that the driver can see any further.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 896, height: 536 })
try {
  const result = await page.evaluate(() => {
    const { game: g, step, THREE: T, camera, post, input } = clod
    const x = 78.88, z = -107
    bot.clean()
    g.setting({ time: 'night', weather: 'clear', mode: 'roam' })
    g.play('roam')
    const wait = n => step(n, 1 / 60, false)
    const tap = code => { input.press(code); input.release(code); wait(3) }
    const { town } = g
    town.life.traffic.most = 0
    for (const d of town.life.traffic.drivers) d.car.leave()
    wait(10)
    tap('KeyC')
    bot.transfer(true)
    const car = g.state.fling.foot.drive.car, { body } = car, { axles: a } = car.spec
    const barrier = town.site.add({ name: 'Beam test', value: 0, nature: 'fixed', cover: 'street',
      at: [x, .84, z + 9], shapes: [{ kind: 'box', half: [2, .84, .27] }] })
    body.setTranslation({ x, y: .69, z }, true)
    body.setRotation(new T.Quaternion(), true)
    body.setLinvel(new T.Vector3(), true)
    body.setAngvel(new T.Vector3(), true)
    wait(36)
    const gl = post.renderer.getContext(), bytes = new Uint8Array(4 * 7 * 7)
    const sample = (dx, distance) => {
      const p = new T.Vector3(x + dx, .03, z + distance).project(camera)
      gl.readPixels(Math.floor((1 + p.x) * gl.drawingBufferWidth / 2) - 3, Math.floor((1 + p.y) * gl.drawingBufferHeight / 2) - 3,
        7, 7, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
      let y = 0
      for (let i = 0; i < bytes.length; i += 4) y += bytes[i] * .21 + bytes[i + 1] * .72 + bytes[i + 2] * .07
      return Math.round(y / 49)
    }
    function shot() {
      camera.position.set(x, 12, z + 8.3)
      camera.fov = 62
      camera.lookAt(x, 0, z + 8.31)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      town.draw(0, camera)
      g.climate.draw(0, camera.position, false)
      post.render(0, true)
      return { left: sample(-1.26, 5.63), right: sample(1.26, 5.63), ahead: sample(0, 12.6), verge: sample(-4.6, 5.6) }
    }
    const wall = shot()
    tap('KeyH')
    const dark = shot()
    barrier.body.setEnabled(false)
    tap('KeyH')
    const open = shot()
    // A repeatable broken lens in the same place. crashes.mjs covers
    // both ways of actually losing one against a wall corner.
    a.wear.strike(town.site.time, 22, -1, 1)
    for (const lamp of a.lamps) lamp.fit(a.wear)
    tap('KeyH')
    tap('KeyH')
    const one = shot()
    return { dark, wall, open, one }
  })
  assert.deepEqual(errors, [])
  console.table(result)
  const { dark, wall, open, one } = result
  assert.ok(wall.left > dark.left + 15 && wall.right > dark.right + 15, 'no local light on the road')
  assert.ok(Math.abs(wall.ahead - dark.ahead) < 5 && open.ahead > dark.ahead + 10, 'beam went through the wall or ended too early')
  assert.ok(Math.abs(open.verge - dark.verge) < 5, 'light reaching outside the beam')
  assert.ok(one.left < open.left - 15 && Math.abs(one.right - open.right) < 9, 'one broken bulb must darken just that side')
} finally { await browser.close() }
