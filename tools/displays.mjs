// Walk up to each exhibit and hit it with the same key as a street smack.
// Measure the moving pieces inside the cabinet's changing frame of reference.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 832, height: 468 })
try {
  const report = await page.evaluate(() => {
    bot.clean()
    const { game: g, input, step, camera, post, renderer, THREE: T } = clod
    const check = (ok, why) => { if (!ok) throw Error(why) }
    const town = g.town, { site, life } = town, { goods } = site
    const play = site.sound.play.bind(site.sound), heard = []
    let target
    site.sound.play = (key, o) => {
      if (target && o?.at && new T.Vector3().copy(target.body.translation()).distanceTo(o.at) < .11) heard.push(key)
      play(key, o)
    }
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    life.wild = false
    const visited = []
    for (const [building, key, dist, h, cue] of [
      [4, 'mummy', 1.03, .34, ['meow']],
      [4, 'mannequins', .94, .14, ['clink', 'twang', 'clink']],
      [5, 'lobster', .96, .08, ['snap']],
    ]) {
      const suite = [...town.buildings[building].shell.rooms.values()]
        .filter(s => s.goods.some(a => a.put.key === key)).sort((a, b) => +b.through - +a.through)[0]
      const { thing, piece, parts } = suite.goods.find(a => a.put.key === key)
      const { p, q } = thing.home
      const spot = new T.Vector3(.03, 0, dist).applyQuaternion(q).add(p).setY(suite.spot(0, 0).y)
      const pose = id => {
        const m = new T.Matrix4()
        check(goods.attachment(id, camera.position, Infinity, m), key + ' disappeared')
        return m
      }
      const local = mesh => {
        const inv = pose(piece).invert(), m = new T.Matrix4(), v = new T.Vector3()
        let count = 0
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m)
          v.setFromMatrixPosition(m).applyMatrix4(inv)
          if (Math.abs(v.x) < .5 && Math.abs(v.y) < .6 && Math.abs(v.z) < .35) count++
        }
        return count
      }
      for (const hz of [30, 60, 120]) {
        const wait = (n = 1) => step(n, 1 / hz, false)
        town.reset()
        wait(5)
        g.stroll(spot.clone(), Math.atan2(p.x - spot.x, spot.z - p.z), false, () => {})
        wait(3)
        g.rig.pitch = Math.atan2(p.y + .09 + h - .68 - spot.y, dist)
        wait(hz)
        check(!thing.knocked && g.rig.reveal < .04 && g.walker.pos.distanceTo(spot) < .08, key + ' out of position')
        if (key === 'lobster') {
          check(local(life.fish.air) === 8 && !local(life.fish.bodies), 'market bubble pump or stray goldfish')
          life.lights.outage(1)
          wait()
          check(!local(life.fish.air), 'air pump running in a blackout')
          life.lights.outage(0)
          wait(2)
        }
        target = thing
        heard.length = 0
        input.press('KeyQ')
        input.release('KeyQ')
        const moving = new Set()
        let hits = 0
        for (let i = 0; i < hz * 1.04; i++) {
          wait()
          if (i / hz < .085) check(!thing.knocked, 'knock on wind-up')
          if (!thing.knocked) continue
          hits++
          const base = pose(piece), inv = base.clone().invert()
          for (const part of parts) {
            const m = pose(part).premultiply(inv)
            check(Math.hypot(...m.elements.slice(12, 15)) < 1.8, key + ' left the cabinet')
            if (Math.abs(m.elements[13]) > .033 || Math.abs(m.elements[6]) > .09) moving.add(part)
          }
          if (key === 'lobster') check(!local(life.fish.air) && local(life.fish.water) === 1, 'pump or water left its mount')
          if (hits === 1 || hits === Math.ceil(.28 * hz)) post.render(1 / hz, true)
        }
        check(hits > hz * .66 && moving.size >= (key === 'mannequins' ? 4 : 2), key + ' did not react at ' + hz)
        const sounds = heard.filter(s => cue.includes(s))
        check(sounds.join() === cue.join(), key + ' sounds at ' + hz + ' Hz: ' + sounds.join())
        visited.push([key, hz, moving.size, sounds])
        target = null
      }
    }
    const gl = renderer.getContext()
    check(gl.getError() === gl.NO_ERROR, 'WebGL error')
    return visited
  })
  console.log(JSON.stringify(report))
  assert.deepEqual(errors, [])
} finally { await browser.close() }
