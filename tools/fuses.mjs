// Stand on the red cable, step across it in either direction and clear
// the same section in a jump. A spark consumes the fuse, not its casing.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
const { browser, page, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const results = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    const { town, walker: w } = g, { streets, traffic } = town.life
    const wait = (n = 1, hz = 60) => step(n, 1 / hz, false)
    const quiet = () => {
      streets.step = () => {}
      for (const { actor } of streets.people) actor.leave()
      traffic.most = 0
      for (const d of traffic.drivers) d.car.leave()
      wait(5)
    }
    quiet()
    const result = []
    // Both feet can be on the ground while the capsule is on the cord.
    // Look at the real shoes on asphalt, the plaza and the sidewalk.
    for (const [i, pick] of [[0, p => Math.abs(p.z + 5.7) < .12],
      [2, p => p.x > 10 && Math.hypot(p.x, p.z + 62) < 10.96],
      [0, p => Math.abs(p.z - 6.4) < .12]]) {
      const rings = town.fuses.cords[i].cable.rings, j = rings.findIndex(pick)
      const p = rings[j], along = rings[j + 1].clone().sub(rings[j - 1]).setY(0).normalize()
      const across = new T.Vector3(along.z, 0, -along.x)
      for (const dx of [-.79, -.12, 0, .12, .79]) {
        const at = p.clone().addScaledVector(across, dx).setY(.43)
        g.stroll(at, Math.PI - Math.atan2(along.x, along.z), false, () => {})
        wait(36)
        const ground = i === 2 ? Math.hypot(at.x, at.z + 62) < 11 ? .19 : .14 : p.y - .047
        const levels = ['shinL', 'shinR'].map(part => {
          const shoe = g.doll.feet[part]
          shoe.updateWorldMatrix(true, false)
          return new T.Vector3(0, -.071, .064).applyMatrix4(shoe.matrixWorld).y
        }).sort((a, b) => a - b)
        const upper = Math.abs(dx) === .12 ? p.y + .047 : ground
        if (Math.abs(levels[0] - ground) > .013 || Math.abs(levels[1] - upper) > .013)
          throw Error('Shoe clearance ' + JSON.stringify({ i, j, at, dx, levels, ground, upper }))
      }
    }
    // Follow each street crossing both ways. Losing contact between
    // the high and low ends of the cable used to pop the hips 14 cm.
    for (const i of [0, 1]) for (const edge of [-3.9, -12.1]) for (const side of [-1, 1]) {
      const rings = town.fuses.cords[i].cable.rings
      const j = rings.findIndex(p => Math.abs(p.z - edge) < .075)
      const way = rings[j + 2].clone().sub(rings[j - 2]).setY(0).normalize().multiplyScalar(side)
      g.stroll(rings[j].clone().addScaledVector(way, -.85).setY(.51), Math.PI - Math.atan2(way.x, way.z), false, () => {})
      wait(48)
      const hip = () => g.doll.layers.pelvis[0].getWorldPosition(new T.Vector3()).y
      let last = hip()
      input.press('KeyW')
      for (let t = 0; t < 40; ++t) {
        wait()
        const y = hip()
        if (Math.abs(y - last) > .08) throw Error('Hip pop ' + JSON.stringify({ i, edge, side, t, y, last }))
        last = y
      }
      input.release('KeyW')
      if ((w.pos.z - edge) * Math.sign(way.z) < .38) throw Error('Did not cross kerb along wire')
    }
    for (const [i, d, hz] of [[0, 4.3, 30], [1, 2.6, 60], [2, 6.3, 120]]) {
      const line = town.fuses.cords[i].cable
      const p = line.at(d), a = line.at(d + .1).sub(line.at(d - .1))
      for (const side of [-1, 1]) for (const action of ['walk', 'run', 'jump']) {
        const yaw = Math.atan2(a.x, a.z) + side * Math.PI / 2
        const way = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
        g.stroll(p.clone().addScaledVector(way, action === 'jump' ? -.66 : -.82), Math.PI - yaw, false, () => {})
        wait(Math.round(.5 * hz), hz)
        let height = -1, travel = -1
        input.press('KeyW')
        if (action === 'run') input.press('ShiftLeft')
        if (action === 'jump') { input.press('Space'); input.release('Space') }
        for (let t = 0; t < hz && travel < .46; ++t) {
          wait(1, hz)
          travel = w.pos.clone().sub(p).dot(way)
          if (Math.abs(travel) < .19) height = Math.max(height, w.pos.y - .88 - (p.y - .047))
        }
        input.release('ShiftLeft')
        input.release('KeyW')
        if (travel < .3 || height < (action === 'jump' ? .53 : .068) ||
            action !== 'jump' && height > .15 || town.fuses.burning) {
          throw Error(JSON.stringify({ i, side, action, travel, height, at: w.pos, p }))
        }
        result.push([i, side, action, Math.round(1000 * height)])
      }
    }
    g.stroll(new T.Vector3(-6.5, .29, 12.2), -Math.PI / 2, false, () => {})
    wait(36)
    input.press('KeyQ')
    input.release('KeyQ')
    wait(23)
    if (!town.fuses.burning) throw Error('No spark at struck crate')
    wait(225)
    const p = town.fuses.cords[0].cable.at(6.7)
    const stand = () => {
      g.stroll(p.clone().setY(.51), 0, false, () => {})
      wait(50)
      if (Math.abs(w.pos.y - .88 - p.y - .047) > .02) throw Error('Missing casing ' + JSON.stringify({ p, at: w.pos, under: w.underfoot?.name }))
    }
    stand()
    town.reset()
    quiet()
    stand()
    // Neither the bent crossing nor the exposed wire is a car ramp.
    g.play('roam')
    quiet()
    wait(26)
    input.press('KeyC')
    input.release('KeyC')
    wait()
    bot.transfer(true)
    const { body } = g.state.fling.foot.drive.car
    body.setTranslation({ x: -13, y: .69, z: -5.86 }, true)
    body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2), true)
    body.setLinvel(new T.Vector3(), true)
    body.setAngvel(new T.Vector3(), true)
    wait(25)
    body.setLinvel({ x: 16, y: 0, z: 0 }, true)
    input.press('KeyW')
    for (let i = 0; i < 26; ++i) {
      wait()
      const q = body.rotation()
      if (Math.hypot(q.x, q.z) > .014 || Math.abs(body.linvel().y) > .19) throw Error('Wheel jumped on cable')
    }
    input.release('KeyW')
    if (body.translation().x < -6.5 || town.fuses.burning) throw Error('Did not drive past the cable')
    return result
  })
  assert.deepEqual(errors, [])
  console.log('PASS', results)
} finally { await browser.close() }
