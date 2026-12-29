// Walk up, test the valve and shear off the whole post with the hatchback.
// The inlet is fixed in the road, even once the casting is loose.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 896, height: 504 })
try {
  const runs = await page.evaluate(rates => {
    const { game: g, step, input, camera, THREE: T } = clod
    const { town, walker, doll } = g, { works } = town.districts
    const { main, pumps, valve } = works, { jet, post } = main
    const { x, z } = post.home.p, { inspector } = valve
    let rate = 60
    const tick = (n = 1) => step(n, 1 / rate, false)
    const wait = seconds => tick(Math.round(seconds * rate))
    const tap = k => { input.press(k); input.release(k); tick() }
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (id, data) => { sounds.push(id); play(id, data) }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ rate, pos: walker.pos, at: inspector.at, act: inspector.act,
        post: post.state, valve: valve.last, jet: jet.state, blocked: jet.blocked }))
    }
    const begin = () => {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.wild = false
      town.life.lights.calm = false
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      wait(.38)
      need(!jet.root.visible && !jet.cut && !doll.damp.level && !valve.last &&
        post.state === 'home' && !main.cap.rotation.y, 'residue on reset')
      sounds.length = 0
    }
    const approach = (at, d, sign = 1) => {
      g.stroll(new T.Vector3(at.x - d * sign, .88, at.z), Math.PI / 2 * sign, false, () => {})
      wait(1.04)
    }
    for (const pump of pumps) {
      begin()
      const { p } = pump.post.home, aim = Math.sign(p.x)
      approach(p, .85, aim)
      need(works.hint(walker.pos) === 'Smack the hydrant', 'no invitation')
      const view = p.clone().setY(1.073).project(camera)
      need(Math.abs(view.x) > .114 && Math.abs(view.x) < .67 && Math.abs(view.y) < .57, 'hidden by head ' + view.toArray())
      tap('KeyQ')
      wait(.44)
      need(pump.jet.live && !pump.jet.cut && pump.cap.rotation.y > 2.7 && !doll.damp.level, 'valve or spray arrived too early')
      wait(.85)
      need(doll.damp.level > .48 && doll.head.squint && sounds.includes('clink') && sounds.includes('wash'), 'did not get wet')
      if (pump !== main) continue
      need(inspector.act === 'duck' && valve.last === 1, 'no reaction')
      wait(3.41)
      const foot = walker.pos.clone().setY(.058)
      need(!jet.live && works.splash(foot, 1) && !works.splash(foot.clone().setY(2), 1) &&
        !works.splash(foot.clone().setX(x + 4), 1) && !main.cap.rotation.y && !valve.last, 'failed to drain')
      tap('KeyQ')
      wait(.64)
      need(jet.flowing && jet.age < .59, 'could not retest')
    }
    begin()
    approach(valve.at, .662)
    tap('KeyQ')
    wait(.66)
    need(valve.last === 1 && jet.flowing && !jet.cut && !doll.damp.level, 'no water on valve strike')
    tap('KeyQ')
    let delta = 0
    for (let i = 0; i < 56; i++) {
      const before = jet.state.w
      tick()
      delta = Math.max(delta, Math.abs(jet.state.w - before))
    }
    need(jet.until < 1.64 && valve.last === 0 && !jet.flowing && !main.cap.rotation.y, 'failed to shut')
    // A bystander can watch the repair without interrupting it. Do
    // not let an idle greeting override the work order at the wheel.
    begin()
    approach(valve.at.clone().setZ(-114.18), 1.234)
    post.loosen()
    post.body.setTranslation({ x, y: 1, z: z + 3 }, true)
    let greeted = false
    for (let i = 0; i < 268; i++) {
      tick()
      if (jet.age > 1 && inspector.act === 'scratch') greeted = true
    }
    need(delta < .05 && !greeted && jet.until < 4.3, 'shutoff jumped ' + delta + ' or greeted ' + greeted)
    const runs = []
    for (const hz of rates) {
      rate = hz
      begin()
      tap('KeyC')
      bot.transfer(true)
      wait(.5)
      const { car } = g.state.fling.foot.drive, { body, spec: { axles } } = car
      const { blades } = town.site.cabins.rigs.get(car).dashboard
      const coat = () => town.wash.finish.finishes.get(car)
      body.setTranslation({ x, y: .719, z: z + 8.26 }, true)
      body.setRotation(new T.Quaternion(0, 1, 0, 0), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      wait(1.31)
      need(!jet.live && !axles.wet, 'started before impact')
      body.setLinvel({ x: 0, y: 0, z: -15 }, true)
      wait(.517)
      input.press('Space')
      let biggest = 0, tightened = false, cover = 0
      for (let i = 0; i < rate; i++) {
        tick()
        biggest = Math.max(biggest, blades[0].arm.rotation.z)
        if (jet.blocked.y === jet.age) cover++
      }
      input.release('Space')
      need(jet.live && jet.cut && post.state === 'loose' && post.home.p.distanceTo(post.body.translation()) > 2, 'hydrant held')
      need(cover > .67 * rate && jet.state.w > 2 && jet.root.position.x === x && jet.root.position.z === z, 'spray through roof')
      need(biggest > 1.5 && axles.wet > 1 && coat().y > .9 && !doll.damp.level, 'screen or paint stayed dry ' + biggest)
      input.press('KeyS')
      wait(1.27)
      input.release('KeyS')
      input.press('Space')
      const last = jet.blocked.y
      need(last < jet.age - .22 && jet.flowing && sounds.includes('geyser'), 'no jet after reversing')
      for (let i = 0; i < hz * 2.3; i++) {
        tick()
        if (inspector.act === 'tighten' && inspector.at.distanceTo(valve.at) < 1) tightened = true
      }
      input.release('Space')
      need(tightened && jet.until < 4.3 && !jet.flowing && !valve.last && jet.blocked.y === last, 'inspector missed the valve')
      runs.push({ hz, wet: +coat().y.toFixed(2), sweep: +biggest.toFixed(2), blocked: cover, shut: +jet.until.toFixed(2) })
      need(!axles.wet && !coat().z && !g.state.fling.marks.has('wash'), 'mistaken for a wash')
    }
    // Park across the inspector's route to the wheel. The post can
    // still break, but the shutoff must wait until the crew arrive.
    begin()
    approach(main.post.home.p, 1.57)
    const roadblock = town.parked.find(t => t.name === 'Family hatchback').body
    roadblock.setTranslation({ x: 100.711, y: .72, z: -113.606 }, true)
    roadblock.setRotation(new T.Quaternion(), true)
    wait(.48)
    post.loosen()
    wait(4.6)
    need(inspector.up && inspector.at.distanceTo(valve.at) > 1 && jet.flowing && jet.until > 6, 'closed through car')
    // A fallen employee cannot turn the wheel by remote control either.
    begin()
    approach(main.post.home.p, 1.57)
    inspector.thing.loosen()
    inspector.thing.body.setTranslation({ x: x + 1.2, y: 1, z: z + 9 }, true)
    post.loosen()
    wait(4.6)
    need(jet.live && jet.flowing && jet.until > 6, 'unattended valve closed')
    town.reset()
    need(!jet.root.visible && !valve.last && inspector.up && post.state === 'home', 'reset during leak')
    return runs
  }, process.argv.includes('--quick') ? [60] : [30, 60, 120])
  assert.deepEqual(errors, [])
  console.table(runs)
} finally { await browser.close() }
