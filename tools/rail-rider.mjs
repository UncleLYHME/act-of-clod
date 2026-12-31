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
    Object.assign(bay, { main, grand, park, lines, p, w, turn, look, walk, point, info, board })
  }, lines)
}
