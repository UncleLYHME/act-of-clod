// A door 38 metres away can be drawn individually or in a stack of identical
// doors, depending on which way you came. Compare them from exactly the same eye.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 480, height: 320 })
try {
  const report = await page.evaluate(() => {
    const { game: g, step, camera, renderer, THREE: T } = clod
    bot.clean()
    g.play('roam')
    step(8, 1 / 60, false)
    const { panels, doors, site: { goods } } = g.town
    const gl = renderer.getContext(), matrix = new T.Matrix4(), v = new T.Vector3()
    const expect = (ok, msg) => { if (!ok) throw new Error(msg) }
    camera.clearViewOffset()
    camera.layers.set(11)
    camera.near = 36
    camera.far = 39.9
    camera.fov = 4
    camera.updateProjectionMatrix()
    g.scene.traverse(o => { if (o.isLight) o.layers.enable(11) })
    goods.mesh.layers.enable(11)
    for (const { mesh } of panels.stacks) mesh.layers.enable(11)
    const peek = () => {
      renderer.setRenderTarget(null)
      renderer.render(g.scene, camera)
      const bytes = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
      return bytes
    }
    const changes = (a, b) => a.reduce((n, value, i) => n + +(Math.abs(value - b[i]) > 2), 0)
    let leaves = 0, difference = 0
    for (const { panels: stock, mesh } of panels.stacks) {
      leaves += stock.length
      const { thing, piece } = stock[0].leaf, { p, q } = thing.home
      const eye = d => {
        camera.position.set(0, 0, d).applyQuaternion(q).add(p)
        camera.lookAt(p)
        camera.updateMatrixWorld()
        panels.draw(camera)
        goods.view(camera.position)
      }
      const shown = () => {
        let copies = 0
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix)
          if (v.setFromMatrixPosition(matrix).distanceTo(p) < 0.001) copies++
        }
        return [Number(goods.mesh.getVisibleAt(piece)), copies].join()
      }
      eye(3)
      expect(shown() === '1,0', 'missing near door')
      eye(38)
      const individual = peek()
      expect(shown() === '1,0', 'door switched early')
      eye(43)
      eye(38)
      expect(shown() === '0,1', 'absent or doubled door')
      const together = peek(), delta = changes(individual, together)
      difference = Math.max(difference, delta)
      expect(delta < individual.length * 0.001, 'panels changed at a distance ' + delta)
      // The pause orbit turns without another game update.
      camera.rotateY(Math.PI)
      camera.updateMatrixWorld()
      panels.draw(camera)
      camera.lookAt(p)
      expect(changes(together, peek()) < together.length * .001, 'a paused turn exposed a missing door')
      expect(doors.open(thing, camera.position), 'could not open the door')
      doors.step(1 / 60)
      eye(38)
      expect(shown() === '1,0', 'solid door was left behind on opening')
      thing.remove()
      eye(38)
      expect(shown() === '0,0', 'removed door was still visible')
      expect(changes(together, peek()) > together.length * 0.05, 'no door pixels in sample')
      doors.reset()
      thing.reset()
      eye(43)
      eye(38)
      expect(shown() === '0,1', 'panel failed to return')
      eye(160)
      expect(shown() === '0,0', 'interior door still drawn across the river')
      eye(60)
      expect(shown() === '0,1', 'missing interior door on return from the river')
    }
    return { leaves, styles: panels.stacks.length, difference, error: gl.getError() }
  })
  console.log(report)
  assert.ok(report.leaves > 800 && report.styles >= 4)
  assert.equal(report.error, 0)
  assert.deepEqual(errors, [])
} finally { await browser.close() }
