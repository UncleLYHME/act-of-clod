// Sample the animated garment and a few controlled streaks through
// the real weather shader. Use C at both doors and get the hat wet.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { WASH } from '../src/world/layout.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 896, height: 504 })
try {
  const result = await page.evaluate(({ x, start }) => {
    bot.clean()
    const { game: g, input, THREE: T, step, renderer } = clod
    const w = g.walker, c = g.climate
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = k => { input.press(k); input.release(k) }
    const at = (u, y, v, yaw = 0) => { g.stroll(new T.Vector3(u, y, v), yaw, false, () => {}); wait(42) }
    const sky = weather => g.setting({ time: 'day', weather })
    const outfit = { hat: 'teacosy', body: 'knit', feet: 'slippers' }
    const dress = clothes => {
      bot.seat('nana', clothes)
      sky('clear')
      g.play('roam')
      wait(12)
      at(0, .12, 28)
    }
    const cloth = () => g.doll.damp
    const wool = () => cloth().panels.filter(p => p.part === 'wool')
    const levels = () => wool().map(p => +p.level.toFixed(3))
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ at: w.pos, level: cloth().level, open: cloth().brolly?.opening }))
    }
    dress(outfit)
    sky('rain')
    wait(191)
    const soaked = levels()
    need(soaked.length === 2 && soaked.every(l => l > .4), 'dry hat or jumper without umbrella')
    dress({ ...outfit, back: 'brolly' })
    const b = cloth().brolly
    sky('rain')
    wait(191)
    need(!cloth().level && wool().length === 2 && b.shade, 'leak through raised canopy')
    // Two vertical streaks, one below the centre, one beside the rim.
    const rain = c.rain.material.clone(), geom = c.rain.geometry.clone()
    const target = clod.post.body.clone(), scene = new T.Scene()
    target.setSize(128, 96)
    const camera = clod.camera.clone()
    camera.quaternion.identity()
    camera.fov = 31.5
    camera.aspect = 128 / 96
    camera.updateProjectionMatrix()
    const p = b.shade.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, -1.51, 0))
    const u = rain.uniforms
    camera.position.copy(p).add(new T.Vector3(0, .45, 4))
    u.uTime.value = 0
    u.eye.value.copy(camera.position)
    u.drift.value.set(0, 0)
    u.show.value = 1
    const drops = [0, 0, 1.1, 1.1].flatMap(dx => p.clone().add(new T.Vector3(dx, 0, 0)).divide(u.box.value).toArray())
    geom.getAttribute('position').array.set(drops)
    geom.setDrawRange(0, 4)
    const lines = c.rain.clone()
    lines.geometry = geom
    lines.material = rain
    lines.frustumCulled = false
    scene.add(lines)
    const pixels = new Uint8Array(128 * 96 * 4)
    const draw = () => {
      renderer.clear()
      renderer.render(scene, camera)
      renderer.readRenderTargetPixels(target, 0, 0, 128, 96, pixels)
      return pixels.filter((v, i) => !(i % 4) && v > 10).length
    }
    const old = renderer.getRenderTarget(), color = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha()
    renderer.setRenderTarget(target)
    renderer.setClearColor(0)
    const shaded = draw()
    u.span.value = 0
    const bare = draw()
    renderer.setRenderTarget(old)
    renderer.setClearColor(color, alpha)
    geom.dispose()
    rain.dispose()
    target.dispose()
    need(shaded > 22 && bare === 2 * shaded, 'streaks ' + JSON.stringify({ shaded, bare }))
    input.press('KeyW')
    input.press('ShiftLeft')
    wait(100)
    input.release('KeyW')
    input.release('ShiftLeft')
    const running = levels()
    need(cloth().level > .05 && Math.min(...running) < .01, 'no shelter change on a sprint')
    at(x + 1.68, .18, start + .43, -Math.PI / 2)
    const drive = g.state.fling.foot.drive
    tap('KeyC')
    wait()
    need(drive.intent.pending && b.opening === 1, 'folded before confirming entry')
    tap('KeyC')
    let folded = 0, shut = 0
    for (let n = 1; n <= 212; ++n) {
      wait()
      if (!b.opening && !folded) folded = n
      if (drive.car && !drive.busy) { shut = n; break }
    }
    need(folded > 1 && folded <= 20 && shut > folded, 'car entry')
    const level = cloth().level
    wait(48)
    need(!b.opening && cloth().level < level, 'rain through car')
    tap('KeyC')
    wait()
    bot.transfer(false)
    wait(45)
    need(b.opening === 1, 'packed after car exit')
    const door = g.town.buildings[4].shell.doors.find(d => d.outside).thing
    const dir = new T.Vector3(0, 0, -1).applyQuaternion(door.home.q)
    at(...door.home.p.clone().setY(.76).addScaledVector(dir, -1.03).toArray(), Math.atan2(dir.x, -dir.z))
    const gate = g.state.fling.foot.doorway
    need(!b.opening && gate.action === 'Open' && gate.nearby === door, 'packed at threshold')
    tap('KeyC')
    let stopped = 0, close = 0
    for (let n = 1; n <= 345; ++n) {
      if (n === 20) input.press('KeyW')
      wait()
      need(!b.opening, 'deployed in doorway')
      if (!stopped && w.pos.clone().sub(door.home.p).dot(dir) > .51) {
        stopped = n
        input.release('KeyW')
      }
      if (stopped && !close && n > stopped + 5 && gate.action === 'Close') {
        tap('KeyC')
        close = n
      }
    }
    const inside = w.pos.clone().sub(door.home.p).dot(dir)
    need(close && !g.town.doors.swing(door) && g.guide.inside && inside > .5, 'building entry ' + JSON.stringify({
      name: door.name, close, stopped, inside, action: gate.action, swing: g.town.doors.swing(door)?.progress }))
    sky('clear')
    g.play('roam')
    wait(10)
    at(7, .05, -161.4)
    need(cloth().level === 1 && b.opening === 1, 'umbrella kept slippers dry in the sea')
    g.play('roam')
    wait(10)
    need(!cloth().level && !b.stow, 'retry')
    return { soaked, shaded, bare, running, folded, shut, close }
  }, WASH)
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally {
  await browser.close()
}
