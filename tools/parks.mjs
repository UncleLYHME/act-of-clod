import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 987, height: 564 })
  console.log(await page.evaluate(() => {
    const { g, town, need, input, stand, wait, tap, until } = bay
    bot.clean()
    input.use('keys')
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.35)
    bay.subject = (f, gap = 1.11) => {
      const yaw = f.entryYaw ?? f.yaw
      const foot = stand(f.at.x + gap * Math.sin(yaw), f.at.z + gap * Math.cos(yaw), -yaw)
      need(f === foot.visit.focus, 'missed ' + f.thing.name + ' ' +
        JSON.stringify([f.at, f.yaw, g.moment, g.walker.pos, foot.visit.focus?.at]))
      return foot
    }
    bay.act = (name, verb, device = tap) => {
      const f = town.fixtures.all.find(f => f.machine?.tip === name)
      const foot = bay.subject(f, 1)
      need(g.moment.operate === verb, name + ' expected ' + verb + ', ' + JSON.stringify(g.moment))
      device()
      need(foot.visit.operator, 'missed button at ' + name)
      until(() => !foot.visit.operator, 2.4, 'hand stayed up at ' + name)
      return f.machine
    }
    bay.sounds = []
    const play = g.sound.play.bind(g.sound)
    g.sound.play = (name, o) => { bay.sounds.push(name); play(name, o) }
    // Walk all the way through the school, out its front and down the avenue.
    stand(904, -85.95, Math.PI)
    input.press('KeyW')
    until(() => g.walker.pos.z > -38, 22, 'school walk blocked')
    input.release('KeyW')
    wait(.33)
    return ['field to park', g.walker.pos]
  }))
  await shot('promenade')
  if (process.env.OUT) {
    for (const [file, x, z, yaw] of [
      ['roses', 680, 200, -.062], ['bandstand', 881, -10, 0], ['pond', 853.5, -5.7, -.549],
      ['frog', 950, -10, -.13], ['tables', 917, -12, .23], ['cycles', 880.6, -59.4, -.042],
    ]) {
      await page.evaluate(([x, z, yaw]) => { bay.stand(x, z, yaw); bay.wait(.4) }, [x, z, yaw])
      await shot(file)
    }
  }
  console.log(await page.evaluate(() => {
    const { g, town, pressB, need, tap, wait, until } = bay
    const seats = town.fixtures.all.filter(f => f.thing.name === 'Picnic table')
    const which = seats[0].thing
    for (const f of seats.filter(f => f.thing === which)) {
      const foot = bay.subject(f)
      tap()
      until(() => foot.sitting?.settled, 1.5, 'did not sit down')
      need(Math.cos(f.yaw - g.walker.yaw) > .99, 'back to table')
      tap()
      wait(.81)
      const p = g.walker.pos
      const away = (p.x - f.at.x) * Math.sin(f.entryYaw) + (p.z - f.at.z) * Math.cos(f.entryYaw)
      need(!foot.sitting && g.walker.grounded && away > .37, 'standing in the table ' + JSON.stringify(p))
    }
    const bench = town.fixtures.all.find(f => f.thing.name === 'Memorial bench' && f.at.x < 100)
    const sit = bay.subject(bench)
    pressB()
    wait(.8)
    need(sit.sitting?.settled, 'missed the old bench')
    pressB()
    wait(.7)
    need(!sit.sitting && g.walker.grounded, 'stuck at the old bench')
    bay.act('Upright piano', 'Play')
    bay.act('Drum kit', 'Play')
    need(bay.sounds.includes('drums') && bay.sounds.includes('piano'), 'silent instruments')
    need(town.sheltered(g.walker.pos), 'rain in the bandstand')
    return ['four places at the table, old benches, live instruments', seats.length]
  }))
  await shot('drumkit')
  await page.evaluate(() => {
    const { town, wait, act, need, pressB } = bay
    for (const name of ['Rose fountain', 'Splash pad']) {
      const { water } = town.east.parks, { jets } = name === 'Splash pad' ? water.frog : water.rose
      need(jets.visible, 'dry ' + name)
      act(name, 'Turn off')
      wait(.45)
      need(!jets.visible, 'valve stuck open')
      act(name, 'Turn on', pressB)
      wait(.72)
      need(jets.visible, 'valve stuck shut')
    }
  })
  await shot('valve')
  console.log(await page.evaluate(() => {
    const { T, town, act, need, until } = bay, { water, lake } = town.east.parks
    need(water.spray(new T.Vector3(949, .01, -17), .45), 'dry shower')
    need(water.wade(new T.Vector3(683, .27, 188), .47), 'dry rose basin')
    need(lake.wade(new T.Vector3(854, 0, -17), .57), 'dry pond')
    const m = act('Duck pond', 'Feed ducks')
    until(() => lake.gathered > .12, 15, 'did not come to feed')
    const flock = lake.birds.map(b => b.body.body.translation())
    need(flock.every(p => Math.hypot(p.x - 847, p.z + 9.7) < 3.5), 'ducks did not reach grain')
    need(!m.verb, 'double feeding')
    clod.camera.updateMatrixWorld()
    const points = flock.map(p => new T.Vector3(p.x, p.y, p.z).project(clod.camera))
    need(points.every(p => Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1),
      'ducks off screen ' + JSON.stringify(points))
    return ['swimmers', flock.length, 'jets', water.rose.jets.geometry.instanceCount, water.frog.jets.geometry.instanceCount]
  }))
  await shot('feeding')
  await page.evaluate(() => {
    const { town, wait, need } = bay, { lake, water } = town.east.parks
    wait(3.2)
    const feeder = town.fixtures.all.find(f => f.machine?.tip === 'Duck pond')
    need(feeder.machine.verb === 'Feed ducks', 'feeder locked')
    const adult = lake.birds[0].body
    adult.loosen()
    water.frog.post.loosen()
    wait(.71)
    need(!water.frog.jets.visible && adult.state !== 'home', 'stale hose or duck')
    town.reset()
    wait(.15)
    need(water.frog.jets.visible && water.rose.jets.visible && adult.state === 'home', 'failed reset')
  })
  console.log(await page.evaluate(() => {
    const { g, town, need, stand, wait, T } = bay
    g.setting({ time: 'night', weather: 'clear' })
    stand(904, -24)
    wait(.37)
    const { lamps } = town.site, { pools } = g.climate
    need(pools.visible && pools.count === lamps.length && pools.count <= pools.instanceMatrix.count,
      'night lamp capacity ' + JSON.stringify([lamps.length, pools.count, pools.instanceMatrix.count]))
    const i = lamps.findLastIndex(l => l.home.p.x > 800 && l.state === 'home')
    need(i > 63, 'missing east bank lamps')
    const m = new T.Matrix4()
    pools.getMatrixAt(i, m)
    need(Math.abs(m.elements[12] - lamps[i].home.p.x) < .001, 'missing park light')
    lamps[i].loosen()
    wait(.12)
    pools.getMatrixAt(i, m)
    need(!m.elements[0], 'knocked lamp still glowing')
    return ['lamps after dark', lamps.length]
  }))
  await shot('after-dark')
  console.log('Park OK at', hz)
})
