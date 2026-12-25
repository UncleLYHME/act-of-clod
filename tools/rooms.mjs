// Contact sheets of what is behind the windows: shots/rooms-<building>.jpg, one storey per row, back rooms on the right.
// node tools/rooms.mjs [part of a building's name ...]
import { writeFileSync } from 'node:fs'
import { open } from './browser.mjs'

const want = process.argv.slice(2)
const { browser, page, errors } = await open('?manual&q=low', { width: 480, height: 360 })
const names = await page.evaluate(() => { clod.step(1, 1 / 60, false); return clod.game.town.buildings.map((b) => b.spec.name) })
for (const [i, name] of names.entries()) {
  if (want.length && !want.some((w) => name.toLowerCase().includes(w.toLowerCase()))) continue
  const url = await page.evaluate((i) => {
    const { game, camera, renderer, post } = clod, b = game.town.buildings[i], { cols, floors } = b.structure.grid, W = 240, H = 180, { spec } = b
    const sheet = Object.assign(document.createElement('canvas'), { width: W * cols * 2, height: H * floors }), c = sheet.getContext('2d')
    for (const s of b.shell.panes) s.thing.spec.onKnock?.(s.thing)
    for (let n = 0; n < b.structure.damage.length; n++) {
      const at = b.structure.cell(n), bay = b.shell.bay(n), back = at.r === 1
      camera.clearViewOffset()
      camera.position.set(...b.shell.to(bay.x, bay.y0 + 2, back ? -spec.d + 0.5 : -0.45))
      camera.lookAt(...b.shell.to(bay.x, bay.y0 + 1.05, back ? -6 : -6))
      Object.assign(camera, { fov: 74, aspect: 4 / 3, near: 0.05, far: 22 })
      camera.updateProjectionMatrix()
      // for the shadows: they are only drawn where the last picture was
      post.render(0)
      renderer.setRenderTarget(null)
      renderer.render(game.town.site.scene, camera)
      const x = (at.c + (back ? cols : 0)) * W, y = (floors - 1 - at.f) * H, name = b.shell.rooms.get(n).name
      c.drawImage(renderer.domElement, x, y, W, H)
      Object.assign(c, { font: '700 12px sans-serif', lineWidth: 3, strokeStyle: '#fff' })
      c.strokeText(name, x + 5, y + 14, W - 10)
      c.fillText(name, x + 5, y + 14, W - 10)
    }
    return sheet.toDataURL('image/jpeg', 0.9)
  }, i)
  const file = `shots/rooms-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i}.jpg`
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
  console.log(file)
}
for (const e of new Set(errors)) console.log('ERROR', e)
await browser.close()
