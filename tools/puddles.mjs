// Draw the same scene twice from the same depth and colour buffers. A
// reflection should change the road pixels without ghosting into the sky.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=mid', { width: 800, height: 450 })
try {
  const result = await page.evaluate(() => {
    const { game, post, renderer, camera, step } = clod
    const gl = renderer.getContext()
    bot.clean()
    const state = []
    const weather = weather => {
      if (game.state.kind !== 'menu') game.toMenu()
      game.setting({ mode: 'roam', time: 'day', weather })
      game.play('roam')
      step(21, 1 / 60, false)
      camera.clearViewOffset()
      camera.fov = 54
      camera.position.set(1.28, 1.36, 32.9)
      camera.lookAt(3.7, .59, 38.7)
      camera.updateProjectionMatrix()
      game.town.draw(0, camera)
    }
    const draw = () => {
      post.render(0)
      state.push(post.uniforms.reflecting.value)
    }
    const read = () => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
      const pixels = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    weather('rain')
    draw()
    const wet = read()
    post.uniforms.reflecting.value = 0
    post.last.render(renderer)
    const dry = read()
    let road = 0, sky = 0
    for (let i = 0; i < wet.length; i += 4) {
      if (Math.abs(wet[i] - dry[i]) + Math.abs(wet[i + 1] - dry[i + 1]) + Math.abs(wet[i + 2] - dry[i + 2]) < 8) continue
      if (i < .5 * wet.length) road++
      if (i > .8 * wet.length) sky++
    }
    post.strip()
    draw()
    post.setQuality('low')
    draw()
    post.setQuality('mid')
    draw()
    for (const w of ['clear', 'snow', 'fog', 'storm', 'clear']) {
      weather(w)
      draw()
    }
    return { road, sky, state, error: gl.getError() }
  })
  assert.deepEqual(errors, [])
  assert.equal(result.error, 0)
  assert.deepEqual(result.state, [1, 0, 0, 1, 0, 0, 0, 1, 0])
  assert.ok(result.road > 300, 'nothing is reflected in the road')
  assert.equal(result.sky, 0, 'a reflection leaked above the street')
  console.log('Wet-road pixels, sky pixels and reflection switches', result)
} finally { await browser.close() }
