// A player has to be able to stand on the round top, jump, and still
// find it under them. A strike from the side should make it roll.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const trace = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, THREE, input } = clod
    const wait = n => step(n, 1 / 60, false)
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(15)
    const all = g.physics.things.filter(t => t.name === 'Hay, round')
    const bale = all.find(t => t.home.p.x === 40), other = all.find(t => t.home.p.x === -40)
    const { home, spec: { object } } = bale
    const point = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(home.q).add(home.p)
    const sounds = [], straw = []
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify([sounds, straw, object.position, g.walker.pos]))
    }
    const play = g.sound.play.bind(g.sound), burst = g.particles.burst.bind(g.particles)
    g.sound.play = (name, o) => {
      if (name === 'chaff' && home.p.distanceTo(o.at) < 2) sounds.push({ at: o.at.clone(), k: o.k })
      play(name, o)
    }
    g.particles.burst = (bit, p, o) => {
      if (bit === 'leaf' && home.p.distanceTo(p) < 2) straw.push(p.clone())
      burst(bit, p, o)
    }
    const start = (x, y, z) => {
      g.stroll(point(x, y, z), -bale.spec.ry, false, () => {})
      wait(44)
      sounds.length = straw.length = 0
    }
    const jump = () => { input.press('Space'); wait(1); input.release('Space') }
    start(0, -.725, 2.5)
    input.press('KeyW')
    jump()
    wait(44)
    input.release('KeyW')
    wait(62)
    need(g.walker.underfoot === bale && !bale.moving && !bale.knocked, 'rolled underfoot')
    need(sounds.length && straw.length && sounds[0].at.y > 1.1, 'soft landing missed the hay')
    sounds.length = straw.length = 0
    jump()
    wait(76)
    need(g.walker.underfoot === bale && !bale.displaced && sounds.length && sounds[0].at.y > 1.2, 'second jump')
    start(0, -.725, 1.328)
    input.press('KeyQ')
    input.release('KeyQ')
    wait(90)
    const rolled = object.position.distanceTo(home.p)
    need(bale.knocked && rolled > .55 && Math.abs(.75 * object.quaternion.angleTo(home.q) - rolled) < .033, 'slid instead of rolling')
    need(sounds.length === 1 && straw.length === 1 && straw[0].distanceTo(sounds[0].at) < .01, 'hand contact')
    g.play('roam')
    wait(17)
    need(all.every(t => !t.displaced), 'left a bale loose')
    start(2, -.725, 1)
    // Send one of the other rolls into this one. The contact is the
    // shared sound source even though both bundles receive a strike.
    other.loosen()
    other.body.setTranslation(point(0, .045, 3.18), true)
    other.body.setRotation(home.q, true)
    other.body.setLinvel(point(0, 0, -9).sub(home.p), true)
    g.state.fling.blame.on(other, true)
    wait(39)
    need(bale.knocked && bale.moving && sounds.length === 1, 'missed or doubled bale impact')
    const hit = sounds[0].at.sub(home.p).applyQuaternion(home.q.clone().invert())
    need(Math.abs(hit.z - .75) < .13 && Math.abs(hit.x) <= .66, 'sound inside a bale')
    g.play('roam')
    wait(17)
    start(8, -.725, 1)
    g.state.fling.explode(point(0, 0, -3), .14)
    wait(12)
    need(bale.moving && sounds.length, 'missed blast')
    const blast = sounds[0].at.clone().sub(home.p).applyQuaternion(home.q.clone().invert())
    need(Math.abs(blast.z + .75) < .01 && Math.abs(blast.x) < .01, 'straw missed the blast face')
    return { count: all.length, rolled, hit, blast }
  })
  assert.deepEqual(errors, [])
  console.log('Hay bales', trace)
} finally { await browser.close() }
