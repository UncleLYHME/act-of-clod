// Off the sling and on foot: walking, falling over, getting up, and what it pays.
const NEED = `const { game, step, input, save, THREE } = clod, need = (ok, what) => { if (!ok) throw new Error(what) }, w = game.walker
  const run = (n) => step(n, 1 / 60, false), tap = (k) => { input.press(k); input.release(k) }
  /** On their feet at a spot, facing \`yaw\`. */
  const put = (x, y, z, yaw = 0) => { if (game.state.kind !== 'aim') { game.toMenu(); game.play('single') } run(2); game.stroll(new THREE.Vector3(x, y, z), yaw, false, () => { game.town.reset(); game.aim() }); run(10) };`

export default [
  {
    name: 'foot-off',
    // off and on again costs nothing and pays nothing, and scored games are not settled by hand
    js: `(() => { ${NEED}
      game.play('single'); run(3); tap('KeyE'); run(20)
      need(game.state.kind === 'flight' && game.state.fling.foot && w.grounded, 'did not get off')
      const at = bot.pos()
      need(at[1] > 15.9 && at[1] < 16.8, 'not standing on the roof: ' + at)
      const flings = save.flings
      tap('KeyE'); run(2)
      need(game.state.kind === 'aim' && bot.me().cash === 0 && save.flings === flings, 'not back in the chair for nothing')
      tap('KeyE'); run(20); tap('KeyR'); run(2)
      need(game.state.kind === 'aim', 'R did not go back')
      bot.fling(); need(game.state.kind === 'flight' && !game.state.fling.foot && !w.on, 'the sling does not work any more')
      game.toMenu(); game.play('strike'); run(3); tap('KeyE'); run(3)
      need(game.state.kind === 'aim', 'walked out of a scored game')
      return at
    })()`,
  },
  {
    name: 'foot-walk',
    js: `(() => { ${NEED}
      put(0, 1, 34)
      const pace = (n) => { const a = w.pos.clone(); run(n); return a.distanceTo(w.pos) / (n / 60) }
      input.press('KeyW'); run(30); const jog = pace(40)
      input.press('ShiftLeft'); run(20); const sprint = pace(40)
      input.keys.clear(); run(30); const still = pace(20)
      need(jog > 4.5 && jog < 5.5 && sprint > 8 && sprint < 9.5 && still < 0.05, [jog, sprint, still].join())
      const y = w.pos.y; let top = 0
      tap('Space'); for (let i = 0; i < 70; i++) { run(1); top = Math.max(top, w.pos.y - y) }
      need(top > 0.9 && top < 1.7 && w.grounded, 'jumped ' + top)
      // the feet stay where the ground is, whatever the legs are doing
      input.press('KeyW'); let low = 9, high = -9
      for (let i = 0; i < 60; i++) { run(1); const f = Math.min(...['shinL', 'shinR'].map((p) => { const b = game.ragdoll.limbs[p].body, t = b.translation(), v = new THREE.Vector3(0, -0.23, 0).applyQuaternion(b.rotation()); return t.y + v.y })) - (w.pos.y - 0.88); low = Math.min(low, f); high = Math.max(high, f) }
      need(low > -0.08 && high < 0.12, 'feet between ' + low + ' and ' + high)
      return { jog, sprint, top, low, high }
    })()`,
  },
  {
    name: 'foot-solid',
    // walls, pencils and the edge of the world
    js: `(() => { ${NEED}
      game.play('single'); run(3); tap('KeyE'); run(10)
      // straight at a pencil from in front of it
      w.pos.set(1.55, w.pos.y, 47.5); game.rig.yaw = Math.PI; input.press('KeyW'); run(90); input.keys.clear()
      need(w.pos.z < 49.8, 'walked through a pencil: ' + w.pos.z)
      const out = []
      for (const yaw of [0.6, 1.7, 2.9, 4, 5.2]) {
        put(0, 1, -30, yaw); let most = 0
        for (let i = 0; i < 900; i++) { game.rig.yaw = yaw; if (i % 40 === 0) tap('Space'); input.press('KeyW'); run(1); const p = game.ragdoll.position(new THREE.Vector3()); most = Math.max(most, Math.hypot(p.x / 74, (p.z + 20) / 122)); need(p.y > -0.4, 'under the ground') }
        input.keys.clear(); need(most < 1, 'left town: ' + most); out.push(+most.toFixed(2))
      }
      return out
    })()`,
  },
  {
    name: 'foot-fall',
    // off the roof: they fall like anybody would, and get up again
    js: `(() => { ${NEED}
      game.play('single'); run(3); tap('KeyE'); run(10)
      const f = game.state.fling
      input.press('KeyW'); let n = 0; while (f.foot && n++ < 400) run(1)
      need(n < 400 && bot.pos()[1] > 5, 'did not fall off')
      input.keys.clear(); n = 0; while (!f.foot && n++ < 900) run(1)
      need(f.foot && bot.pos()[1] < 3 && f.claim.total > 0 && f.claim.hurt.size > 0, 'did not get up: ' + bot.pos())
      run(60); need(w.grounded && game.ragdoll.limbs.head.body.translation().y - game.ragdoll.limbs.shinL.body.translation().y > 1.1, 'not standing up straight')
      // and again, on purpose
      tap('KeyF'); run(5); need(!f.foot && !game.ragdoll.held, 'would not throw themselves')
      n = 0; while (!f.foot && n++ < 600) run(1)
      need(f.foot, 'stayed down')
      return { up: n / 60, total: f.claim.total }
    })()`,
  },
  {
    name: 'foot-break',
    // through a front door and a shop window, for a quarter of the money
    js: `(() => { ${NEED}
      const face = (t, d) => { const q = new THREE.Vector3(0, 0, 1).applyQuaternion(t.home.q), p = t.home.p; return [p.x + q.x * d, 1, p.z + q.z * d, Math.atan2(-q.x, q.z)] }
      const pick = (f) => game.physics.things.filter((t) => t.state === 'home' && t.home.p.y < 2.2 && Math.abs(t.home.p.x) < 60 && f(t))
      const out = {}
      for (const [what, list] of [['door', pick((t) => t.name.endsWith('ront door'))], ['window', pick((t) => /window$/.test(t.name) && t.spec.nature === 'glass')]]) {
        let done = null
        for (const t of list.slice(0, 12)) {
          put(...face(t, 2.2)); if (Math.hypot(w.pos.x - face(t, 2.2)[0], w.pos.z - face(t, 2.2)[2]) > 0.6) continue
          input.press('KeyW'); let n = 0; while (t.state === 'home' && n++ < 90) run(1); input.keys.clear()
          if (t.state === 'home') continue
          const line = game.state.fling.claim.lines.find((l) => l.text.endsWith(t.name)); need(line, 'not billed: ' + t.name)
          need(line.amount < t.value * 1.6 * 0.25 * 1.3, 'paid too well: ' + line.amount + ' for ' + t.value)
          done = { name: t.name, amount: line.amount, worth: t.value }; break
        }
        need(done, 'no ' + what + ' could be walked through'); out[what] = done
      }
      return out
    })()`,
  },
  {
    name: 'foot-struck',
    // cars, bangs and slaps knock them over; a car that is only passing does not
    js: `(() => { ${NEED}
      const out = {}
      put(0, 1, 20); let f = game.state.fling
      const car = game.physics.things.find((t) => t.cover === 'motor' && t.spec.nature === 'moved')
      f.foot.struck(Object.assign(Object.create(car), { before: new THREE.Vector3(9, 0, 0) }), 9)
      need(!f.foot && game.ragdoll.velocity(new THREE.Vector3()).x > 4, 'a car did not knock them over')
      put(0, 1, 20); f = game.state.fling; f.explode(new THREE.Vector3(2, 1, 20), 1); run(4)
      need(!f.foot, 'stood through an explosion')
      put(0, 1, 20); f = game.state.fling; f.slap('A slap', new THREE.Vector3(1, 0, 0), false); need(!f.foot && f.claim.total > 0, 'stood through a slap')
      put(0, 1, 20); f = game.state.fling; f.blow(new THREE.Vector3(3, 0, 0)); need(f.foot, 'blown over by a breeze')
      // run and grab are the same button
      put(0, 1, 20); f = game.state.fling; input.press('ShiftLeft'); input.press('KeyW'); run(20); tap('KeyF'); run(1); need(!f.foot, 'would not throw themselves'); let n = 0
      for (; !f.foot && n < 480; n++) { run(1); need(!game.ragdoll.gripping, 'grabbed ' + game.ragdoll.gripping?.name) }
      input.keys.clear(); need(n < 480, 'stayed down')
      return { up: +(n / 60).toFixed(1) }
    })()`,
  },
  {
    name: 'foot-pay',
    // half a career must not be made of walking: no dares, no firsts, no best; and the books balance
    js: `(() => { ${NEED}
      put(0, 1, 20); const f = game.state.fling, dares = JSON.stringify(save.dares)
      f.mark('duck'); f.collapse({ id: -5, name: 'Test house', cover: 'building', value: 40000 }, new THREE.Vector3(0, 1, 0))
      game.found('gnome0', new THREE.Vector3(0, 2, 20), new THREE.Vector3(0, 0, 1))
      const early = bot.me().cash; need(early === 1000, 'secret not paid at once: ' + early)
      f.finish(); run(2)
      need(game.state.kind === 'claim', 'no claim form')
      need(JSON.stringify(save.dares) === dares && save.clauses.length === 0 && !Object.keys(save.best).length && save.daresDone === 0, 'counted as a fling')
      const cash = bot.me().cash; need(cash === save.lifetime && cash >= f.claim.total && cash < f.claim.total * 1.11 + 5, [cash, save.lifetime, f.claim.total].join())
      need(!document.querySelector('.form .best')?.textContent, 'talks about the best walk')
      game.state.next(); run(2); need(game.state.kind === 'aim' && bot.away() === 0, 'town not mended')
      return { cash, claim: f.claim.total }
    })()`,
  },
  {
    name: 'foot-after',
    // straight from the claim form, from wherever they ended up, in the town as they left it
    js: `(() => { ${NEED}
      bot.fling({ yaw: 0.1, pitch: 0.05 }); bot.finish(); run(2)
      need(bot.away() > 3, 'nothing to mend')
      const at = bot.pos(), away = bot.away(), cash = bot.me().cash, b = [...document.querySelectorAll('.form button')].find((x) => x.textContent === 'Walk it off')
      need(b, 'no such button'); b.click(); run(40)
      const f = game.state.fling; need(f?.foot && w.on, 'not on foot')
      need(Math.hypot(w.pos.x - at[0], w.pos.z - at[2]) < 4 || at[1] > 12, 'somewhere else: ' + w.pos.toArray() + ' from ' + at)
      need(bot.away() >= away * 0.8, 'the town was mended')
      need(f.claim.total === 0 || f.claim.total < 3000, 'paid for the fling again')
      tap('KeyE'); run(2); if (game.state.kind === 'claim') game.state.next(); run(2)
      need(game.state.kind === 'aim' && bot.away() === 0 && bot.me().cash >= cash, 'not back on the sling')
      return { at }
    })()`,
  },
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
      const stops = movers.ahead; movers.ahead = () => false
      try {
      for (let i = 0; i < 12; i++) {
        put(0, 1, 20); const f = game.state.fling, way = Math.sign(t.before.x) || 1, p = t.body.translation(), x = p.x + way * (7 + i * 0.0137)
        w.start(new THREE.Vector3(x, 0.2, -8), 0, false)
        const from = w.pos.x; let n = 0, most = 0
        while (f.foot && n++ < 150) { run(1); if (f.foot) most = Math.max(most, Math.abs(w.pos.x - from)) }
        need(!f.foot, 'still standing, ' + most.toFixed(2) + ' m along the line'); need(most < 0.6, 'swept along for ' + most); need(f.claim.total > 0, 'hit by a tram for nothing')
        out.push(+most.toFixed(2))
      }
      // four centimetres is enough of a pavement
      put(0, 1, 20); let f = game.state.fling, way = Math.sign(t.before.x) || 1, p = t.body.translation(), passed = 0
      w.start(new THREE.Vector3(p.x + way * 7, 0.2, -8 + 1.15 + 0.29 + 0.04), 0, false)
      for (let i = 0; i < 130; i++) { run(1); need(f.foot, 'hit by a tram that missed'); passed = (t.body.translation().x - w.pos.x) * way }
      need(passed > 5.5, 'taken along by a tram going past: ' + passed)
      // nobody is run over by what they are running away from; whoever is slower is
      const at = (speed) => { put(0, 1, 20); const q = t.body.translation(), way = Math.sign(t.before.x); let hit = 0; w.pos.set(q.x + way * (5.2 + 0.29 + 0.03), 0.88, -8); w.vel.set(way * speed, 0, 0); w.floor = null; w.dodge(1 / 120, { struck: () => { hit++ } }); return hit }
      need(at(8.8) === 0, 'run over from in front'); need(at(5) === 1 && at(0) === 1, 'not run over at all')
      // the plaster and the limp agree about how bad it is
      bot.me().wear = { shinL: 0.3 }; put(0, 1, 20); f = game.state.fling; f.claim.hurt.set('shinL', 6)
      need(f.worn.shinL > 0.4, 'healed on the way: ' + f.worn.shinL)
      return out
      } finally { movers.ahead = stops }
    })()`,
  },
  {
    name: 'foot-air',
    // wanting to get up is not a way to fly: nothing speeds them up before they hit something, and nobody lifts them after
    js: `(() => { ${NEED}
      put(0, 1, 34); const f = game.state.fling, v = new THREE.Vector3(); f.flatten(); game.ragdoll.launch(new THREE.Vector3(0, 22, 0)); f.bruised = true; input.press('KeyW')
      let last = 99, top = 0, n = 0, lift = 0
      const r = game.ragdoll, { shove } = r
      r.shove = (dv, chaos) => { lift = Math.max(lift, dv.y); shove.call(r, dv, chaos) }
      try {
      for (; !f.foot && n < 900; n++) { lift = 0; run(1); const y = game.ragdoll.position(new THREE.Vector3()).y, up = game.ragdoll.velocity(v).y; top = Math.max(top, y); if (y > 4) need(lift < 1 && (f.claim.lines.length || up < last + 1.5), 'pushed up at ' + y.toFixed(1) + ' m'); last = up }
      } finally { delete r.shove }
      input.keys.clear(); need(top > 10 && n < 900, 'top ' + top + ' after ' + n)
      return { top, up: +(n / 60).toFixed(1) }
    })()`,
  },
  {
    name: 'foot-between',
    // what must not come along from one thing to the next: a held button, old wounds healing, the last shot of the camera
    js: `(() => { ${NEED}
      put(0, 1, 20); input.press('Space'); run(5); const flings = save.flings; tap('KeyE'); run(2); need(game.state.kind === 'aim', 'not back')
      run(30); input.keys.clear(); run(10)
      need(game.state.kind === 'aim' && save.flings === flings, 'flung by the button they were jumping with')
      input.press('Space'); run(40); input.keys.clear(); run(2); need(game.state.kind === 'flight', 'cannot pull any more')
      game.toMenu(); bot.me().wear = { head: 3, chest: 1.5 }; game.play('single'); run(2)
      for (let i = 0; i < 5; i++) { tap('KeyE'); run(5); tap('KeyE'); run(5) }
      need(bot.me().wear.head === 3 && bot.me().wear.chest === 1.5, 'a stroll cured them: ' + JSON.stringify(bot.me().wear))
      bot.fling({ yaw: 0.05, pitch: 0.1 }); bot.finish(); run(2)
      game.rig.glance(() => new THREE.Vector3(30, 5, -40), 9, null, 40); need(game.rig.view, 'no shot to forget')
      const b = [...document.querySelectorAll('.form button')].find((x) => x.textContent === 'Walk it off'); b.click()
      need(!game.rig.view, 'still looking at something else')
      return bot.me().wear
    })()`,
  },
]
