// Small physical reactions don't spend the one big gag of the same prop.
// Stand in front of a real instance of each one and use the regular key.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 960, height: 540 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, THREE, input } = clod
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const wait = (n = 1) => step(n, 1 / 60, false)
    wait(8)
    // Clear the queue. A customer between us and the machine should
    // take the hit, but here we are testing the machine.
    const quiet = () => {
      const { streets, traffic } = g.town.life
      streets.step = () => {}
      for (const c of streets.people) c.actor.leave()
      traffic.most = 0
      for (const d of traffic.drivers) d.car.leave()
      wait(3)
    }
    quiet()
    const heard = [], pieces = [], hits = [], actor = g.walker
    const start = (x, z, heading = 0, y = .31) => {
      g.stroll(new THREE.Vector3(x, y, z), heading, false, () => {})
      wait(38)
      const f = g.state.fling.foot, hit = f.then.smack
      f.then.smack = target => { hits.push(target.thing); hit(target) }
      heard.length = hits.length = pieces.length = 0
    }
    const sms = (n = 33) => { input.press('KeyQ'); input.release('KeyQ'); wait(n) }
    const play = g.sound.play.bind(g.sound), burst = g.particles.burst.bind(g.particles)
    g.sound.play = (e, o) => {
      if (o?.at && actor.pos.distanceTo(o.at) < 5) heard.push(e)
      play(e, o)
    }
    g.particles.burst = (kind, at, opts) => {
      if (actor.pos.distanceTo(at) < 5) pieces.push(kind)
      burst(kind, at, opts)
    }
    const need = (ok, what) => {
      if (!ok) throw new Error(what + ' ' + JSON.stringify({ p: actor.pos, heard, pieces, hits: hits.map(t => t.name) }))
    }
    const tins = () => g.physics.things.filter(t => t.name === 'Fizzo can' && t.state !== 'gone')
    start(-6.28, 13.9, -Math.PI / 2)
    input.press('KeyW')
    wait(16)
    input.release('KeyW')
    wait(12)
    need(!tins().length, 'Already out of the machine')
    sms(13)
    need(tins().length === 0, 'The can beat the dispenser')
    sms(13)
    const first = tins()[0]
    need(tins().length === 1 && first.body.linvel().x > .65 && heard.includes('fizz'), 'Did not get a drink')
    wait(7)
    sms()
    need(tins().length === 1 && heard.includes('denied'), 'Did not have to wait for the mechanism')
    for (let i = 0; i < 4; i++) sms(60)
    need(tins().length === 4 && !hits[0].knocked && actor.on, 'Wrong stock or the tank went up')
    const { x, y, z } = first.body.translation()
    need(Math.hypot(x + 7.626, z - 13.64) > .41 && y < .4, 'The drink did not roll ' + JSON.stringify(first.body.translation()))
    const cans = tins().length
    start(5.8, 14.98)
    sms()
    need(pieces.includes('paper') && heard.includes('paper') && !hits[0]?.knocked, 'No mail')
    start(6.4, 29.4, Math.PI / 2)
    sms()
    need(heard.includes('ring') && !hits[0].knocked && actor.on, 'Phone did not ring or the shortcut was spent')
    start(-15, -70.25)
    sms(14)
    need(heard.includes('creak') && pieces.includes('leaf') && hits[0]?.state === 'home', 'Tree did not shake')
    const tree = g.town.site.trees.all.find(t => t.thing === hits[0])
    need(tree.jolt > .7, 'No kick in branches')
    wait(65)
    need(!tree.jolt, 'Did not settle')
    const row = g.town.site.trees.all.find(t => t.tall && t.thing.home.p.x > 0 && Math.abs(t.thing.home.p.z - 20) < .5)
    need(row && !row.crop, 'Avenue growing apples')
    start(row.thing.home.p.x, row.thing.home.p.z + .69)
    sms(14)
    need(hits[0] === row.thing && row.jolt > .7 && pieces.includes('leaf'), 'Poplar did not shake')
    start(95.83, 15, Math.PI / 2)
    sms(17)
    need(hits[0]?.name === 'Prize geraniums' && pieces.includes('leaf') && heard.includes('paper')
      && !hits[0].knocked, 'No petals')
    start(-2.41, -21.65, -Math.PI / 2)
    sms(14)
    const car = hits[0]
    need(heard.includes('alarm') && car?.spec.axles?.hazards.visible && !car.spec.burning(), 'No alarm')
    const flashes = []
    for (let i = 0; i < 90; ++i) {
      wait()
      const v = car.spec.axles.hazards.visible
      if (flashes.at(-1) !== v) flashes.push(v)
    }
    need(flashes.length === 6 && !flashes.at(-1) && !car.spec.axles.braking, 'Stop lights or stuck flashers ' + flashes)
    // Take a turn between timed geysers.
    g.town.spout.time.value = 2
    start(0, -59.64, 0, .61)
    sms()
    need(actor.on && !g.state.fling.marks.has('geyser') && !g.town.spout.erupting, 'Tapping the duck paid for a geyser')
    need(heard.includes('quack') && g.town.spout.peal.value.z > 2 && !g.town.spout.highDive, 'No spray')
    g.town.reset()
    quiet()
    need(!tins().length, 'Drink survived reset')
    start(-7.16, 13.9, -Math.PI / 2)
    sms()
    need(tins().length === 1, 'Empty machine after reset')
    const restocked = tins().length
    // Two of the cables start beneath shop awnings. Reach both on foot
    // and interrupt each burn, then light the third beside the plaza.
    // The drawn lamp base is wider than the collision pole.
    const obstacles = g.physics.things.filter(t => t.name === 'Oil drum' || t.name === 'Lamp post')
    for (const { cable } of g.town.fuses.cords) {
      for (const p of cable.rings) for (const t of obstacles) {
        const { x, z } = t.home.p
        need(Math.hypot(p.x - x, p.z - z) > (t.name === 'Oil drum' ? .44 : .35), 'Cable clipped ' + t.name)
      }
    }
    let lit = 0
    for (const [x, z, yaw] of [[-6.5, 12.2, -Math.PI / 2], [6.3, 5.4, Math.PI / 2], [5.3, -50.4, Math.PI / 2]]) {
      g.town.reset()
      quiet()
      need(!g.town.fuses.burning, 'A spark survived reset')
      start(x, z, yaw)
      sms(22)
      need(hits[0]?.name.includes('not TNT') && heard.includes('fizz') && g.town.fuses.burning, 'Did not light cable')
      need(g.save.secrets.filter(id => id === 'fuse').length === 1, 'Red Cable missing or awarded twice')
      lit++
    }
    return { cans, flashes, restocked, lit }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
