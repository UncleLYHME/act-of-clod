import { lines } from '../src/world/transit/lines.ts'

// Set up once. Walking, boarding and changing direction all use real controls.
export async function rider(page) {
  await page.evaluate(lines => {
    const { g, input, wait, need, town, stand, hz } = bay, w = g.walker
    bot.clean()
    input.use('keys')
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.24)
    const [main, grand, park] = town.east.transit.trains
    const p = w.pos, point = () => p.toArray().map(v => +v.toFixed(3)).join(',')
    const info = () => [point(), w.underfoot?.name, g.state.fling?.foot?.visit.focus?.thing.name, town.east.transit.hint(p)]
    const turn = (x, z) => {
      const change = Math.atan2(x - p.x, p.z - z) - g.rig.yaw
      input.look(Math.atan2(Math.sin(change), Math.cos(change)) / (.0022 * input.sensitivity), 0)
    }
    const look = (x, z) => { turn(x, z); wait(.16) }
    function walk(x, z, seconds = 4) {
      look(x, z)
      input.press('KeyW')
      for (let i = 0; i < hz * seconds; i++) {
        if (Math.hypot(p.x - x, p.z - z) < .284) break
        turn(x, z)
        wait()
      }
      input.release('KeyW')
      wait(.185)
      need(Math.hypot(p.x - x, p.z - z) < .45 && w.on, 'missed ' + [x, z] + ' at ' + info())
    }
    const board = (train, index) => {
      const { run } = train
      for (let i = 0; i < hz * 38; i++) {
        if (run.index === index && run.phase === 'boarding') break
        wait()
      }
      need(run.index === index && run.door === 1, 'waited for ' + index + ' at ' + info() + ' train ' + run.position)
    }
    const expectRoute = (...options) => {
      const { trail, target } = g.guide
      const hint = trail?.rail?.hint
      need(options.includes(hint), 'expected ' + options.join(' or ') + ', got ' + [hint, target?.name, info()])
      return trail.rail
    }
    Object.assign(bay, { expectRoute, main, grand, park, lines, p, w, turn, look, walk, point, info, board })
  }, lines)
}

/** Pick a platform from the same directory as a walking player. */
export async function pinStation(page, name) {
  const key = async code => {
    await page.keyboard.press(code)
    await page.evaluate(() => bay.wait(.08))
  }
  await key('m')
  if (!await page.locator('.city-map').isVisible()) {
    await page.getByRole('button', { name: 'City', exact: true }).click()
    await page.evaluate(() => bay.wait(.08))
  }
  await page.locator('.city-search').fill(name)
  await key('Enter')
  await page.evaluate(name => {
    const target = bay.g.guide.target
    bay.need(target?.platform && target.name === name, 'missed station ' + name)
  }, name)
}
