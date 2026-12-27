// What the town does back: walls, doors, signs, storeys, fuses, motorists, and a reset that forgets all of it.
const HOTEL = `const hotel = clod.game.town.buildings.find((b) => b.spec.name === 'Hotel Precarious');`

export default [
  {
    name: 'dust-light',
    // Isolate the real puff shader. Keep size, tint and background
    // constant so a different sky cannot hide daylight-coloured dust.
    js: `(() => {
      const { game, renderer, THREE: T } = clod
      const mesh = game.particles.kinds.puff.mesh.clone(), camera = clod.camera.clone()
      const scene = new T.Scene(), gl = renderer.getContext(), rgb = new Uint8Array(4)
      scene.background = new T.Color(0)
      scene.fog = game.scene.fog.clone()
      scene.fog.color.set(0)
      scene.add(mesh)
      camera.position.set(0, 0, 5)
      camera.quaternion.identity()
      camera.clearViewOffset()
      mesh.count = 1
      mesh.visible = true
      mesh.setMatrixAt(0, new T.Matrix4())
      mesh.setColorAt(0, new T.Color(0xcbb8a4))
      const sample = (time, far) => {
        game.sky.set(time, 'clear')
        scene.fog.near = 1
        scene.fog.far = far
        renderer.render(scene, camera)
        gl.readPixels(gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgb)
        return rgb[0] + rgb[1] + rgb[2]
      }
      try {
        const day = sample('day', 200), night = sample('night', 200), fog = sample('day', 4)
        if (day < 30 || night < 5 || night > day * .75 || fog > day * .05) throw new Error('dust RGB sums ' + [day, night, fog])
        return { day, night, fog }
      } finally {
        game.sky.set('day', 'clear')
        mesh.dispose()
      }
    })()`,
  },
  {
    name: 'piano-room',
    js: `(() => {
      const { game, step } = clod
      game.play('roam'); step(4, 1 / 60, false)
      const hotel = game.town.buildings.find(b => b.spec.name === 'Hotel Precarious')
      const suite = [...hotel.shell.rooms.values()].find(s => s.room.name === 'Pianist, left in a hurry')
      const piano = suite.goods.find(g => g.put.key === 'upright').thing
      if (suite.people.length) throw new Error('the pianist came back')
      const paper = game.particles.kinds.paper
      game.particles.clear()
      const strike = () => game.state.fling.first(piano, 6)
      strike()
      const count = paper.items.filter(p => p.life > 0 && p.p.distanceTo(piano.home.p) < 1.1).length
      if (count < 10) throw new Error('no sheet music')
      const once = paper.next
      strike()
      if (paper.next !== once) throw new Error('more pages than the piano holds')
      game.town.reset()
      if (paper.items.some(p => p.life > 0) || paper.mesh.count) throw new Error('paper survived the rebuild')
      return { count }
    })()`,
  },
  {
    name: 'shop-windows',
    // Losing the glass must also clear the display, without taking the rest of the shop with it.
    js: `(() => {
      const { game } = clod
      bot.fling({ pull: 0.3 })
      const masonry = game.town.site.masonry, intact = masonry.tally().whole
      let tested = 0
      for (const b of game.town.buildings) if (b.spec.shop) {
        const windows = b.shell.panes.filter(p => p.thing.name === b.spec.shop.name + ' window')
        if (windows.length !== b.structure.grid.cols - 1) throw new Error('missing display at ' + b.spec.name)
        for (const { thing } of windows) {
          bot.hit(thing, 6)
          if (thing.state !== 'gone' || masonry.tally().whole !== intact - 1) throw new Error('still in the way: ' + thing.name)
          thing.reset()
          if (!thing.body.isEnabled() || masonry.tally().whole !== intact) throw new Error('not put back: ' + thing.name)
          tested++
        }
      }
      if (!tested) throw new Error('no shops')
      return tested
    })()`,
  },
  {
    name: 'openings',
    // every window has a pane or a door in front of a room, and every one of them gives way
    js: `(() => {
      const { game, THREE, step } = clod
      bot.fling({ pull: 0.3 })
      const seen = { panes: 0, doors: 0, walls: 0, signs: 0 }, stuck = []
      const { hit } = bot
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
      bot.topple(() => hotel.collapse)
      for (let i = 0; i < 300 && game.state.kind === 'flight'; i++) { const t = performance.now(); step(1, 1 / 60, false); worst = Math.max(worst, performance.now() - t) }
      const during = bot.census(), f = bot.last.facts()
      if (!f.felled) throw new Error('nobody paid for it')
      game.retry()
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
      // Restart while the hotel is still collapsing. The next throw should
      // get the same physics as a fresh town, even for a slow landing.
      step(2, 1 / 60, false)
      game.toMenu()
      bot.fling({ pull: 0.3, pitch: 0.4 })
      game.ragdoll.scale(0.1)
      step(1, 1 / 60, false)
      if (game.physics.world.numSolverIterations !== 6 || game.physics.world.timestep > 0.009)
        throw new Error('the rebuilt street kept the collapse physics')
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
    name: 'again-midair',
    // whoever gives up in the middle of a flight does not knock over what has just been put back
    js: `(() => {
      const { game, step, THREE } = clod, { town, ragdoll } = game, { skittles } = town
      game.play('single')
      step(5, 1 / 60, false)
      const at = skittles.map((t) => ({ t, p: t.home.p.clone() })), from = at[0].p.clone().add(new THREE.Vector3(0, 0.2, 0.5))
      bot.fling({ pull: 0.2 })
      ragdoll.move(from)
      ragdoll.shove(new THREE.Vector3(0, 0, -30).sub(ragdoll.velocity(new THREE.Vector3())))
      game.toMenu()
      const off = () => Math.max(...at.map(({ t, p }) => p.distanceTo(t.body.translation())))
      const now = off()
      step(60, 1 / 60, false)
      if (now > 0.05 || off() > 0.05 || town.skittlesDown()) throw new Error('knocked over again: ' + now.toFixed(2) + ', then ' + off().toFixed(2))
      return { now }
    })()`,
  },
  {
    name: 'boot-menu',
    // a second game in a frame, the way people get it: the menu is there before the town, and what they do meanwhile counts
    js: `(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms))
      const start = async (play, size = [640, 360]) => {
        const frame = document.body.appendChild(document.createElement('iframe'))
        frame.style.cssText = 'width: ' + size[0] + 'px; height: ' + size[1] + 'px'
        frame.src = '?q=low'
        const until = async (what, f) => {
          for (let i = 0; i < 6000; i++) {
            const v = f(frame.contentDocument)
            if (v) return v
            await wait(20)
          }
          throw new Error('waited too long for ' + what)
        }
        const ready = () => frame.contentDocument.documentElement?.dataset.ready
        const button = (text) => [...frame.contentDocument.querySelectorAll('.menus button')].find((b) => b.textContent.startsWith(text))
        try {
          await until('the menu', (d) => d?.querySelector('.menus .doors'))
          if (ready()) throw new Error('the menu waited for the town')
          if (!button('Store').disabled) throw new Error('a store without a town')
          button('Play').click()
          await play({ w: frame.contentWindow, d: frame.contentDocument, until, ready, button, town: () => until('the town', ready) })
        } finally {
          frame.remove()
        }
      }
      const key = 'act-of-clod.v1', mine = localStorage.getItem(key), deaf = (e) => e.stopImmediatePropagation()
      // this page would take over what the other ones store
      addEventListener('storage', deaf, true)
      try {
        await start(async ({ w, d, ready, button, town }) => {
          button('Night').click()
          if (ready()) throw new Error('too late to prove anything')
          await town()
          if (!d.querySelector('.menus .setup')) throw new Error('lost the page they were on')
          if (!w.clod.game.climate.night) throw new Error('forgot that it is night')
          button('Back').click()
          if (button('Store').disabled) throw new Error('the store stayed shut')
        })
        await start(async ({ w, d, ready, button, town }) => {
          d.querySelector('.games [data-choice="roam"]').click()
          button('Start').click()
          if (ready()) throw new Error('too late to prove anything')
          if (d.querySelector('.menus .sheet') || d.querySelector('#loading.behind')) throw new Error('nothing says that they have to wait')
          // another tab saves something else before the town is there
          const other = JSON.parse(localStorage.getItem(key)), time = other.setup.time
          other.setup.time = time === 'night' ? 'day' : 'night'
          other.settings.volume = 0.35
          localStorage.setItem(key, JSON.stringify(other))
          await town()
          const { game, save } = w.clod
          if (save.settings.volume !== 0.35 || game.sound.volume !== 0.35) throw new Error('missed what the other tab did to the sound')
          if (save.setup.time !== time || game.climate.night !== (time === 'night')) throw new Error('started with the setup of the other tab')
          if (game.mode.id !== 'roam' || game.state.kind !== 'flight' || !game.state.fling.foot || game.state.fling.foot.drive.car)
            throw new Error('wanted free roam on foot, got ' + game.state.kind + ' ' + game.mode.id)
        })
        // the same with a phone that is asked to turn, and a town that is finished before it does
        const upright = 'act-of-clod.upright', told = localStorage.getItem(upright)
        localStorage.removeItem(upright)
        try {
          await start(async ({ w, d, until, ready, button, town }) => {
            d.querySelector('.games [data-choice="single"]').click()
            button('Night').click()
            w.dispatchEvent(new w.PointerEvent('pointerdown', { pointerType: 'touch' }))
            button('Start').click()
            if (ready() || !d.querySelector('.turn')) throw new Error('not asked to turn before the town was there')
            const other = JSON.parse(localStorage.getItem(key))
            if (other.setup.time !== 'night') throw new Error('never saved that it is night')
            other.setup.time = 'day'
            localStorage.setItem(key, JSON.stringify(other))
            await town()
            const { game, save } = w.clod
            if (save.setup.time !== 'day') throw new Error('the other tab was not heard')
            // and changes its mind, which only the town does not hear
            other.setup.time = 'night'
            localStorage.setItem(key, JSON.stringify(other))
            await until('the other tab', () => save.setup.time === 'night')
            d.querySelector('.turn .btn').click()
            if (game.mode.id !== 'single' || game.state.kind !== 'aim' || !game.climate.night || save.setup.time !== 'night') throw new Error('turned the phone and got ' + game.state.kind + ' by ' + save.setup.time)
          }, [390, 760])
        } finally {
          if (told === null) localStorage.removeItem(upright)
          else localStorage.setItem(upright, told)
        }
      } finally {
        if (mine === null) localStorage.removeItem(key)
        else localStorage.setItem(key, mine)
        await wait(100)
        removeEventListener('storage', deaf, true)
      }
    })()`,
  },
  {
    name: 'boot-broken',
    // a second game in a frame that does not get all its files: the loading screen has to say which kind of trouble it is, and only then
    js: `(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), page = await (await fetch('?manual&q=low')).text()
      const start = async (html, before, check, tried = true) => {
        const frame = document.body.appendChild(document.createElement('iframe')), w = frame.contentWindow
        // as if it had just tried again, or it would do so in the middle of these
        if (tried) sessionStorage.setItem('broke', 'yes')
        else sessionStorage.removeItem('broke')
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
      // the first time it tries again by itself, and everything is there. Not if that would only lead to the browser's own error page
      const until = async (what, f) => { for (let i = 0; !f(); i++) { if (i > 600) throw new Error('waited too long for ' + what); await wait(100) } }
      const lost = page.replace('</head>', '<style>:root { --shout: initial !important }</style></head>')
      for (const [html, before] of [[lost, () => {}], [page, wasm((w) => new w.TypeError('cut off'))]]) await start(html, before, async (w) => {
        await until('the second try', () => w.document.documentElement?.dataset.ready)
        if (sessionStorage.getItem('broke')) throw new Error('would not try again the next time')
      }, false)
      let asked = 0
      await start(lost, (w) => { const real = w.fetch.bind(w); w.fetch = (url, o) => o?.method === 'HEAD' ? (asked++, Promise.reject(new w.TypeError('offline'))) : real(url, o) }, async (w, failed) => {
        await until('the words', () => w.broke && asked)
        await wait(500)
        if (!/^The download broke off/.test(failed())) throw new Error('went away without a connection: ' + failed())
      }, false)
      sessionStorage.removeItem('broke')
    })()`,
  },
  {
    name: 'boot-exit',
    // the loading screen on its way out is a picture over a menu that already works
    js: `(async () => {
      const page = new DOMParser().parseFromString(await (await fetch('?manual&q=low&blank')).text(), 'text/html'), box = document.adoptNode(page.getElementById('loading'))
      document.body.append(box)
      try {
        const under = () => !box.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2))
        if (under()) throw new Error('clicks go through it before it is done')
        for (const way of ['go', 'fade']) {
          box.className = way
          if (!under()) throw new Error('takes the clicks on its way out: ' + way)
        }
      } finally {
        box.remove()
      }
      // a first visit and a second one, in a game that runs by itself
      const key = 'act-of-clod.v1', mine = localStorage.getItem(key), deaf = (e) => e.stopImmediatePropagation()
      // this page would take over what the other one stores
      addEventListener('storage', deaf, true)
      try {
        localStorage.removeItem(key)
        for (const way of ['go', 'fade']) {
          const frame = document.body.appendChild(document.createElement('iframe'))
          try {
            frame.src = '?q=low'
            await new Promise((r) => { frame.onload = r })
            const left = frame.contentDocument.getElementById('loading')
            for (let i = 0; !left.matches('.go, .fade') && i < 1200; i++) await new Promise((r) => setTimeout(r, 100))
            if (!left.classList.contains(way)) throw new Error('left with "' + left.className + '" and not ' + way)
            if (!localStorage.getItem(key)) throw new Error('nothing was stored, so the next visit is a first one again')
          } finally {
            frame.remove()
          }
        }
      } finally {
        if (mine === null) localStorage.removeItem(key)
        else localStorage.setItem(key, mine)
        // the last of the news may still be on its way
        await new Promise((r) => setTimeout(r, 200))
        removeEventListener('storage', deaf, true)
      }
    })()`,
  },
]
