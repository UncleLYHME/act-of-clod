// What the town does back: walls, doors, signs, storeys, fuses, motorists, and a reset that forgets all of it.
const HOTEL = `const hotel = clod.game.town.buildings.find((b) => b.spec.name === 'Hotel Precarious');`

export default [
  {
    name: 'openings',
    // every window has a pane or a door in front of a room, and every one of them gives way
    js: `(() => {
      const { game, THREE, step } = clod
      bot.fling({ pull: 0.3 })
      const f = game.state.fling, limb = game.ragdoll.limbs.head ?? Object.values(game.ragdoll.limbs)[0]
      const seen = { panes: 0, doors: 0, walls: 0, signs: 0 }, stuck = []
      const hit = (t, speed) => { limb.before.set(0, 0, -speed); f.hit({ kind: 'limb', limb }, { kind: 'thing', thing: t }, speed) }
      for (const b of game.town.buildings) {
        for (const { thing, cell } of b.shell.panes) { if (!b.shell.rooms.has(cell)) stuck.push('no room behind ' + thing.name); hit(thing, 6); if (thing.state !== 'gone') stuck.push(thing.name); seen.panes++ }
        for (const { thing } of b.shell.doors) { hit(thing, 12); if (thing.state === 'home') stuck.push(thing.name + ' of ' + b.spec.name); seen.doors++ }
        for (const w of b.shell.walls) { if (w.up) hit(w.thing, 24); if (w.up) stuck.push(w.thing.name); seen.walls++ }
      }
      for (const t of game.physics.things) if (t.spec.tally?.what === 'signs') { hit(t, 14); if (t.state === 'home') stuck.push(t.name); seen.signs++ }
      if (stuck.length) throw new Error(stuck.length + ' stuck: ' + [...new Set(stuck)].slice(0, 6).join(', '))
      return seen
    })()`,
  },
  {
    name: 'topple',
    // one good hit, a pause, and the whole hotel; then a reset puts every brick back
    js: `(() => {
      const { game, step } = clod
      ${HOTEL}
      bot.fling({ pull: 0.2 }); game.retry()
      const before = bot.census()
      let worst = 0
      // which rooms are full of furniture changes with the town, so one shot is not enough to go by
      for (const [yaw, pitch] of [[0.4778, 0.17], [0.5, 0.17], [0.45, 0.17], [0.53, 0.17], [0.4778, 0.2], [0.5, 0.2]]) {
        bot.fling({ yaw, pitch })
        for (let i = 0; i < 260 && !hotel.collapse && game.state.kind === 'flight'; i++) step(1, 1 / 60, false)
        if (hotel.collapse) break
        if (game.state.kind === 'flight') game.retry()
        game.toMenu()
      }
      if (!hotel.collapse) throw new Error('still standing')
      for (let i = 0; i < 300 && game.state.kind === 'flight'; i++) { const t = performance.now(); step(1, 1 / 60, false); worst = Math.max(worst, performance.now() - t) }
      const during = bot.census(), f = bot.last.facts()
      if (!f.felled) throw new Error('nobody paid for it')
      if (game.state.kind === 'claim') game.state.next(); else game.retry()
      const after = bot.census()
      if (after !== before) throw new Error('reset: ' + before + ' became ' + after)
      return { total: f.total, chain: f.bestChain, worstMs: Math.round(worst), during }
    })()`,
  },
  {
    name: 'fuse',
    // light the crate on the corner, wait, and a building two streets away has a bad day
    js: `(() => {
      const { game, step } = clod
      bot.fling({ pull: 0.3, pitch: 0.4 })
      const seen = {}
      for (const [x, z, name] of [[-7.6, 12.2, 'Flatpack Court'], [7.4, 7.6, 'Hotel Precarious']]) {
        game.town.reset(); step(5, 1 / 60, false)
        if (game.state.kind !== 'flight') { game.toMenu(); bot.fling({ pull: 0.3, pitch: 0.4 }) }
        const c = game.physics.things.find((t) => Math.hypot(t.home.p.x - x, t.home.p.z - z) < 0.1 && t.spec.cover === 'hazard'), b = game.town.buildings.find((q) => q.spec.name === name)
        c.spec.onKnock(c, 9)
        let n = 0
        while (n++ < 1500 && !b.collapse) { bot.last.settled = 0; bot.last.time = 5; step(1, 1 / 60, false) }
        if (!b.collapse) throw new Error(name + ' did not notice')
        seen[name] = +(n / 60).toFixed(1)
      }
      return seen
    })()`,
  },
  {
    name: 'bang-order',
    // next to the duck: leaning on things is safe, and one bang leads to the next instead of all at once
    js: `(() => {
      const { game, step, THREE } = clod, find = (n, x, z) => game.physics.things.find((t) => t.name.startsWith(n) && Math.hypot(t.home.p.x - x, t.home.p.z - z) < 1)
      const at = (t, speed) => {
        if (game.state.kind !== 'menu') game.toMenu()
        bot.fling({ yaw: 0, pitch: 0.3 })
        const f = bot.last, r = game.ragdoll, p = t.home.p, bangs = []
        let n = 0, before = 0
        r.release()
        r.move(new THREE.Vector3(p.x, 1.1, p.z - 2))
        r.launch(new THREE.Vector3(0, 0.6, speed))
        for (; n < 1500 && game.state.kind === 'flight'; n++) {
          step(1, 1 / 60, false)
          for (; before < f.blasted; before++) bangs.push(n / 60)
        }
        return bangs
      }
      const crate = find('Crate', 6.4, -50.4), drum = find('Oil drum', 17, -57), van = find('Fireworks van', 12, -48)
      for (const t of [crate, drum, van]) { const n = at(t, 3.6); if (n.length) throw new Error('leaning on the ' + t.name + ' set it off') }
      // two chains may happen to meet, three bangs at once is a fault
      const bangs = at(drum, 15), gaps = bangs.slice(2).map((b, i) => b - bangs[i])
      if (!bangs.length) throw new Error('a proper knock did nothing')
      if (gaps.some((g) => g < 0.4)) throw new Error('all at once: ' + bangs.map((b) => b.toFixed(2)))
      return { bangs: bangs.map((b) => +b.toFixed(1)) }
    })()`,
  },
  {
    name: 'motorist',
    // hit a parked car, stay near it, get slapped
    js: `(() => {
      const { game, step, THREE } = clod
      for (const pull of [0.5, 0.7, 0.4]) for (const car of game.physics.things.filter((t) => t.spec.cover === 'motor' && Math.abs(t.home.p.x) < 5 && t.home.p.z > 5 && t.home.p.z < 34)) {
        const a = bot.aim(car.home.p.toArray(), pull)
        if (!a) continue
        if (game.state.kind === 'claim') game.toMenu()
        if (game.state.kind === 'flight') game.retry()
        bot.fling(a)
        for (let i = 0; i < 1500 && game.state.kind === 'flight'; i++) { step(1, 1 / 60, false); if (bot.last.facts().slaps) return { car: car.name, pull, seconds: +(i / 60).toFixed(1), at: bot.pos() } }
      }
      throw new Error('nobody minded')
    })()`,
  },
  {
    name: 'career',
    // dares get done, ranks go up, and the claimant looks worse every time until a night in hospital
    js: `(() => {
      const { game, save } = clod, looks = []
      for (let i = 0; i < 8; i++) {
        bot.fling({ yaw: -0.2 + i * 0.05, pitch: 0.02 + (i % 3) * 0.05 })
        bot.finish()
        looks.push(+Object.values(bot.me().wear).reduce((a, b) => a + b, 0).toFixed(1))
        game.retry()
      }
      if (looks[3] <= looks[0]) throw new Error('no worse for wear: ' + looks)
      const stored = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('clod'))))
      if (JSON.stringify(stored.people) !== JSON.stringify(save.people)) throw new Error('wear not stored')
      if (!save.daresDone) throw new Error('no dares done in eight flings')
      if (save.dares.length !== 3) throw new Error('dares: ' + save.dares.length)
      game.discharge()
      if (Object.keys(bot.me().wear).length) throw new Error('still hurt')
      return { looks, dares: save.daresDone, lifetime: save.lifetime }
    })()`,
  },
  {
    name: 'boot-fonts',
    // a second game in a frame, without its fonts: first they all fail, then the one for the signs hangs and only fails later. It has to start, and not mind
    js: `(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), page = await (await fetch('?manual&q=low&blank')).text()
      const start = async (hangs) => {
        const frame = document.body.appendChild(document.createElement('iframe')), w = frame.contentWindow, asked = []
        let fail, broke
        try {
          // written by hand, so that the fonts are gone before the game asks for them
          w.document.open()
          w.history.replaceState(null, '', '?manual&q=low&blank')
          w.addEventListener('unhandledrejection', (e) => { broke = e.reason })
          w.FontFaceSet.prototype.load = (font) => { asked.push(font); return new w.Promise((_, no) => { if (hangs && font.includes('Bowlby')) fail = no; else no(new Error('no font')) }) }
          w.document.write(page)
          w.document.close()
          const ready = () => w.document.documentElement?.dataset.ready
          for (let i = 0; !ready() && !broke && i < 1200; i++) await wait(100)
          if (!ready()) throw new Error('did not start: ' + (broke ?? 'still waiting for a font'))
          if (asked.length !== 3 || hangs && !fail) throw new Error('asked for other fonts: ' + asked)
          fail?.(new Error('no font for the signs'))
          await wait(200)
          if (broke) throw new Error('nobody caught it: ' + broke)
        } finally {
          frame.remove()
        }
      }
      await start(false)
      await start(true)
    })()`,
  },
  {
    name: 'boot-broken',
    // a second game in a frame that does not get all its files: the loading screen has to say which kind of trouble it is, and only then
    js: `(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), page = await (await fetch('?manual&q=low')).text()
      const start = async (html, before, check) => {
        const frame = document.body.appendChild(document.createElement('iframe')), w = frame.contentWindow
        try {
          w.document.open()
          w.history.replaceState(null, '', '?manual&q=low')
          // boot() throws on purpose, which is not an error of this page
          w.addEventListener('unhandledrejection', (e) => { e.preventDefault(); w.broke = e.reason })
          before(w)
          w.document.write(html)
          w.document.close()
          const read = (on) => w.document.querySelector(on + ' [data-doing]')?.textContent ?? ''
          await check(w, () => read('#loading.failed[role=alert]'), () => read('#loading'))
        } finally {
          frame.remove()
        }
      }
      const fails = (words) => async (w, failed) => {
        for (let i = 0; !w.broke && i < 600; i++) await wait(100)
        if (!w.broke || !words.test(failed())) throw new Error('said "' + failed() + '" and not ' + words + ' after ' + w.broke)
      }
      const wasm = (kind) => (w) => { w.WebAssembly.instantiate = w.WebAssembly.instantiateStreaming = async () => { throw kind(w) } }
      // no script at all, and the page in a hurry
      let late
      await start(page.replace(/<script type="module"[^>]*src=[^>]*><.script>/g, ''), (w) => { const real = w.setTimeout.bind(w); w.setTimeout = (f, ms) => ms >= 15000 ? (late = f) : real(f, ms) }, async (w, failed, says) => {
        const lost = (tag) => {
          // a script put in this way is never fetched, so nothing is really missing
          const box = w.document.body.appendChild(w.document.createElement('div'))
          box.innerHTML = tag + '</script>'
          box.firstChild.dispatchEvent(new w.Event('error'))
        }
        late?.()
        if (!says().startsWith('Still downloading') || failed()) throw new Error('nothing about a slow download: ' + says())
        lost('<script defer src="https://static.cloudflareinsights.com/beacon.min.js">')
        lost('<script type="module" src="https://static.cloudflareinsights.com/assets/beacon.js">')
        if (failed()) throw new Error('minds a script that is not the game')
        const trip = (kind, file) => w.dispatchEvent(new w.ErrorEvent('error', { error: new w[kind]('no'), filename: new URL(file, w.document.baseURI).href }))
        trip('SyntaxError', 'https://static.cloudflareinsights.com/assets/beacon.js')
        trip('TypeError', './assets/index.js')
        if (failed()) throw new Error('blames the browser for something else: ' + failed())
        trip('SyntaxError', './assets/index.js')
        if (!failed().startsWith('This browser could not read')) throw new Error('nothing about an old browser: ' + says())
        lost('<script type="module" src="./assets/index.js">')
        if (!failed().startsWith('The download broke off')) throw new Error('nothing about a lost script: ' + says())
        late()
        if (!failed().startsWith('The download broke off')) throw new Error('forgot about the lost script: ' + says())
      })
      await start(page.replace('</head>', '<style>:root { --shout: initial !important }</style></head>'), () => {}, fails(/^The download broke off/))
      await start(page, wasm((w) => new w.TypeError('cut off')), fails(/^Gravity did not arrive/))
      await start(page, wasm((w) => new w.WebAssembly.CompileError('barred')), fails(/browser extension/))
    })()`,
  },
]
