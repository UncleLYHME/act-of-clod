// Walk off the ferry, go through the arcade, miss, ring for a fresh
// fish and pack all six crates using the walking smack.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 938, height: 514 })
try {
  const report = await page.evaluate(() => {
    bot.clean()
    const { game: g, input, THREE: T, step } = clod
    const m = g.town.harbour.market, w = g.walker
    const wait = (n = 1) => step(n, 1 / 60, false)
    const start = (x, z, yaw = 0, y = .071) => {
      g.stroll(new T.Vector3(x, y, z), yaw, false, () => {})
      wait(48)
      return g.state.fling
    }
    const sounds = [], rewards = []
    const tap = () => { input.press('KeyQ'); input.release('KeyQ') }
    const play = g.sound.play.bind(g.sound), say = m.s.events.reward
    m.s.events.reward = (text, k) => { rewards.push([text, k]); say(text, k) }
    g.sound.play = (name, o) => {
      if (o?.at && w.pos.distanceTo(o.at) < 10) sounds.push(name)
      play(name, o)
    }
    let test
    const need = (ok, text) => {
      if (!ok) throw Error(text + ' ' + JSON.stringify({ at: w.pos, points: m.packed, where: test?.t.body.translation(), sounds: sounds.slice(-9), rewards }))
    }
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(12)
    start(0, -201.95, 0, 1.08)
    input.press('ShiftLeft')
    input.press('KeyW')
    let through = 0
    for (let i = 0; i < 170; i++) {
      wait()
      if (m.underRoof(w.pos)) {
        through++
        need(!g.rig.eyes && Math.abs(w.pos.x) < .35, 'Obstructed aisle')
      }
    }
    input.release('KeyW')
    input.release('ShiftLeft')
    need(through > 55 && w.pos.z < -221, 'Cannot walk through')
    const st = m.stalls[3], fish = test = st.stock[1], z = fish.t.home.p.z + .437
    start(st.x, z, -.349)
    tap()
    wait(76)
    need(fish.t.state === 'loose' && !fish.caught && !m.packed, 'Angle should miss')
    const ring = start(st.bell.thing.home.p.x, z)
    need(m.hint(w.pos).startsWith('Ring'), 'No service hint')
    const key = st.bell.thing.spec.object.children[0]
    sounds.length = 0
    tap()
    wait(10)
    need(!sounds.includes('ding'), 'Rang before the hammer')
    wait(4)
    need(key.position.y < -.02 && sounds.includes('ding') && fish.t.state === 'loose', 'No plunger')
    wait(36)
    need(key.position.y === 0 && fish.t.state === 'home' && fish.t.knocked, 'No fresh fish')
    tap()
    wait(60)
    need(sounds.filter(k => k === 'ding').length === 2 && !ring.claim.total, 'Repeated service')
    const sums = []
    for (const [i, stall] of m.stalls.entries()) {
      const lot = test = stall.stock[1]
      const f = start(stall.x, -207.2)
      input.press('KeyW')
      wait(75)
      input.release('KeyW')
      wait(42)
      need(m.hint(w.pos).includes('Smack') && g.rig.eyes, 'Cannot aim')
      // The price tickets used to line up exactly with the seller's face
      // from the throwing spot. Check the outer edge, not just the stake.
      const counter = g.physics.things.find(t => t.name === 'Catch of the day' && t.home.p.x === stall.x)
      const tags = counter.spec.object.children.filter(c => c.isMesh && c.position.y > 1.1)
      need(tags.length === 2, 'Missing prices')
      const side = Math.sign(stall.x)
      const cheek = stall.seller.at.clone().add(new T.Vector3(-side * .19, .61, 0)).project(clod.camera)
      const belly = lot.t.home.p.clone().add(new T.Vector3(0, -.09, 0)).project(clod.camera)
      need(belly.y > -.9 && belly.y < -.2, 'Cannot see which fish is in reach at lot ' + (i + 1))
      need(m.incline(w.pos, Math.PI) === 0, 'Looking down when facing away from the counter')
      for (const t of tags) {
        const edge = new T.Vector3(side * t.geometry.parameters.width / 2, 0, 0)
          .applyQuaternion(t.quaternion).add(t.position).add(counter.home.p).project(clod.camera)
        need((cheek.x - edge.x) * side > .02, 'Price hides the fishmonger at lot ' + (i + 1))
      }
      sounds.length = 0
      tap()
      wait(14)
      need(!f.marks.has('packed'), 'Counted before landing')
      need(lot.t.moving && lot.t.body.linvel().y > 3 && Math.abs(lot.tail.rotation.y) > .25, 'Fish did not leave the ice')
      need(sounds.includes('splat') && stall.seller.act === 'duck', 'Nobody noticed')
      wait(95)
      const p = lot.t.body.translation()
      need(m.packed === i + 1 && stall.packed && lot.caught && Math.abs(p.z + 216.61) < .86 && p.y < .636, 'Empty crate')
      need(!lot.tail.rotation.y && stall.seller.act === 'hail', 'Bad celebration')
      need(f.marks.has('packed'), 'Catch not credited')
      sums.push(f.claim.total)
      need(!f.claim.hurt.size, 'Injured by fish')
    }
    need(sums[3] === 750 && sums[5] >= 3750 && rewards.length === 6, 'Wrong bonus')
    need(m.hint(w.pos).includes('All packed') && sounds.includes('roar'), 'No finish')
    start(st.x - .966, z, .17)
    tap()
    wait(124)
    need(st.stock[0].caught && rewards.length === 6, 'Cannot pay twice')
    g.town.reset()
    wait(6)
    need(m.packed === 0 && m.stalls.every(t => !t.packed && t.seller.up && t.stock.every(l => !l.struck && !l.caught && !l.t.displaced)), 'Reset')
    // The next bell must not conjure a rigid body inside an occupied spot.
    start(st.x, z, -.35)
    tap()
    wait(84)
    const obstacle = st.stock[0].t
    obstacle.body.setTranslation(fish.t.home.p, true)
    wait(4)
    start(st.bell.thing.home.p.x, z)
    tap()
    wait(70)
    need(fish.t.state === 'loose', 'Restocked inside a solid')
    obstacle.body.setTranslation(obstacle.home.p, true)
    tap()
    wait(17)
    g.town.reset()
    wait(66)
    need(!fish.t.knocked && !m.packed, 'Reset failed to cancel a delivery')
    // A delayed descent into a neighbour's crate. Feed in an upward
    // rebound, as if the front rim just clipped the flat of the fish.
    const other = m.stalls[4], result = []
    test = fish
    start(st.x, z)
    tap()
    wait(56)
    fish.t.body.setTranslation({ x: other.x, y: .942, z: -215.749 }, true)
    fish.t.body.setLinvel({ x: 0, y: 1.78, z: -2.44 }, true)
    fish.t.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    wait(18)
    need(!m.packed, 'Above the rim')
    wait(62)
    if (!(other.packed && fish.caught && !st.packed)) result.push('Late rebound')
    start(st.bell.thing.home.p.x, z)
    tap()
    wait(64)
    if (fish.t.state !== 'home' || fish.caught || !other.packed) result.push('Cannot recall a misdelivery')
    g.town.reset()
    start(st.x, z)
    fish.t.loosen()
    wait(30)
    tap()
    wait(15)
    if (fish.t.body.linvel().z > -5 || !fish.struck) result.push('Cannot launch a loose fish')
    need(!result.length, result.join(', '))
    need(rewards.length === 7, 'Bonus lost in a rebound')
    return { through, sums, lateRebound: true, resmacked: true }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', report)
} finally {
  await browser.close()
}
