// Enter on foot from each street. The gate should yield to the
// shoulder, the railing to a car and the brass duck to a free hand.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 780, height: 456 })
try {
  const evidence = await page.evaluate(() => {
    bot.clean()
    const { game: g, input, step, camera, THREE: T } = clod
    const { town, walker: w, physics } = g, p = w.pos
    const cues = [], audio = g.sound.play.bind(g.sound)
    g.sound.play = (key, opts) => { cues.push(key); audio(key, opts) }
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ p, floor: w.underfoot?.name, cues: cues.slice(-12) }))
    }
    const wait = (n = 1) => step(n, 1 / 60, false)
    const at = (x, z, yaw) => {
      town.reset()
      wait(4)
      g.stroll(new T.Vector3(x, .16, z), yaw, false, () => {})
      wait(43)
      cues.length = 0
    }
    const slap = () => { input.press('KeyQ'); input.release('KeyQ'); wait(16) }
    const sole = new T.Vector3()
    let fastest = 0, lowest = Infinity, checks = 0
    const gates = town.playground.gates
    need(gates.length === 2, 'missing entrance')
    for (const { leaf } of gates) {
      const { x, z } = leaf.home.p, face = z > 86 ? 1 : -1
      const arch = physics.things.find(t => t.name === 'Duck & Cover' && t.home.p.z === z)
      const bird = arch.spec.object.children.find(o => o.position.y > 3.5)
      for (const offset of [0, .839]) {
        at(x + offset, z + face * .697, face === 1 ? 0 : Math.PI)
        slap()
        need(cues.filter(c => c === 'quack').length === 1 && leaf.state === 'home', 'gate or post did not quack')
        need(Math.abs(bird.rotation.z) > .08, 'duck did not nod')
        wait(65)
        need(!bird.rotation.z, 'duck did not settle')
      }
      // Walk through without touching C. The spring must not slam the
      // bars across the camera when it is following through the gap.
      for (const side of [-1, 1]) {
        at(x, z + side * 2.476, side === 1 ? 0 : Math.PI)
        const eye = camera.position.clone()
        input.press('KeyW')
        for (let i = 0; i < 250; i++) {
          wait()
          if (Math.abs(p.z - z) < 1.2) {
            for (const leg of ['shinL', 'shinR']) {
              const shoe = g.doll.feet[leg]
              shoe.updateWorldMatrix(true, false)
              for (const toe of [-.1, .025, .187])
                lowest = Math.min(lowest, sole.set(0, -.071, toe).applyMatrix4(shoe.matrixWorld).y)
            }
            checks++
          }
          fastest = Math.max(fastest, camera.position.distanceTo(eye))
          eye.copy(camera.position)
          if ((p.z - z) * side < -6) break
        }
        input.release('KeyW')
        need((p.z - z) * side < -6 && cues.includes('hinge') && leaf.state === 'home', 'walk blocked')
        wait(125)
        need(!leaf.stirred && !town.doors.swing(leaf) && cues.includes('shut'), 'gate stayed open')
      }
      at(x, z + face * 2.476, face === 1 ? 0 : Math.PI)
      input.press('ShiftLeft')
      input.press('KeyW')
      wait(42)
      input.release('ShiftLeft')
      input.release('KeyW')
      need(leaf.state !== 'home' && cues.includes('clatter') && (p.z - z) * face < -1, 'gate survived sprint')
    }
    need(fastest < .28 && checks > 120 && lowest > .004, 'camera lurch or sunken feet ' + [fastest, lowest, checks])
    for (const [x, side] of [[-76.2, 1], [-44.68, -1]]) {
      at(x, 86.4, side * Math.PI / 2)
      input.press('KeyW')
      wait(65)
      input.release('KeyW')
      need((p.x - x) * side > 3.53, 'side path blocked')
    }
    const rails = physics.things.filter(t => t.name === 'Park railings')
    const rail = rails.find(t => Math.abs(t.home.p.x + 55.27) < .4 && t.home.p.z < 74)
    const { x, z } = rail.home.p
    at(x, z - .69, Math.PI)
    slap()
    need(rail.state === 'home' && cues.includes('clatter'), 'silent or weak railing')
    at(x + 6, z + 2, -Math.PI / 2)
    const car = town.parked.find(t => t.spec.axles)
    car.body.setTranslation(new T.Vector3(x, .71, z - 5.81), true)
    car.body.setRotation(new T.Quaternion(), true)
    car.body.setLinvel(new T.Vector3(0, 0, 19), true)
    wait(39)
    need(rail.state !== 'home' && cues.includes('clatter'), 'railing did not give way')
    town.reset()
    wait(6)
    need([...rails, ...gates.map(t => t.leaf)].every(t => t.state === 'home' && !t.stirred), 'park did not reset')
    return { checks, fastest, lowest, railings: rails.length }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', evidence)
} finally { await browser.close() }
