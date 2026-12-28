// Walk up from the midway. Miss a stack, clear all the lanes, play
// again at a different cadence and try to get paid for a stray ball.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 916, height: 516 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, input, step, THREE: T } = clod
    const { town, walker: w } = g, { tins } = town, { lanes } = tins
    const rewards = [], heard = [], say = tins.s.events.reward, play = g.sound.play.bind(g.sound)
    tins.s.events.reward = (name, k) => {
      if (name === 'Tin Can Alley') rewards.push(k)
      say(name, k)
    }
    g.sound.play = (name, opts) => { if (name === 'clatter' || name === 'roar' || name === 'squeak') heard.push(name); play(name, opts) }
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const tap = () => { input.press('KeyQ'); input.release('KeyQ') }
    const need = (ok, text) => {
      if (!ok) throw Error(text + ' ' + JSON.stringify({ p: w.pos, yaw: g.rig.yaw, count: tins.cleared, rewards, heard,
        lanes: lanes.map(l => [l.elapsed, l.lift, l.hit, l.won, l.ball.body.translation(), l.gold.body.translation()]) }))
    }
    const walk = (key, stop) => {
      input.press(key)
      for (let i = 0; i < hz * 2 && !stop(); i++) wait()
      input.release(key)
      need(stop(), 'walk ' + key)
      wait(Math.round(hz * .58))
    }
    const ready = () => lanes.every(l => !l.won && !l.hit && l.elapsed === -1 && l.ball.state === 'home')
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(9)
    const [one, , three] = lanes
    const first = one.ball.home.p
    const at = (p, off = 0) => {
      g.stroll(new T.Vector3(p.x, .073, p.z - .49), Math.PI + off, false, () => {})
      wait(46)
    }
    const [west, east] = tins.bears.map(b => b.t)
    at(west.home.p.clone().setZ(first.z))
    tap()
    wait(39)
    need(heard.includes('squeak') && west.state === 'home' && west.body.translation().z - west.home.p.z > .21, 'bear did not swing')
    at(first, .225)
    tap()
    wait(62)
    need(!tins.cleared && one.ball.state === 'loose' && !one.hit, 'miss')
    wait(96)
    need(ready(), 'no second chance')

    g.stroll(new T.Vector3(first.x, .073, first.z - 4.817), Math.PI, false, () => {})
    wait(43)
    walk('KeyW', () => w.pos.z > first.z - .501)
    const shots = []
    for (const rate of [60, 30]) {
      hz = rate
      for (const lane of rate === 60 ? lanes : [...lanes].reverse()) {
        const { x } = lane.ball.home.p
        if (Math.abs(w.pos.x - x) > .4) {
          const way = Math.sign(x - w.pos.x)
          walk(way > 0 ? 'KeyA' : 'KeyD', () => (x - w.pos.x) * way < .24)
        }
        need(!g.rig.reveal && tins.hint(w.pos)?.includes('Smack'), 'reach the tee')
        tap()
        wait(Math.round(.128 * hz))
        need(lane.ball.state === 'home', 'released before contact')
        wait(Math.round(.234 * hz))
        need(lane.ball.state === 'loose' && !lane.won && lane.ball.body.translation().y > first.y + .162, 'no flight')
        wait(Math.round(1.28 * hz))
        need(lane.won && lane.hit, 'no point')
        shots.push(tins.cleared)
      }
      need(three.won && tins.cleared === 3 && g.state.fling.marks.has('tins'), 'missed prize')
      const bear = rate === 60 ? east : west
      need(bear.state === 'home' && Math.abs(bear.body.translation().x - w.pos.x) < .4, 'prize not presented')
      wait(hz * 5)
      need(bear.state === 'loose' && bear.body.translation().z < first.z - 1.35, 'lost prize')
      need(ready() && tins.cleared === 0, 'tins scored twice or failed to return')
    }
    need(rewards.length === 1 && rewards[0] === 2250 && heard.filter(s => s === 'clatter').length === 6, 'payout or sound')
    need(heard.filter(s => s === 'squeak').length >= 3, 'quiet toys')
    // A collision can move the prop without a shot.
    one.ball.loosen()
    one.ball.body.setLinvel({ x: 0, y: 3.26, z: 7.21 }, true)
    wait(36)
    need(!tins.cleared && !one.hit && !one.won, 'paid for stray')
    wait(51)
    need(ready(), 'did not recover from stray')
    at(first)
    tap()
    wait(9)
    town.reset()
    wait(32)
    need(ready() && lanes.every(l => !l.ball.knocked && !l.gold.knocked) && !tins.cleared, 'town reset')
    need(west.state === 'home' && east.state === 'home' && west.body.translation().y > 1.6, 'rack not restored')
    // Drop a body across the socket partway through reloading.
    hz = 120
    at(first, -.24)
    tap()
    wait(281)
    need(one.lift > 0 && one.ball.state === 'gone', 'no lift')
    west.loosen()
    west.body.setTranslation(first, true)
    west.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    wait(22)
    need(one.ball.state === 'gone', 'lifted through a blockage')
    west.body.setTranslation({ x: 10, y: 3, z: 129 }, true)
    wait(18)
    need(ready(), 'still blocked')
    return { shots, rewards, heard }
  })
  assert.deepEqual(errors, [])
  assert.deepEqual(result.shots, [1, 2, 3, 1, 2, 3])
  console.log('PASS', result)
} finally { await browser.close() }
