// The big targets have to be reachable, and every mode has to finish.

/** Aim at a point with small offsets until the named moment happens. */
const reach = (mark, target, o = {}) => ({
  name: mark,
  js: `(() => {
    const offsets = ${JSON.stringify(o.offsets ?? [[0, 0], [0, 0.6], [0.5, 0], [-0.5, 0], [0, -0.6], [0.8, 0.8], [-0.8, 0.8], [0, 1.4]])};
    let tries = 0
    for (const high of ${JSON.stringify(o.lob ?? [false])}) for (const pull of ${JSON.stringify(o.pulls ?? [1, 0.85])}) for (const [dx, dy] of offsets) {
      const a = bot.aim([${target[0]} + dx, ${target[1]} + dy, ${target[2]}], pull, high)
      if (!a) continue
      if (clod.game.state.kind === 'claim') clod.game.toMenu()
      tries++
      bot.fling(a)
      ${o.during ?? ''}
      const r = bot.finish()
      if (r.state !== 'claim') throw new Error('never finished')
      if (r.marks.includes('${mark}')) return { tries, total: r.total, pull, pitch: +a.pitch.toFixed(2), yaw: +a.yaw.toFixed(2) }
    }
    throw new Error('not reached in ' + tries + ' flings')
  })()`,
})

/** Hold the grab button once close enough to a moving thing. */
const grabNear = (thing, metres) => `{
  const { game, input, step } = clod, t = game.town.movers.${thing}
  for (let i = 0; i < 500 && game.state.kind === 'flight'; i++) {
    const p = bot.pos(), q = t.body.translation()
    if (Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z) < ${metres}) input.button = true
    step(1, 1 / 60, false)
    if (game.state.fling?.marks.has('tram')) break
  }
  input.button = false
}`

const across = (...xs) => xs.map((x) => [x, 0])

export default [
  reach('bell', [0, 20.8, -91], { pulls: [1], lob: [false, true] }),
  reach('doughnut', [15.2, 11, -23]),
  reach('office', [-16, 11.2, -15], { offsets: [[0, 0], [1.2, 0], [-1.2, 0], [2, 0.5], [0, 0.8], [3, 0], [1, 1]] }),
  reach('piano', [5.2, 9.2, 26], { pulls: [0.7, 0.5] }),
  reach('duck', [0, 3, -62], { lob: [false, true] }),
  reach('fireworks', [11.5, 1.6, -48.5], { lob: [false, true] }),
  reach('pane', [0, 1.7, 21], { pulls: [0.6, 0.4], offsets: across(0, 1.5, -1.5, 3, -3, 4.5, -4.5) }),
  reach('blimp', [0, 24.5, -34], { offsets: across(-9, -7, -5, -11, -3, -1, 2) }),
  reach('tram', [0, 2.2, -8], { offsets: across(0, -3, 3, -5, 5, 1.5, -1.5), pulls: [0.8, 0.55], during: grabNear('tram', 5.6) }),
  {
    name: 'annual',
    js: `(() => {
      const { game } = clod, seen = []
      for (let i = 0; i < 5; i++) {
        bot.fling({ mode: 'annual', yaw: -0.1 + i * 0.06, pitch: 0.05 })
        seen.push(bot.finish().total)
        if (i < 4) game.retry()
      }
      if (game.round !== 4) throw new Error('round ' + game.round)
      if (game.banked < seen.reduce((a, b) => a + b, 0)) throw new Error('bank is short')
      if (game.save.best.annual !== game.banked) throw new Error('best not saved')
      const away = () => bot.away()
      const broken = away(), banked = game.banked
      game.retry()
      if (!broken || away()) throw new Error('town reset: ' + broken + ' broken, ' + away() + ' left')
      return { seen, banked, broken }
    })()`,
  },
  {
    name: 'strike',
    js: `(() => {
      const { game } = clod
      if (game.town.skittlesDown() !== 0) throw new Error('skittles fell over by themselves')
      let down = 0
      for (let i = 0; i < 3 && down < 10; i++) {
        if (i) game.retry()
        bot.fling({ mode: 'strike', ...bot.aim([-8 + i * 0.6, 1.2, -75], 1) })
        bot.finish()
        down = game.town.skittlesDown()
      }
      if (down < 3) throw new Error('only ' + down + ' down')
      return { down, banked: game.banked }
    })()`,
  },
  {
    name: 'retry',
    js: `(() => {
      const { game, step } = clod, away = () => bot.away()
      bot.fling({ pitch: 0.05, yaw: 0.2 })
      step(150, 1 / 60, false)
      const broken = away()
      game.retry()
      step(30, 1 / 60, false)
      if (game.state.kind !== 'aim') throw new Error(game.state.kind)
      if (!broken || away()) throw new Error('town not restored')
      const p = bot.pos()
      if (Math.hypot(p[0], p[1] - 18, p[2] - 50.6) > 1.5) throw new Error('not back in the sling: ' + p)
      const count = () => [game.physics.world.bodies.len(), game.physics.world.impulseJoints.len()].join()
      const before = count()
      for (let i = 0; i < 25; i++) {
        bot.fling({ pitch: 0.1, yaw: i * 0.02 - 0.2 })
        step(20, 1 / 60, false)
        game.retry()
      }
      if (count() !== before) throw new Error('bodies or joints leak: ' + before + ' then ' + count())
      return { broken, 'bodies,joints': before }
    })()`,
  },
]
