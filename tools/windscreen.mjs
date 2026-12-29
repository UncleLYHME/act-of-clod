// Read the actual car glass on a plain background. Only drops behind
// the blade should disappear on its first outward stroke.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 896, height: 512 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, input, step, renderer, camera, THREE: T } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    g.setting({ weather: 'rain', time: 'day' })
    g.play('roam')
    wait(10)
    input.press('KeyC')
    input.release('KeyC')
    wait()
    bot.transfer(true)
    const car = g.state.fling.foot.drive.car, cabins = g.town.site.cabins
    const { dashboard } = cabins.rigs.get(car)
    const scene = new T.Scene(), mesh = cabins.mesh.clone()
    scene.background = new T.Color(0x323444)
    scene.add(mesh)
    const eye = camera.clone()
    eye.position.set(0, 0, 1)
    eye.lookAt(0, 0, 0)
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
    eye.aspect = w / h
    eye.fov = 2 * Math.atan(.5) * 180 / Math.PI
    eye.updateProjectionMatrix()
    const pixels = () => {
      renderer.setRenderTarget(null)
      renderer.render(scene, eye)
      const rgba = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
      return rgba
    }
    const blank = new T.Matrix4().makeScale(0, 0, 0)
    const marks = (rear) => {
      const { arm, glass } = dashboard.blades.find(b => b.rear === rear && b.arm.position.x === 0)
      const { pane, slot } = glass
      for (let i = 0; i < mesh.count; ++i) mesh.setMatrixAt(i, blank)
      mesh.setMatrixAt(slot, new T.Matrix4().makeScale(pane.w, pane.h, 1))
      mesh.instanceMatrix.needsUpdate = true
      const a = mesh.geometry.getAttribute('aSweep'), arc = a.getX(slot)
      const wiped = pixels()
      a.setX(slot, 0)
      a.needsUpdate = true
      const full = pixels()
      a.setX(slot, arc)
      a.needsUpdate = true
      let behind = 0, ahead = 0, edge = 0
      for (let i = 0; i < w * h; ++i) {
        if (Math.abs(wiped[i * 4] - full[i * 4]) < 3) continue
        const x = (i % w + .5 - w / 2) / h
        const y = (Math.floor(i / w) + .5) / h - .5 - arm.position.y
        const r = Math.hypot(x, y)
        if (!rear && x < 0) continue // second blade
        if (r > .63) { edge++; continue }
        if (r < .16 || r > .55) continue
        const turn = Math.atan2(y, x) - arm.rotation.z
        if (turn < -.2) behind++
        if (turn > .2) ahead++
      }
      return { behind, ahead, edge, angle: arm.rotation.z }
    }
    const reach = phase => {
      for (let i = 0; i < 180 && dashboard.phase < phase; ++i) wait()
      if (Math.abs(dashboard.phase - phase) > .025) throw Error('wiper did not reach ' + phase)
    }
    reach(.24)
    const front = marks(false), rear = marks(true)
    // Drops return gradually after the last stroke. The rear should
    // be completely wet again just before its second outward stroke.
    reach(1.57)
    const resting = marks(true)
    reach(1.975)
    const skip = marks(true)
    reach(3.97)
    wait(5)
    if (dashboard.phase < 2 || dashboard.phase > 2.1) throw Error('lost the previous stroke on wrap')
    g.town.life.lights.calm = true
    wait(98)
    const before = marks(false)
    g.town.life.lights.calm = false
    wait()
    const restart = marks(false)
    g.town.life.lights.calm = true
    wait(140)
    const stopped = marks(false)
    // The same raindrops and camera on every draw. A crack should have
    // a dense origin and a few long branches, leaving the road visible.
    const whole = pixels(), { slot } = dashboard.blades.find(b => !b.rear).glass
    const hit = mesh.geometry.getAttribute('aHit')
    hit.setXYZW(slot, -.2, -.14, .96, .42)
    hit.needsUpdate = true
    const cracked = pixels()
    let centre = 0, rays = 0, outside = 0
    for (let i = 0; i < w * h; ++i) {
      if (Math.abs(whole[i * 4] - cracked[i * 4]) < 5) continue
      const d = Math.hypot((i % w + .5 - w / 2) / h + .2, (Math.floor(i / w) + .5) / h - .36)
      if (d < .06) centre++
      else if (d > .56) outside++
      else if (d > .2) rays++
    }
    cabins.glaze(car)
    const mended = pixels()
    if (!mended.every((v, i) => v === whole[i])) throw Error('marks remained after replacing the windscreen')
    return { front, rear, resting, skip, before, restart, stopped, centre, rays, outside }
  })
  console.log(result)
  assert.deepEqual(errors, [])
  assert.ok(result.centre > 50 && result.rays > 24 && !result.outside, 'missing or displaced fracture')
  for (const pass of [result.front, result.rear]) {
    assert.ok(pass.behind > 60 && !pass.ahead && !pass.edge)
  }
  assert.ok(result.resting.angle < .08 && result.resting.ahead > 0)
  assert.ok(result.before.ahead > 0 && result.restart.ahead < result.before.ahead * 1.2,
    'old stroke cleared the glass a second time on restart')
  for (const pass of [result.skip, result.stopped]) {
    assert.ok(pass.angle < .08 && !pass.behind && !pass.ahead && !pass.edge)
  }
} finally { await browser.close() }
