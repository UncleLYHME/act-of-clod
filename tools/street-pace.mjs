// First visit at real speed with the whole street awake. Run on a graphics chip,
// one browser at a time, with the same BASE and SIZE for both builds.
import assert from 'node:assert/strict'
import { launch, ready } from './browser.mjs'

const [width, height] = (process.env.SIZE ?? '1920x1080').split('x').map(Number)
const quality = process.argv[2] ?? 'auto'
const weather = process.argv[3] ?? 'clear'
assert.ok(['auto', 'low', 'mid', 'high'].includes(quality))
assert.ok(['clear', 'rain', 'snow', 'storm', 'fog'].includes(weather))
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 150)) })
  await page.addInitScript(() => {
    let s = 9123
    window.reseed = seed => { s = seed }
    Math.random = () => {
      s = (s + 0x6d2b79f5) | 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  })
  const load = await ready(page, quality === 'auto' ? '' : '?q=' + quality, errors)
  const gpu = await page.evaluate(() => {
    const gl = clod.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
  })
  await page.locator('#loading').waitFor({ state: 'hidden' })
  page.setDefaultTimeout(12000)
  const button = name => page.getByRole('button', { name, exact: true }).click()
  const wait = fn => page.waitForFunction(fn)
  await button('Play')
  await page.locator('[data-choice="roam"]').click()
  if (weather !== 'clear') await page.locator(`[data-choice="${weather}"]`).click()
  // Timestamp real draws. A paused menu or a ride cannot stand in for a walk.
  await page.evaluate(() => {
    const { game, post, input } = clod, draw = post.render.bind(post)
    // The menu and the residents consume different amounts of randomness
    // across builds. Give pedestrians and traffic their own starting seeds.
    const { life } = game.town
    for (const [i, group] of [life.streets, life.traffic].entries()) {
      const cast = group.cast.bind(group)
      group.cast = (_, ...args) => {
        window.reseed(9123 + i)
        cast(life.rng, ...args)
      }
    }
    const play = game.play.bind(game)
    game.play = mode => {
      window.reseed(9123)
      play(mode)
      window.cars = life.traffic.drivers.filter(d => d.car.driving).map(({ car }) =>
        [car.thing.name, +car.at.x.toFixed(2), +car.at.z.toFixed(2)])
    }
    // Two frames of keyboard round-trip time can take the hatchback into
    // oncoming traffic. Change keys on the draw that crosses each threshold.
    let stage = 'start'
    const drive = () => {
      const { speed } = game.guide, heading = Math.sin(game.walker.yaw)
      if (stage === 'accelerate' && speed >= 26) {
        input.press('KeyA')
        stage = 'left'
      } else if (stage === 'left' && heading < -.1) {
        input.release('KeyA')
        input.press('KeyD')
        stage = 'right'
      } else if (stage === 'right' && heading > -.075) {
        input.release('KeyD')
        stage = 'straight'
      }
      if (stage === 'straight' && speed >= 44) {
        input.release('KeyW')
        input.press('Space')
        stage = 'brake'
      } else if (stage === 'brake' && speed < 1) {
        input.release('Space')
        stage = 'stopped'
      }
    }
    window.sample = []
    window.begin = next => {
      sample.length = 0
      stage = next
    }
    post.render = (...args) => {
      draw(...args)
      const t = performance.now(), foot = game.state.fling?.foot
      if (game.state.kind !== 'flight') return
      if (foot?.drive.car) drive()
      // Stop at the landing. Holding sprint for another few frames can
      // turn this into a trip through the telephone box up the street.
      else if (foot && stage === 'sprint' && game.guide.speed > 18) {
        input.press('Space')
        input.release('Space')
        stage = 'jump'
      } else if (foot && stage === 'jump' && game.walker.pos.y > 1.65 && !game.walker.grounded) {
        stage = 'air'
      } else if (foot && stage === 'air' && game.walker.grounded) {
        input.release('KeyW')
        input.release('ShiftLeft')
        stage = 'landed'
      }
      sample.push({ t, mode: !foot ? 'fling' : foot.drive.car ? 'car' : 'walk',
        quality: post.quality, scale: post.pixels, speed: game.guide.speed, y: game.walker.pos.y,
        stage, x: game.walker.pos.x, z: game.walker.pos.z })
    }
  })
  const report = async (label, mode) => {
    const f = await page.evaluate(() => sample)
    assert.ok(f.length >= 6, 'Too few frames of ' + label)
    assert.ok(f.every(x => x.mode === mode), 'Left ' + mode + ' during ' + label)
    const d = f.slice(1).map((x, i) => x.t - f[i].t).sort((a, b) => a - b)
    const round = n => Math.round(n * 10) / 10
    const fps = round(1000 * d.length / (f.at(-1).t - f[0].t))
    const stop = mode === 'car' ? [round(f.at(-1).x), round(f.at(-1).z)] : undefined
    console.log(JSON.stringify({ label, frames: f.length, fps, p95: round(d[Math.floor(d.length * .95)]),
      longest: round(d.at(-1)), over50: d.filter(x => x > 50).length, last: f.at(-1).quality,
      scale: +f.at(-1).scale.toFixed(3), speed: Math.max(...f.map(x => x.speed)), stop }))
    return f
  }
  await button('Start')
  await wait(() => sample.length && sample.at(-1).t - sample[0].t >= 1600)
  assert.equal(await page.evaluate(() => clod.game.save.setup.weather), weather)
  const cars = await page.evaluate(() => window.cars)
  console.log(JSON.stringify({ width, height, quality, weather, load, gpu, cars }))
  await report('start', 'walk')
  await page.keyboard.down('e')
  await wait(() => clod.game.state.fling?.foot?.drive.car && !clod.game.state.fling.foot.drive.busy)
  await page.keyboard.up('e')
  await page.evaluate(() => window.begin('accelerate'))
  await page.keyboard.down('w')
  try { await wait(() => sample.at(-1)?.stage === 'stopped') } finally { await page.keyboard.up('w') }
  const road = await report('drive', 'car')
  for (const stage of ['left', 'right', 'brake']) assert.ok(road.some(x => x.stage === stage), stage)
  assert.ok(road.at(-1).speed < 1 && road.some(x => x.speed >= 44))
  await page.keyboard.down('e')
  await wait(() => clod.game.state.fling?.foot && !clod.game.state.fling.foot.drive.car && !clod.game.state.fling.foot.drive.busy && clod.game.walker.grounded)
  await page.keyboard.up('e')
  // A driver can stop against a shop window. Start the foot race on the same
  // clear stretch of pavement regardless of traffic and the braking distance.
  await page.evaluate(() => clod.game.play('roam'))
  await wait(() => clod.game.state.fling?.foot?.drive.nearby && clod.game.walker.grounded)
  await page.evaluate(() => window.begin('sprint'))
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  try { await wait(() => sample.at(-1)?.stage === 'landed') } finally {
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
  }
  const jump = await report('sprint and jump', 'walk')
  assert.ok(jump.some(x => x.stage === 'air'))
  assert.ok(Math.max(...jump.map(x => x.y)) - jump[0].y > .7)
  assert.equal(await page.evaluate(() => clod.renderer.getContext().getError()), 0)
  assert.deepEqual(errors, [])
} finally { await browser.close() }
