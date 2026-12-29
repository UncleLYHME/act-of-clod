// Reuse the on-foot setup and keep both tram cases in their usual place.
export const tramTests = NEED => [
  {
    name: 'foot-tram',
    // whatever they stand on takes them with it
    js: `(() => { ${NEED}
      const { tram } = game.town.life.traffic ?? {}, t = tram ?? game.physics.things.find((x) => x.name === 'The number 9 tram')
      put(0, 1, 20); const p = t.body.translation()
      w.start(new THREE.Vector3(p.x, 6, p.z), 0, false); w.grounded = false; run(80)
      need(game.state.fling.foot && w.pos.y > 2.5, 'not on the roof: ' + w.pos.toArray())
      const a = w.pos.x - t.body.translation().x, x0 = t.body.translation().x; run(60)
      const b = w.pos.x - t.body.translation().x, went = t.body.translation().x - x0
      need(Math.abs(went) < 0.5 || Math.abs(a - b) < 0.2, 'left behind: ' + [a, b, went])
      return { went, slid: a - b }
    })()`,
  },
  {
    name: 'foot-hit',
    // the real thing, at the real speed, from wherever it happens to touch them first: nobody is swept along standing up
    js: `(() => { ${NEED}
      const t = game.physics.things.find((x) => x.name === 'The number 9 tram'), movers = game.town.movers ?? Object.values(game.town).find((x) => x?.tram === t), out = []
      // it does not stop for them, but it has to stop for everybody else again afterwards
      // The near miss puts Gary inside the neighbouring traffic lane.
      // Clear it after each reset, so only the tram can make contact.
      const tracks = () => {
        put(0, 1, 20)
        for (const d of game.town.life.traffic.drivers) { d.car.leave(); d.due = 60 }
      }
      const stops = movers.ahead; movers.ahead = () => false
      try {
      for (let i = 0; i < 12; i++) {
        tracks(); const f = game.state.fling, way = Math.sign(t.before.x) || 1, p = t.body.translation(), x = p.x + way * (7 + i * 0.0137)
        w.start(new THREE.Vector3(x, 0.2, -8), 0, false)
        const from = w.pos.x; let n = 0, most = 0
        while (f.foot && n++ < 150) { run(1); if (f.foot) most = Math.max(most, Math.abs(w.pos.x - from)) }
        need(!f.foot, 'still standing, ' + most.toFixed(2) + ' m along the line'); need(most < 0.6, 'swept along for ' + most); need(f.claim.total > 0, 'hit by a tram for nothing')
        need(f.claim.lines.some(line => line.text.includes(t.name)), 'the tram did not cause the fall')
        out.push(+most.toFixed(2))
      }
      // four centimetres is enough of a pavement
      tracks(); let f = game.state.fling, way = Math.sign(t.before.x) || 1, p = t.body.translation(), passed = 0
      w.start(new THREE.Vector3(p.x + way * 7, 0.2, -8 + 1.15 + 0.29 + 0.04), 0, false)
      for (let i = 0; i < 130; i++) { run(1); need(f.foot, 'hit by a tram that missed'); passed = (t.body.translation().x - w.pos.x) * way }
      need(passed > 5.5, 'taken along by a tram going past: ' + passed)
      // nobody is run over by what they are running away from; whoever is slower is
      const at = (speed) => { tracks(); const q = t.body.translation(), way = Math.sign(t.before.x); let hit = 0; w.pos.set(q.x + way * (5.2 + 0.29 + 0.03), 0.88, -8); w.vel.set(way * speed, 0, 0); w.floor = null; w.dodge(1 / 120, { struck: () => { hit++ } }); return hit }
      need(at(8.8) === 0, 'run over from in front'); need(at(5) === 1 && at(0) === 1, 'not run over at all')
      // the plaster and the limp agree about how bad it is
      bot.me().wear = { shinL: 0.3 }; put(0, 1, 20); f = game.state.fling; f.claim.hurt.set('shinL', 6)
      need(f.worn.shinL > 0.4, 'healed on the way: ' + f.worn.shinL)
      return out
      } finally { movers.ahead = stops }
    })()`,
  },
]
