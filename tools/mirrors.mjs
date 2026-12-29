// Use the painted pixels, not just the rear camera's position. The milk
// float should pass from left to right in the glass, then leave it.
import assert from 'node:assert/strict'
import { DoubleSide, FrontSide } from 'three'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 1104, height: 621 })

try {
  for (const truck of [false, true]) {
    const result = await page.evaluate(({ truck, DoubleSide, FrontSide }) => {
      const { game: g, input, step, THREE: T, renderer, camera, post } = clod
      const check = (yes, why) => { if (!yes) throw Error(why) }
      const wait = (n = 1) => step(n, 1 / 60, false)
      const tap = key => { input.press(key); input.release(key); wait() }
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      const { traffic } = g.town.life
      traffic.most = 0
      for (const d of traffic.drivers) d.car.leave()
      const van = g.town.parked.find(t => t.name === "Plumber's van"), milk = g.town.parked.find(t => t.name === 'Milk float')
      if (truck) {
        const { p, q } = van.home
        const door = new T.Vector3(-1.68, 0, .72).applyQuaternion(q).add(p)
        const inwards = new T.Vector3(1, 0, 0).applyQuaternion(q)
        g.stroll(door, Math.atan2(inwards.x, -inwards.z), false, () => {})
      }
      wait(14)
      tap('KeyC')
      bot.transfer(true)
      const { car } = g.state.fling.foot.drive
      check(car.spec.axles.truck === truck, 'wrong seat')
      const set = (t, x, z) => {
        t.body.setTranslation({ x: 78.88 + x, y: t.spec.axles.truck ? .84 : .69, z: -103 + z }, true)
        t.body.setRotation(new T.Quaternion(), true)
        t.body.setLinvel(new T.Vector3(), true)
        t.body.setAngvel(new T.Vector3(), true)
      }
      set(car, 0, 0)
      const { driverView } = g.rig, { mirrors } = driverView, { rear } = mirrors
      const glass = mirrors.housing.children[1], gl = renderer.getContext()
      const render = renderer.render, draw = renderer.renderBufferDirect
      let rearDraws = 0, leaves = 0, solids = 0
      renderer.renderBufferDirect = function (eye, scene, geometry, paint, object, group) {
        if (eye === rear.camera && object.isBatchedMesh) {
          if (object.material.side === DoubleSide) {
            check(paint.side === DoubleSide, 'rear mirror culled the underside of the leaves')
            leaves++
          } else {
            check(paint.side === FrontSide, 'rear mirror showed the inside of a solid object')
            solids++
          }
        }
        return draw.call(this, eye, scene, geometry, paint, object, group)
      }
      renderer.render = function (scene, eye) {
        if (eye === rear.camera) rearDraws++
        return render.call(this, scene, eye)
      }
      const samples = []
      try {
        tap('KeyV')
        wait(18)
        const shoot = () => {
          const count = rearDraws, before = renderer.getRenderTarget()
          step()
          check(renderer.getRenderTarget() === before && driverView.active, 'render state or cab lost')
          check(rearDraws === count + 1, 'expected one rear pass for three mirrors')
          const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight
          const pixels = new Uint8Array(width * height * 4)
          gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
          const v = new T.Vector3()
          let yellow = 0, centre = 0
          for (let x = -90; x <= 90; x++) for (let y = -25; y <= 25; y++) {
            v.set(x / 200, y / 60, 0).applyMatrix4(glass.matrixWorld).project(camera)
            check(Math.abs(v.y) < 1 && Math.abs(v.x) < 1, 'glass out of view')
            const i = (Math.floor((v.y + 1) * height / 2) * width + Math.floor((v.x + 1) * width / 2)) * 4
            if (pixels[i] > 132 && pixels[i + 1] > 84 && pixels[i + 2] < pixels[i + 1] * .61) {
              centre += x
              yellow++
            }
          }
          return [yellow, Math.round(centre / Math.max(1, yellow))]
        }
        for (const side of [1, -1]) {
          set(milk, side * 1.7, -7.5)
          wait(14)
          samples.push(shoot())
        }
        set(milk, 0, 9)
        wait(14)
        samples.push(shoot())
        const count = rearDraws
        input.press('ShiftLeft')
        step()
        check(!mirrors.group.visible && !driverView.active && rearDraws === count, 'rear check still drew a mirror')
        input.release('ShiftLeft')
        set(milk, 1.7, -7.5)
        wait(14)
        samples.push(shoot())
        tap('KeyV')
        post.render(0)
        check(!mirrors.group.visible && rearDraws === count + 1, 'chase view still drew a mirror')
        check(gl.getError() === gl.NO_ERROR, 'WebGL error')
        check(leaves && solids, 'rear mirror missed the leaf or street batch')
      } finally {
        renderer.render = render
        renderer.renderBufferDirect = draw
      }
      return { truck, samples, rearDraws }
    }, { truck, DoubleSide, FrontSide })
    console.log(JSON.stringify(result))
    const [left, right, away, back] = result.samples
    assert.ok(left[1] < -18 && right[1] > 18 && back[1] < -18, 'mirror direction or stale image')
    assert.ok(Math.min(left[0], right[0], back[0]) > away[0] + 100, 'a car ahead should disappear from the glass')
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }
