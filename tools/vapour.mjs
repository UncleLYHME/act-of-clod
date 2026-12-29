// One stationary cloud seen from the driver's seat. Inspect the line
// drawing directly, before colour grading or changes in the weather.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 816, height: 460 })
try {
  const readings = await page.evaluate(() => {
    const { game: g, renderer, camera, post, THREE: T, step, input } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = k => { input.press(k); input.release(k); wait() }
    bot.clean()
    g.setting({ mode: 'roam', weather: 'clear', time: 'day' })
    g.play('roam')
    wait(10)
    tap('KeyC')
    bot.transfer(true)
    tap('KeyV')
    wait(32)
    if (!g.rig.driverView.active) throw Error('driver view')
    const gl = renderer.getContext(), { plume } = g.climate.exhaust, { mesh } = plume
    // Stretch a wisp across the view, behind the wheel and in front
    // of the buildings. The same pass should leave the gauges alone.
    const centre = new T.Vector3(0, 0, -2.8).applyMatrix4(camera.matrixWorld)
    plume.centre.setXYZ(0, centre.x, centre.y, centre.z)
    plume.curl.setXYZW(0, 9, .93, 1.4, .54)
    plume.soot.setX(0, .8)
    plume.centre.needsUpdate = plume.curl.needsUpdate = plume.soot.needsUpdate = true
    mesh.geometry.instanceCount = 1
    // A near plate ending exactly at the centre of the frame. Even
    // the ink just outside its edge belongs to the plate, not the road.
    const plate = new T.Mesh(new T.PlaneGeometry(.06, .23).translate(-.03, 0, 0), new T.MeshBasicMaterial())
    plate.position.set(0, .06, -.5).applyMatrix4(camera.matrixWorld)
    plate.quaternion.copy(camera.quaternion)
    g.scene.add(plate)
    const read = (visible) => {
      mesh.visible = visible
      post.render(0)
      const { ink } = post.soft, pixels = new Uint8Array(ink.width * ink.height * 4)
      renderer.setRenderTarget(ink)
      gl.readPixels(0, 0, ink.width, ink.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      renderer.setRenderTarget(null)
      if (gl.getError() || !renderer.autoClear) throw Error('render state')
      return pixels
    }
    return ['low', 'high'].map(quality => {
      post.setQuality(quality)
      const clear = read(false), mist = read(true), after = read(false)
      const { width: w, height: h } = post.soft.ink
      let road = 0, kept = 0, dash = 0, lost = 0, rim = 0, thinned = 0
      for (let y = 0; y < h; y++) for (let x = Math.floor(.27 * w); x < .64 * w; x++) {
        const i = 4 * (x + w * y)
        if (clear[i] < 60) continue
        if (after[i] !== clear[i]) throw Error('lingering smoke')
        if (x === Math.ceil(w / 2) && y > .53 * h && y < .62 * h) {
          rim++
          if (clear[i] - mist[i] > 3) thinned++
        }
        if (x < .4 * w && y > .53 * h && y < .87 * h) { road++; if (mist[i] > clear[i] * .75) kept++ }
        if (y < .32 * h) { dash++; if (clear[i] - mist[i] > 3) lost++ }
      }
      return { quality, road, kept, dash, lost, rim, thinned }
    })
  })
  console.table(readings)
  assert.deepEqual(errors, [])
  for (const { road, kept, dash, lost, rim, thinned } of readings) {
    assert.ok(road > 300 && kept < road * .35, 'distant lines still visible')
    assert.ok(dash > 300 && !lost, 'foreground gauges obscured')
    assert.ok(rim > 30 && !thinned, 'foreground outline thinned')
  }
} finally { await browser.close() }
