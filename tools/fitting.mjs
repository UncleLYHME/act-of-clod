// Visit the tailor at eye level. Read the picture, then strike the
// mirror off centre so a canned crack or a frozen reflection will fail.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 832, height: 468 })
try {
  const report = await page.evaluate(() => {
    const { game: g, input, step, camera, post, renderer, THREE: T } = clod
    const check = (ok, why) => { if (!ok) throw Error(why) }
    const wait = n => step(n, 1 / 60, false)
    bot.clean()
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    const { life, site } = g.town, { glass, indoors, lights } = life
    life.wild = false
    g.town.reset()
    wait(8)
    const { thing, piece, suite } = glass.screens.find(m => m.suite.front && m.suite.through)
    const { pane, target } = glass, u = pane.material.uniforms
    const { p, q } = thing.home
    const warm = performance.now()
    glass.warm(renderer, g.doll.root, g.ragdoll.position(new T.Vector3()))
    const warmed = renderer.properties.get(glass.pass.overrideMaterial).programs.size
    const warmMs = Math.round(performance.now() - warm)
    check(!indoors.rear && !pane.visible && warmed >= 3, 'missing or visible rehearsal')
    const face = (d, x) => {
      const eye = new T.Vector3(x, 0, d).applyQuaternion(q).add(p).setY(suite.spot(0, 0).y)
      g.stroll(eye, Math.atan2(p.x - eye.x, eye.z - p.z), false, () => {})
      wait(58)
      check(pane.visible && g.rig.reveal < .05 && !thing.knocked, 'expected a first-person fitting')
    }
    const picture = () => {
      const before = renderer.getRenderTarget()
      post.render(1 / 60, true)
      check(renderer.getRenderTarget() === before, 'reflection stole the screen')
      const pixels = new Uint8Array(target.width * target.height * 4)
      renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels)
      return pixels
    }
    const compare = () => {
      // The rest of the room stays put. Count only pixels covered by the player.
      const actor = picture()
      glass.visitor = undefined
      const empty = picture()
      glass.visitor = g.doll.root
      let centre = 0, count = 0
      for (let i = 0; i < actor.length; i += 4) {
        if (Math.abs(actor[i] - empty[i]) + Math.abs(actor[i + 1] - empty[i + 1]) + Math.abs(actor[i + 2] - empty[i + 2]) < 20) continue
        count++
        centre += 1 - (i / 4 % target.width) / target.width
      }
      check(count > target.width * target.height * .095, 'the visitor disappeared from the glass')
      return { count, centre: +(centre / count).toFixed(3) }
    }
    face(1.67, -.16)
    const a = compare()
    face(1.67, .16)
    const b = compare()
    check(b.centre > a.centre + .2, 'stepping sideways left a stationary or inverted image')
    check(glass.left.w > .8 && glass.right.w > .8, 'feet ungrounded')
    // An unobstructed customer crossing the window, entirely behind
    // the first-person camera. Nobody interrupts the walk to wave.
    face(.94, 0)
    const customer = life.residents.people.find(r => r.actor.up && !r.stops[r.i]?.on)
    const { actor } = customer, claimant = site.events.claimant
    const stop = { x: -.94, z: 1.9, yaw: suite.yaw, act: 'stand', secs: [99, 99], prop: 'none', on: null, window: false }
    Object.assign(customer, { suite, i: 0, walking: true, stops: [stop], pace: 'walk', plan: null, before: null, near: -1, scare: 0 })
    actor.at.copy(suite.spot(-.94, .75))
    actor.place()
    const stride = new Set()
    try {
      site.events.claimant = () => null
      for (let i = 0; i < 13; i++) {
        wait(1)
        check(!indoors.sees(actor.fig.p) && indoors.inMirror(actor.fig.p), 'customer outside test view')
        stride.add(actor.fig.limbs.legL)
      }
      picture()
      check(stride.size > 10, 'customer slides past the mirror on frozen legs')
      check(renderer.properties.get(glass.pass.overrideMaterial).programs.size === warmed, 'first fitting compiled a new shader')
    } finally { site.events.claimant = claimant }
    g.town.reset()
    face(1.67, 0)
    const behind = camera.clone()
    behind.position.set(0, 0, -1).applyQuaternion(q).add(p)
    behind.lookAt(p)
    behind.updateMatrixWorld()
    glass.aim(behind, lights)
    check(!pane.visible && !indoors.rear, 'reflected out of the wood')
    site.goods.hide(piece, true)
    glass.aim(camera, lights)
    check(!pane.visible, 'mirror outlived its frame')
    site.goods.hide(piece, false)
    const heard = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (key, o) => {
      // A window or a bottle elsewhere in town can break on the same tick.
      if (key === 'glass' && o?.at && p.distanceToSquared(o.at) < .1 ** 2) heard.push(key)
      play(key, o)
    }
    const strikes = []
    for (const offset of [-.14, .14]) {
      face(.76, offset)
      check(!u.broken.value && u.hit.value.x === .5 && u.hit.value.y === .5, 'reset left a chip behind')
      const foot = g.state.fling.foot, smack = foot.then.smack
      let hit
      foot.then.smack = contact => {
        check(contact.thing === thing, 'wrong contact')
        hit = contact.at.clone().sub(thing.body.translation()).applyQuaternion(new T.Quaternion().copy(thing.body.rotation()).invert())
        smack(contact)
      }
      input.press('KeyQ')
      input.release('KeyQ')
      wait(9)
      check(!u.broken.value, 'glass cracked during wind-up')
      wait(3)
      check(hit && thing.knocked && u.broken.value, 'a smack left the mirror intact')
      check(heard.length === strikes.length + 1, 'expected one shatter at the mirror for each smack')
      const point = u.hit.value.clone(), { width, height } = pane.geometry.parameters
      const onGlass = new T.Vector3((point.x - .5) * width, (point.y - .5) * height + .024, .044)
      check(Math.sign(point.x - .5) === Math.sign(offset) && onGlass.distanceTo(hit) < .002, 'fracture missed the palm')
      wait(19)
      check(pane.visible && u.hit.value.equals(point) && Math.abs(pane.matrix.elements[9]) > .1, 'fracture left the tipping glass')
      picture()
      strikes.push(point.toArray())
      g.town.reset()
      wait(4)
    }
    check(heard.length === 2, 'expected one shatter per impact, got ' + heard.length)
    const gl = renderer.getContext()
    check(gl.getError() === gl.NO_ERROR, 'WebGL error')
    return { a, b, warmMs, warmed, poses: stride.size, strikes, heard }
  })
  console.log(JSON.stringify(report))
  assert.deepEqual(errors, [])
} finally { await browser.close() }
