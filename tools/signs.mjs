// Verify the text on screen, including a rewrite while the sheet is out of view.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=high', { width: 960, height: 540 })
try {
  const { first, turning, changed, restored, bleed, largest, scanlines, error } = await page.evaluate(() => {
    const { game, post, camera, renderer, step } = clod, gl = renderer.getContext()
    bot.clean()
    game.play('roam')
    step(16, 1 / 60, false)
    const boards = game.town.site.boards
    const banner = boards.get('Welcome banner'), { x, y, z } = banner.at
    camera.clearViewOffset()
    camera.position.set(x, y, z + 10)
    camera.lookAt(x, y, z)
    camera.fov = 49
    camera.updateProjectionMatrix()
    game.town.draw(0, camera)
    post.render(0)
    const frame = () => {
      post.frame = 1
      post.render(0)
      return renderer.domElement.toDataURL('image/png').split(',')[1]
    }
    const crop = () => {
      const pixels = new Uint8Array(836 * 170 * 4)
      gl.readPixels(62, 185, 836, 170, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    frame()
    const baseline = crop(), send = gl.texSubImage2D
    let largest = 0, scanlines = 0
    try {
      gl.texSubImage2D = function (...args) {
        const pixels = typeof args[7] === 'number' ? args[4] * args[5] : args[6]?.width * args[6]?.height
        if (args[5] === 1 && args[4] >= 64) scanlines++
        if (pixels) largest = Math.max(largest, pixels)
        return send.apply(this, args)
      }
      for (const [name, board] of boards) if (board !== banner) board.write(['OPEN', name])
      const first = frame()
      // Glow reaches the banner from a distant rooftop. Allow one shade
      // of rounding in the final colour when other lettering changes.
      const bleed = crop().some((v, i) => Math.abs(v - baseline[i]) > 1)
      const next = ['BREAKING NEWS', 'GOOSE ELECTED MAYOR']
      banner.write(banner.lines, { next, progress: .5 })
      const turning = frame()
      banner.write(['STOP PRESS', 'REPLACED BEFORE PRINTING'])
      banner.write(next)
      const changed = frame()
      banner.write(banner.lines)
      const restored = frame()
      return { first, turning, changed, restored, bleed, largest, scanlines, error: gl.getError() }
    } finally { gl.texSubImage2D = send }
  })
  if (process.env.OUT) for (const [key, image] of Object.entries({ first, turning, changed, restored })) {
    writeFileSync(process.env.OUT + '/sign-' + key + '.png', Buffer.from(image, 'base64'))
  }
  assert.ok(first !== changed, 'the banner never changed')
  assert.ok(turning !== first && turning !== changed, 'no middle frame')
  assert.ok(first === restored, 'the original lettering did not come back')
  assert.ok(!bleed, 'updating other boards changed the banner')
  assert.ok(largest > 0 && largest < 2048 * 512, 'uploaded a whole sheet for a change of lettering')
  assert.equal(scanlines, 0, 'the sign texture was sent one scanline at a time')
  assert.equal(error, 0)
  assert.deepEqual(errors, [])
  console.log('Changed and restored the welcome banner. Largest texture update in pixels', largest)
} finally { await browser.close() }
