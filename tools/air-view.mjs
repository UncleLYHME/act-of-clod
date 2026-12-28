// Follow the actual release, including the first frame of the chase, through
// both forks and into slow motion. Run against dev or the standalone game.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank')
try {
  for (const [width, height] of [[896, 504], [390, 844]]) {
    await page.setViewportSize({ width, height })
    const result = await page.evaluate(() => {
      const { game: g, THREE: T, post, step, input, camera } = clod
      post.resize()
      const shots = [
        ['roof', -.29, .045, .94],
        ['dive', .23, -.24, 1],
        ['steep', .1, .86, .97],
        ['light', -.28, -.17, .4],
        ['calm', .05, .48, .98],
        ['window', .425, -.42, 1],
        ['swipe', .08, -.28, .94, 420],
        ['release', .08, -.28, .94, -420],
        ['fast', .08, -.28, .94, -780],
      ]
      let frames = 0, impacts = 0, nearest = Infinity, smallest = Infinity, turn = 0
      for (const hz of [30, 60, 120]) for (const [name, yaw, pitch, pull, swipe] of shots) {
        bot.clean()
        g.setting({ mode: 'single', time: 'day', weather: 'clear' })
        g.play('single')
        g.rig.calm = name === 'calm'
        input.sensitivity = name === 'fast' ? 3 : 1
        const { sling, ragdoll } = g
        const next = (n = 1) => step(n, 1 / hz, false)
        const check = (ok, what, i) => {
          if (!ok) throw Error([name, innerWidth, hz + 'Hz', 'frame', i, what].join(' '))
        }
        next(Math.ceil(hz * .46))
        sling.yaw = yaw
        sling.pitch = pitch
        if (name === 'window') {
          sling.boost = 1.8
          sling.upgrade(12)
        }
        input.button = true
        for (let n = 0; sling.pull < pull && n < 2 * hz; n++) next()
        const v = new T.Vector3(), at = new T.Vector3()
        const visible = p => p.z > 0 && p.z < 1 && Math.abs(p.x) < .88 && Math.abs(p.y) < .88
        check(sling.pull >= pull && visible(ragdoll.position(at).project(camera)), 'lost the seat', -1)
        // Change aim just before letting go, or in the very same input packet.
        if (swipe) input.look(swipe, -40)
        if (name === 'swipe') next()
        const was = camera.position.clone(), q = camera.quaternion.clone()
        input.button = false
        let hit = false
        for (let i = 0; i < hz * 1.05; i++) {
          next()
          frames++
          check(g.state.kind === 'flight', 'did not fly', i)
          if (swipe && !i) {
            const seat = sling.table.worldToLocal(g.state.fling.start.clone())
            check(Math.abs(sling.yaw - yaw) > .25 && Math.abs(seat.x) < .1, 'missed the turntable', i)
            check(Math.abs(g.rig.yaw - sling.yaw) < .01, 'counted final turn twice', i)
          }
          // Sweep the lens in turntable space. Checking just the frames
          // misses an entire pencil at high speed.
          sling.table.worldToLocal(was)
          const now = sling.table.worldToLocal(camera.position.clone())
          for (let j = 1; j <= 10; j++) {
            v.lerpVectors(was, now, j / 10)
            if (v.y < 19.4 && v.y > 14.8) {
              const clearance = Math.hypot(Math.abs(v.x) - 1.55, v.z + .3)
              nearest = Math.min(nearest, clearance)
              check(clearance > .62, 'lens hit a pencil', i)
            }
          }
          was.copy(camera.position)
          if (g.rig.calm && i < hz * .3) {
            turn = Math.max(turn, q.angleTo(camera.quaternion))
            check(turn < .12, 'reduced motion whipped round', i)
          }
          q.copy(camera.quaternion)
          ragdoll.position(at)
          check(visible(v.copy(at).project(camera)), 'lost the passenger', i)
          if (name === 'roof' && i > hz * .34 && i < hz * .68) {
            const box = new T.Box3()
            for (const part of Object.values(ragdoll.limbs)) box.expandByPoint(v.copy(part.body.translation()).project(camera))
            box.getSize(v)
            const size = .5 * Math.max(v.x * innerWidth, v.y * innerHeight) / Math.min(innerWidth, innerHeight)
            smallest = Math.min(smallest, size)
            check(size > .075, 'only the shoes are visible', i)
          }
          if (name === 'window' && g.state.fling.slow < .25 && i < .76 * hz) {
            hit = true
            check(camera.position.distanceTo(at) > 1.75, 'lens dived into the window', i)
          }
        }
        if (name === 'window') {
          check(hit, 'missed the slow-motion collision', frames)
          impacts++
        }
      }
      // Start pulling immediately after a long throw. The approach to the
      // roof used to be mistaken for a swipe of almost half a turn.
      for (const calm of [false, true]) {
        bot.clean()
        g.rig.calm = calm
        bot.fling({ yaw: .05, pitch: .33 })
        step(110, 1 / 60, false)
        if (camera.position.distanceTo(g.sling.pouch) < 40) throw Error('expected a long throw')
        input.press('KeyR')
        input.release('KeyR')
        step(1, 1 / 60, false)
        const q = camera.quaternion.clone(), at = new T.Vector3()
        input.button = true
        for (let i = 0; i < 32; i++) {
          step(1, 1 / 60, false)
          const p = g.ragdoll.position(at).project(camera)
          if (g.state.kind !== 'aim' || !(p.z > 0 && p.z < 1 && Math.abs(p.x) < .9 && Math.abs(p.y) < .9)) throw Error('lost seat on retry')
          if (q.angleTo(camera.quaternion) > .12) throw Error('spun on retry')
          q.copy(camera.quaternion)
        }
        input.button = false
        if (g.sling.pull < .38) throw Error('could not pull on retry')
      }
      return { frames, impacts, nearest, smallest, turn }
    })
    console.log(width, result)
    assert.equal(result.impacts, 3)
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }
