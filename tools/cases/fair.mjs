// Money, retries and blame: nobody is paid twice, paid for nothing, or left out of pocket.
const NEED = 'const { game, step, input, save, THREE } = clod, need = (ok, what) => { if (!ok) throw new Error(what) };'

export default [
  {
    name: 'fair-retry',
    // starting again while aiming must not mend a town that is being paid for
    js: `(() => { ${NEED}
      bot.fling({ mode: 'strike', ...bot.aim([-7, 1.2, -75], 1) })
      bot.last.finish(); step(2, 1 / 60, false)
      need(game.state.kind === 'claim', 'no claim form')
      game.state.next()
      const t = game.town.skittles[0]; t.loosen(); t.body.setTranslation({ x: 0, y: 1, z: -40 }, true)
      const down = game.town.skittlesDown(), round = game.round
      need(down > 0 && game.state.kind === 'aim', 'nothing knocked over')
      game.retry(); step(2, 1 / 60, false)
      need(game.town.skittlesDown() >= down && game.round === round, 'the protesters got up again')
      game.toMenu(); need(game.town.skittlesDown() === 0, 'the town was not mended')
      return { down }
    })()`,
  },
  {
    name: 'fair-secret',
    // paid when it is found, even if the fling is given up, and only once
    js: `(() => { ${NEED}
      const at = new THREE.Vector3(0, 30, 0), out = new THREE.Vector3(0, 0, 1)
      bot.fling(); game.found('gnome0', at, out); game.retry()
      const first = [bot.me().cash, save.lifetime]
      need(first[0] === 1000 && first[1] === 1000, 'given up: ' + first)
      // promoted by it, and stronger from the next pull on
      const weak = game.perks.tape
      save.lifetime = 15000; bot.fling(); game.found('gnome2', at, out); game.retry()
      need(game.perks.tape > weak, 'promoted without the longer tape')
      Object.assign(save, { lifetime: 1000 }); bot.me().cash = 1000; save.secrets = ['gnome0']
      bot.fling(); game.found('gnome0', at, out); need(bot.last.advance === 0, 'paid twice')
      game.found('gnome1', at, out)
      const cash = bot.me().cash, had = bot.last.advance
      bot.last.finish(); step(2, 1 / 60, false)
      const payout = game.banked
      need(payout >= had && bot.me().cash === cash - had + payout, 'settled: ' + [cash, had, payout, bot.me().cash])
      need(bot.me().cash === save.lifetime, 'wallet and rank disagree')
      return { payout, had }
    })()`,
  },
  {
    name: 'fair-click',
    // the other mouse button lets go of the sling, and is not still down on the Controls page afterwards
    js: `(() => { ${NEED}
      const click = () => { for (const [E, kind] of [[PointerEvent, 'pointerdown'], [MouseEvent, 'mousedown'], [PointerEvent, 'pointerup'], [MouseEvent, 'mouseup']]) input.canvas.dispatchEvent(new E(kind, { button: 2, buttons: kind.endsWith('down') ? 2 : 0, pointerType: 'mouse', bubbles: true })) }
      game.play('single'); step(2, 1 / 60, false); input.wantLock = true
      input.press('Space'); step(30, 1 / 60, false); need(game.sling.pull > 0.2, 'did not pull')
      click(); step(20, 1 / 60, false); need(game.state.kind === 'aim' && game.sling.pull < 0.2, 'did not let go: ' + game.sling.pull)
      input.release('Space'); step(2, 1 / 60, false); need(game.state.kind === 'aim', 'flung anyway')
      need(!input.lit().has('RightMouse'), 'still held down')
      return true
    })()`,
  },
  {
    name: 'fair-pause',
    // letting go of the button while on hold is not a launch, and supplies are gone the moment they are used
    js: `(() => { ${NEED}
      game.play('single'); step(2, 1 / 60, false)
      input.button = true; step(40, 1 / 60, false)
      need(game.sling.pull > 0.3, 'did not pull')
      game.letGo(); input.flush(); step(30, 1 / 60, false)
      need(game.state.kind === 'aim', 'went off by itself')
      bot.me().stock.rage = 2
      input.button = true; step(40, 1 / 60, false); input.button = false; step(1, 1 / 60, false)
      need(game.state.kind === 'flight', 'would not go off any more')
      const kept = JSON.parse(localStorage.getItem('act-of-clod.v1'))
      need(kept.people.gary.stock.rage === 1 && kept.flings === save.flings, 'not written down')
      return true
    })()`,
  },
  {
    name: 'fair-esc',
    // a press that arrives together with the pause is not the one that carries on. In Safari that is the Esc that lets go of the mouse; here somebody leaves the tab, because nothing listens to the mouse in ?manual
    js: `(() => { ${NEED}
      const held = () => document.querySelector('.phone') !== null, esc = () => { input.press('Escape'); input.release('Escape') }
      game.play('single'); step(2, 1 / 60, false)
      esc()
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      try { document.dispatchEvent(new Event('visibilitychange')) } finally { delete document.hidden }
      need(held(), 'not on hold')
      step(2, 1 / 60, false); need(held(), 'carried on by itself')
      esc(); step(2, 1 / 60, false); need(!held(), 'would not carry on')
      return true
    })()`,
  },
  {
    name: 'fair-resume',
    // the time on hold is not added to the flight when a key carries on with it
    js: `(() => { ${NEED}
      const held = () => document.querySelector('.phone') !== null, esc = () => { input.press('Escape'); input.release('Escape') }
      bot.fling(); step(5, 1 / 60, false)
      esc(); step(1, 1 / 60, false); need(held(), 'not on hold')
      const { update } = game
      let flown = 0
      game.update = (dt, c) => { flown += dt; update.call(game, dt, c) }
      try {
        esc(); step(1, 1 / 30, false); need(!held() && flown === 0, 'flew on for ' + flown)
        step(1, 1 / 120, false); need(flown === 1 / 120, 'flew for ' + flown)
      } finally { delete game.update }
      return true
    })()`,
  },
  {
    name: 'fair-start',
    // Safari only hands over the mouse during the click on Start, and asking again in the next frame would be one too many
    js: `(() => { ${NEED}
      let asked = 0
      game.toMenu('setup'); step(2, 1 / 60, false)
      input.canvas.requestPointerLock = () => { asked++; return Promise.resolve() }
      try {
        document.querySelector('.setup .btn.main').click()
        need(game.state.kind === 'aim' && asked === 1, 'asked ' + asked + ' times during the click')
        step(3, 1 / 60, false); need(asked === 1, 'asked ' + asked + ' times in all')
      } finally { delete input.canvas.requestPointerLock }
      return true
    })()`,
  },
  {
    name: 'fair-tabs',
    // another tab got further: saving here must keep both
    js: `(() => { ${NEED}
      const key = 'act-of-clod.v1'
      game.setting({ mode: 'single', time: 'day', weather: 'clear' })
      const other = JSON.parse(localStorage.getItem(key)); other.lifetime += 7000; other.people.gary.cash += 7000; other.hired = ['gary', 'nana']
      localStorage.setItem(key, JSON.stringify(other))
      const cash = bot.me().cash
      game.setting({ mode: 'single', time: 'night', weather: 'clear' })
      const now = JSON.parse(localStorage.getItem(key))
      need(now.lifetime === other.lifetime && now.people.gary.cash === cash + 7000 && now.hired.includes('nana') && now.setup.time === 'night', JSON.stringify([now.lifetime, now.hired, now.setup]))
      // a price that has changed in the meantime is shown before it is paid
      game.toMenu(); [...document.querySelectorAll('.doors .btn')].find((e) => /store/i.test(e.textContent)).click(); step(2, 1 / 60, false)
      document.querySelector('.shop-tabs button:last-child').click()
      const theirs = JSON.parse(localStorage.getItem(key)); theirs.people.gary.cash += 50000; localStorage.setItem(key, JSON.stringify(theirs))
      const buy = document.querySelector('.shop-list [data-id] .btn.main'), id = buy.closest('[data-id]').dataset.id
      buy.click()
      need(bot.me().cash === theirs.people.gary.cash, 'bought before saying what it costs')
      document.querySelector('.shop-list [data-id="' + id + '"] .btn.main').click()
      need(bot.me().cash < theirs.people.gary.cash, 'would not sell at all')
      return true
    })()`,
  },
  {
    name: 'fair-blame',
    // a runaway car that hits somebody pays nothing until the player has hit the car
    js: `(() => { ${NEED}
      bot.fling({ pitch: 0.6, pull: 0.3 })
      const f = bot.last, life = game.town.life, car = life.traffic.drivers.map((d) => d.car.thing).find((t) => t.state === 'home'), people = life.streets.people.filter((p) => p.actor.up).map((p) => p.actor.thing)
      need(car && people.length > 1, 'an empty town')
      car.loosen(); car.body.setLinvel({ x: 0, y: 0, z: 14 }, true)
      const hit = (by, t, turned) => { by.before.set(0, 0, 14); const pair = [{ kind: 'thing', thing: by }, { kind: 'thing', thing: t }]; f.hit(...(turned ? pair.reverse() : pair), 14) }
      const total = () => f.claim.total, a = total()
      hit(car, people[0])
      need(total() === a && people[0].state !== 'home', 'paid ' + (total() - a) + ' for somebody else, who is ' + people[0].state)
      // whichever of the two is asked first
      const loose = game.physics.things.filter((t) => t.spec.nature === 'loose' && !t.spec.offstage && !t.spec.touchy && !t.spec.wilful && !t.brittle && t.cover === 'street' && !t.name.includes('gnome') && t.state === 'home')
      need(loose.length > 3, 'nothing lying about')
      for (const [i, turned] of [[0, false], [1, true]]) { loose[i].body.wakeUp(); hit(car, loose[i], turned) }
      need(total() === a, 'paid ' + (total() - a) + ' for street furniture')
      // a gnome that somebody else ran over is still hidden, and what goes off later is still their fault
      const gnome = game.physics.things.find((t) => t.name === 'Missing gnome'), cash = bot.me().cash
      hit(car, gnome)
      need(!save.secrets.length && bot.me().cash === cash, 'paid for a gnome')
      let mine = null
      f.blame.during(false, () => game.town.site.later(0.05, () => { mine = !f.blame.aside }))
      step(10, 1 / 60, false)
      need(mine === false, 'blamed for it later: ' + mine)
      const fuses = game.town.fuses, cord = fuses.lay([[0, 0], [0.2, 0]], 'nowhere', () => { mine = !game.state.fling.blame.aside })
      mine = null; f.blame.during(false, cord); step(30, 1 / 60, false); fuses.cords.pop()
      need(mine === false, 'blamed for the fuse: ' + mine)
      f.hit({ kind: 'limb', limb: Object.values(game.ragdoll.limbs)[0] }, { kind: 'thing', thing: car }, 14)
      const b = total()
      hit(car, people[1])
      need(total() > b, 'nothing for a real one')
      // touched by the player, but standing still when somebody else drives into it
      const other = life.traffic.drivers.map((d) => d.car.thing).find((t) => t !== car && t.state === 'home'), c = total()
      f.blame.on(loose[2], true); loose[2].before.set(0, 0, 0); other.loosen()
      hit(other, loose[2])
      need(total() === c, 'paid for standing next to it')
      return { real: total() - b }
    })()`,
  },
  {
    name: 'fair-nudge',
    // brushing past a thing is enough to be behind whatever it rolls into, and the robot is behind what it throws
    js: `(() => { ${NEED}
      const { town, physics } = game, { streets, director } = town.life, far = new THREE.Vector3(-60, 60, 60)
      bot.fling({ pitch: 0.6, pull: 0.3 })
      const f = bot.last, man = streets.people.find((p) => p.actor.up).actor.thing, still = f.claim.total
      const [drum, next] = physics.things.filter((t) => t.spec.nature === 'loose' && !t.spec.offstage && !t.spec.touchy && !t.spec.wilful && !t.brittle && t.cover === 'street' && !t.name.includes('gnome') && t.state === 'home')
      const meet = (by, t, speed) => { by.body.wakeUp(); by.before.set(speed, 0, 0); f.hit({ kind: 'thing', thing: t }, { kind: 'thing', thing: by }, speed) }
      meet(man, drum, 1.5); meet(drum, next, 5)
      need(next.knocked && f.claim.total === still, 'paid ' + (f.claim.total - still) + ' for what a passer-by nudged')
      const robot = director.all.find((e) => e.id === 'robot'), post = physics.things.find((t) => t.name === 'Lamp post' && t.mass <= 60 && t.state === 'home')
      for (let i = 0; i < 12 && !director.now.includes(robot); i++) director.start(robot)
      for (let i = 0; i < 60 && post.state === 'home'; i++) { robot.at.copy(post.home.p).setY(1.55).x += 1; game.ragdoll.move(far); f.settled = f.quiet = 0; step(1, 1 / 60, false) }
      need(post.state === 'loose', 'the robot left it alone')
      need(!f.blame.mine(post) && f.claim.total === still, 'paid ' + (f.claim.total - still) + ' for what the robot did')
      return { still }
    })()`,
  },
  {
    name: 'fair-air',
    // lying in the street for a long time is not a long flight
    js: `(() => { ${NEED}
      bot.fling({ pitch: 0.3, pull: 0.4 })
      for (let i = 0; i < 1500 && game.state.kind === 'flight'; i++) { bot.last.settled = 0; bot.last.quiet = 0; step(1, 1 / 60, false) }
      const { time } = bot.last, airTime = bot.last.loft.best
      need(airTime > 0.5 && airTime < time * 0.6 && airTime < 9, airTime.toFixed(1) + ' s in the air out of ' + time.toFixed(1))
      return { airTime, time }
    })()`,
  },
  {
    name: 'fair-spring',
    // a trampoline throws people up, and nothing else
    js: `(() => { ${NEED}
      const t = game.physics.things.find((x) => x.name === 'Trampoline'), over = t.home.p
      need(game.physics.things.every((x) => (x.spec.bounce ?? 0) < 1), 'something bounces back faster than it lands')
      bot.fling({ pitch: 0.3, pull: 0.3 })
      bot.last.teleport(over.clone().setY(over.y + 7), new THREE.Vector3(0, -4, 0))
      let low = 99, high = 0
      for (let i = 0; i < 130 && game.state.kind === 'flight'; i++) { step(1, 1 / 60, false); const y = bot.pos()[1]; if (y < low) { low = y; high = y } else high = Math.max(high, y) }
      need(high - low > 4, 'only bounced ' + (high - low).toFixed(1) + ' m')
      return { low, high }
    })()`,
  },
  {
    name: 'fair-actor',
    // somebody who was lying down when they were last needed can walk the next time
    js: `(() => { ${NEED}
      const { stage } = game.town.life.director, order = {}
      const p = stage.hire(0, -20, 0, 'Extra', order)
      need(p, 'nobody free'); p.actor.thing.loosen(); stage.dismiss(p)
      const actor = p.actor
      for (const gone of [false, true]) {
        if (gone) { actor.thing.loosen(); actor.leave() }
        actor.cast(actor.who, new THREE.Vector3(0, 1, -20), 0, 'Extra')
        need(actor.up && actor.thing.body.isKinematic(), 'still limp' + (gone ? ' after leaving' : ''))
      }
      actor.leave()
      return true
    })()`,
  },
  {
    name: 'fair-chase',
    // a reset in the middle of a chase does not cost the next one its police car
    js: `(() => { ${NEED}
      const { life } = game.town, { director } = life, chase = director.all.find((e) => e.id === 'chase'), seen = []
      for (let go = 0; go < 2; go++) {
        director.on = false
        bot.fling({ pitch: 0.5, pull: 0.3 })
        let ok = false
        for (let i = 0; i < 12 && !ok; i++) ok = director.start(chase)
        need(ok, 'would not start')
        let there = false
        for (let i = 0; i < 400 && !there; i++) { if (game.state.kind === 'flight') { bot.last.settled = 0; bot.last.time = 5 } step(1, 1 / 60, false); there = chase.police.thing.state !== 'gone' }
        seen.push(there)
        game.toMenu(); game.town.reset()
      }
      need(seen.every(Boolean), 'police turned up: ' + seen)
      return seen
    })()`,
  },
  {
    name: 'fair-fuses',
    // a car sets off the crates with the fuses: what comes down is on the claim if the claimant hit the car, and not if nobody did
    js: `(() => { ${NEED}
      const { town, physics } = game, crates = physics.things.filter((t) => t.name.startsWith('Crate marked')), car = physics.things.find((t) => t.spec.nature === 'moved' && t.cover === 'motor' && t.state === 'home' && t !== town.movers.tram), roof = physics.things.find((t) => t.name === 'Tower roof'), out = {}
      // three of them are at the far end of a fuse, and are laid first
      need(crates.length === 6 && car, crates.length + ' crates')
      for (const mine of [false, true]) {
        bot.fling({ pull: 0.3, pitch: 0.5 })
        const f = bot.last, was = f.claim.total, felled = () => town.buildings.filter((b) => !b.standing).length + (roof.state === 'home' ? 0 : 1)
        // it has just had an accident of its own
        car.loosen()
        if (mine) f.blame.on(car, true)
        for (const crate of crates.slice(3)) { car.before.set(0, 0, 9); f.hit({ kind: 'thing', thing: car }, { kind: 'thing', thing: crate }, 9) }
        // out of the way of all of it
        for (let i = 0; i < 700; i++) { game.ragdoll.move(new THREE.Vector3(-60, 60, 60)); f.settled = f.quiet = 0; f.time = 5; step(1, 1 / 60, false); need(game.state.kind === 'flight', 'over too soon') }
        out[mine] = { down: felled(), felled: f.facts().felled, paid: f.claim.total - was, marks: [...f.marks] }
        game.retry()
      }
      const { false: theirs, true: ours } = out, said = JSON.stringify(out)
      need(theirs.down > 1 && ours.down > 1, 'nothing came down: ' + said)
      need(!theirs.felled && !theirs.paid && !theirs.marks.includes('demolition'), 'paid for what somebody else did: ' + said)
      need(ours.felled > 1 && ours.paid > 20000 && ours.marks.includes('demolition'), 'not paid: ' + said)
      return out
    })()`,
  },
  {
    name: 'fair-theirs',
    // what somebody else brought down stays theirs while it falls, whatever the claimant does to the rest, and in the next fling
    js: `(() => { ${NEED}
      const { town, physics } = game, crates = physics.things.filter((t) => t.name.startsWith('Crate marked')), car = physics.things.find((t) => t.spec.nature === 'moved' && t.cover === 'motor' && t.state === 'home' && t !== town.movers.tram), hotel = town.buildings.find((b) => b.spec.name === 'Hotel Precarious')
      const wait = (done) => { for (let i = 0; i < 900 && !done(); i++) { game.ragdoll.move(new THREE.Vector3(-60, 60, 60)); bot.last.settled = bot.last.quiet = 0; bot.last.time = 5; step(1, 1 / 60, false) } need(done(), 'took too long') }
      bot.fling({ mode: 'annual', pull: 0.3, pitch: 0.5 })
      const f = bot.last
      car.loosen(); car.before.set(0, 0, 9)
      f.hit({ kind: 'thing', thing: car }, { kind: 'thing', thing: crates[1] }, 9)
      wait(() => hotel.collapse?.coming)
      // brushing against what is left
      hotel.hurt(0, 0.05, car.home.p)
      wait(() => !hotel.collapse?.coming)
      const paid = f.claim.total, lumps = physics.things.filter((t) => t.spec.rubble && t.state !== 'gone')
      need(!paid && !f.facts().felled, 'paid ' + paid + ' for what was falling already')
      need(lumps.length > 5, lumps.length + ' lumps')
      f.finish()
      for (let i = 0; i < 900 && game.state.kind === 'flight'; i++) step(1, 1 / 60, false)
      need(game.state.kind === 'claim', 'not over'); game.state.next()
      // a wall that has come off tumbles for up to eight seconds, and can lie still in between
      for (let i = 0; i < 1800 && town.buildings.some(({ collapse: c }) => c && (c.coming || c.time < 8)); i++) step(1, 1 / 60, false)
      need(!town.havoc, 'something is still coming down')
      // something else is about to happen, which does not make the next fling somebody else's fault
      town.site.later(600, () => {})
      bot.fling({ pull: 0.3, pitch: 0.5 })
      const mine = lumps.filter((t) => t.state !== 'gone' && bot.last.blame.mine(t)).length
      need(bot.last !== f && !mine, mine + ' of ' + lumps.length + ' lumps were blamed on the next fling')
      need(town.busy, 'nothing else is about to happen')
      need(!bot.last.blame.havoc, 'somebody else is blamed for everything in the next fling')
      game.toMenu(); game.play('single'); bot.fling({ pull: 0.3, pitch: 0.5 })
      need(bot.last.blame.mine(lumps[0]), 'the town was mended but not forgiven')
      return { lumps: lumps.length }
    })()`,
  },
  {
    name: 'fair-tower',
    // bouncing off the clock tower does not use up the one chance to bring it down
    js: `(() => { ${NEED}
      bot.fling({ pull: 0.3, pitch: 0.5 })
      const f = bot.last, { ragdoll, physics } = game, block = physics.things.find((t) => t.name === 'Clock tower' && t.home.p.y < 4), roof = physics.things.find((t) => t.name === 'Tower roof'), limb = ragdoll.all[0]
      const wait = (n) => { for (let i = 0; i < n; i++) { ragdoll.move(new THREE.Vector3(-60, 60, 60)); f.settled = f.quiet = 0; f.time = 5; step(1, 1 / 60, false) } }
      limb.before.set(0, 0, -4)
      f.hit({ kind: 'limb', limb }, { kind: 'thing', thing: block }, 4)
      wait(30)
      need(block.state === 'home' && roof.state === 'home', 'that was not a bounce')
      // where the nearest taxi is, which reaches the bottom of it and no further
      f.explode(new THREE.Vector3(7, 0.2, -85), 0.55)
      wait(90)
      need(block.state !== 'home', 'the block is still there')
      need(roof.state !== 'home', 'the rest is hanging in the air')
      game.retry()
      return true
    })()`,
  },
  {
    name: 'fair-twice',
    // what is left of a building can come down as well, and all of it goes back
    js: `(() => { ${NEED}
      bot.fling({ pull: 0.2 }); game.retry()
      const before = bot.census(), hotel = game.town.buildings.find((b) => b.spec.name === 'Hotel Precarious'), n = hotel.structure.grid.cols * 2
      bot.fling({ pull: 0.3, pitch: 0.5 })
      const drop = (floor) => {
        const { structure } = hotel
        for (let i = floor * n; i < (floor + 1) * n; i++) structure.damage[i] = 1
        hotel.touched = true
        // A falling wall can set off the explosives and take out the remaining
        // floors before we can inspect them. Only stage the first break here.
        if (floor) structure.hurt = () => []
        try {
          for (let i = 0; i < 1500 && (structure.standing > floor || hotel.collapse?.coming); i++) {
            need(game.state.kind === 'flight', 'over too soon')
            bot.last.settled = bot.last.quiet = 0
            bot.last.time = 5
            step(1, 1 / 60, false)
          }
          need(structure.standing === floor && !hotel.collapse?.coming, 'expected ' + floor + ' storeys left, got ' + structure.standing)
        } finally {
          if (floor) delete structure.hurt
        }
      }
      drop(1)
      const roof = hotel.core.colliders.slice(n, 2 * n).filter((c) => c.isEnabled()).length
      need(roof > 0, 'the ground floor has no roof')
      drop(0)
      step(30, 1 / 60, false)
      const left = hotel.core.colliders.filter((c) => c.isEnabled()).length, walls = hotel.shell.walls.filter((w) => w.up).length
      need(!left && !walls, left + ' floors and ' + walls + ' walls in mid-air')
      need(bot.last.felled === 1, 'counted as ' + bot.last.felled + ' buildings')
      game.retry()
      need(bot.census() === before, 'reset: ' + before + ' became ' + bot.census())
      // and from the third storey, so that rooms come down in both goes
      bot.fling({ pull: 0.3, pitch: 0.5 })
      drop(2)
      drop(0)
      step(30, 1 / 60, false)
      need(!hotel.core.colliders.some((c) => c.isEnabled()), 'floors in mid-air')
      game.retry()
      // the top storey has nothing above it to fall, and is still the same building
      bot.fling({ pull: 0.3, pitch: 0.5 })
      const all = hotel.structure.grid.floors
      drop(all - 1)
      drop(0)
      need(bot.last.felled === 1, 'top first: counted as ' + bot.last.felled)
      game.retry()
      need(bot.census() === before, 'second reset: ' + before + ' became ' + bot.census())
      return { roof }
    })()`,
  },
]
