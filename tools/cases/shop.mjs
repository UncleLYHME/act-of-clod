// Money in, clothes on, and the clothes have to matter.
export default [
  {
    name: 'news',
    // the version in the corner opens the release notes, and says so until they have been read
    js: `(() => {
      const { game, save, step } = clod, need = (ok, what) => { if (!ok) throw new Error(what) }, tag = () => document.querySelector('button.version')
      Object.assign(save, { flings: 0, read: '' }); game.toMenu()
      need(/^v\\d/.test(tag().textContent) && !tag().querySelector('i'), 'news on the first day: ' + tag().textContent)
      save.flings = 3; game.toMenu()
      need(tag().querySelector('i') && tag().textContent.startsWith('What'), 'does not say there is news')
      tag().click(); step(1, 1 / 60, false)
      const notes = document.querySelectorAll('.news li').length, top = document.querySelector('.news header b').textContent
      need(notes > 0 && JSON.parse(localStorage.getItem('act-of-clod.v1')).read === save.read && 'v' + save.read === top, 'not read, or not remembered')
      document.querySelector('[data-back]').click()
      need(tag().textContent === top && !tag().querySelector('i'), 'still says there is news')
      return { top, notes }
    })()`,
  },
  {
    name: 'found-once',
    // captions do not play again whenever the rest of the display comes back
    js: `(async () => {
      const { hud } = clod.game, need = (ok, what) => { if (!ok) throw new Error(what) }, playing = (q) => document.querySelector(q).getAnimations().length
      bot.fling({ yaw: 0, pitch: 0.4 })
      for (const [q, go] of [['.note', () => hud.say('Timber!')], ['.toast', () => hud.toast('A gnome', 'It does not look grateful.')]]) {
        hud.begin(''); go()
        const caption = () => document.querySelector(q).getAnimations()[0]
        const a = caption()
        need(a, 'no ' + q)
        a.currentTime = 725
        hud.show(false); need(!playing(q), q + ' plays while hidden'); hud.show(true)
        need(Math.abs(caption()?.currentTime - 725) < 1, q + ' restarted instead of resuming')
        // Open the map on the last frame, before animationend is delivered.
        caption().finish()
        hud.show(false); need(!playing(q), q + ' plays while hidden'); hud.show(true)
        need(!playing(q), q + ' played again after a pause')
        // Replacing a message before the browser delivers the old finish
        // event must leave the new message on screen.
        go(); const old = caption(); old.finish(); go()
        const latest = caption()
        need(latest && latest !== old && latest.playState === 'running', q + ' replacement did not start')
        // On a busy renderer two frames can outlast the whole caption.
        // Let the old event arrive with the new animation held in place.
        latest.pause()
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        need(caption() === latest, q + ' replacement went missing')
        latest.finish(); await latest.finished
        need(!document.querySelector(q).classList.contains('on'), q + ' did not clear')
        // cut short by the end of a fling
        go(); hud.show(false); hud.begin(''); hud.show(true)
        need(!playing(q), q + ' came along to the next fling')
      }
      return true
    })()`,
  },
  {
    name: 'found-payments',
    // The money room pays once before its notice and four times during it.
    js: `(async () => {
      const { game, step, THREE } = clod
      game.play('roam')
      step(16, 1 / 60, false)
      const fling = game.state.fling, { claim } = fling
      const before = claim.total
      game.found('press', game.walker.pos.clone(), new THREE.Vector3())
      const notice = document.querySelector('.toast.on')
      if (!notice?.textContent.includes('+$2,500')) throw Error('missing discovery payment')
      const [animation] = notice.getAnimations()
      animation.pause()
      animation.currentTime = 420
      for (let i = 0; i < 150; i++) {
        step(1, 1 / 60, false)
        if (document.querySelector('.pop')) throw Error('payment over the discovery at frame ' + i)
      }
      const total = document.querySelector('.total').textContent
      if (claim.total - before !== 7300 || total !== '$' + claim.total.toLocaleString('en-US')) throw Error('missing banknotes: ' + total)
      animation.finish()
      await animation.finished
      fling.bonus('Next payment', 800)
      if (document.querySelector('.pop')?.textContent !== '+$800') throw Error('payment missing after discovery')
      return total
    })()`,
  },
  {
    name: 'found-news',
    // something found and something on the news share the top of the screen, so they take turns
    js: `(() => {
      const { game } = clod, { hud } = game, need = (ok, what) => { if (!ok) throw new Error(what) }, up = (q) => document.querySelector(q).classList.contains('on'), wait = (s) => { for (let n = Math.ceil(s * 60); n > 0; n--) hud.follow(1 / 60, () => null) }
      const gone = async () => {
        const [a] = document.querySelector('.toast').getAnimations()
        need(a, 'nothing to see of what was found')
        a.finish()
        await a.finished
        need(!up('.toast'), 'what was found stays for ever')
      }
      const quiet = () => { hud.begin(''); wait(0.02); need(!up('.live') && !up('.toast'), 'not a clean start') }
      return (async () => {
        bot.fling({ yaw: 0, pitch: 0.4 })
        quiet(); hud.news('Goose elected mayor'); wait(1); need(up('.live'), 'no news')
        hud.toast('A gnome', 'It does not look grateful.'); wait(0.1); need(up('.toast') && !up('.live'), 'the news is under what was found')
        await gone(); wait(0.1); need(!up('.toast') && up('.live'), 'the news was cut off')
        wait(4); need(!up('.live'), 'the news stays for ever')
        quiet(); hud.toast('A gnome', 'It does not look grateful.'); hud.news('Goose resigns'); wait(4); need(!up('.live'), 'the news did not wait')
        await gone(); wait(4); need(up('.live'), 'the news lost time while it waited')
        hud.toast('A gnome', 'It does not look grateful.'); await gone(); wait(0.1); need(!up('.live'), 'old news came back')
        game.toMenu()
        return 'took turns'
      })()
    })()`,
  },
  {
    name: 'shop-spree',
    // by hand, through the page: earn it, buy it, wear it, find it again after a reload
    js: `(() => {
      const { game, save, step } = clod
      bot.fling({ yaw: 0, pitch: 0.05 })
      bot.finish()
      const earned = bot.me().cash
      if (!earned || earned !== save.lifetime) throw new Error('payout not in the wallet: ' + earned)
      if (!document.querySelector('.cash')?.textContent.includes(earned.toLocaleString('en-US'))) throw new Error('form does not show the wallet')
      bot.me().cash = 200000
      game.toMenu()
      const click = (q) => { const e = document.querySelector(q); if (!e) throw new Error('no ' + q); e.click(); step(2, 1 / 60, false) }
      // A single armour mesh can replace a single tie. Check the layer
      // actually worn on each body part, including visibility up to the root.
      const layers = (part) => {
        const worn = game.doll.layers[part]
        let n = 0
        game.doll.root.traverseVisible((o) => { if (worn.includes(o)) n++ })
        return n
      }
      game.menus.shop(save, 'hair')
      const shirt = layers('chest'), bare = layers('head')
      click('[data-tab=body]')
      click('[data-id=cardboard] button')
      if (bot.me().worn.body !== 'cardboard' || bot.me().cash >= 200000) throw new Error('not bought')
      const dressed = layers('chest')
      if (dressed <= shirt) throw new Error('no visible armour')
      const left = bot.me().cash
      click('[data-tab=hat]')
      // by looking at it, before anybody clicks
      document.querySelector('[data-id=crown]').dispatchEvent(new PointerEvent('pointerenter'))
      if (layers('head') <= bare || layers('chest') !== dressed) throw new Error('cannot try the crown on over the armour')
      click('[data-id=crown] button')
      if (bot.me().cash !== left || bot.me().owned.includes('crown')) throw new Error('crown on credit')
      click('.shop-page footer button')
      if (layers('head') !== bare || layers('chest') !== dressed) throw new Error('left with the wrong outfit')
      const stored = JSON.parse(localStorage.getItem('act-of-clod.v1'))
      if (stored.people.gary.worn.body !== 'cardboard' || stored.people.gary.cash !== left) throw new Error('not stored')
      return { earned, left }
    })()`,
  },
  {
    name: 'shop-gear',
    // the same throw with and without the expensive things
    js: `(() => {
      const { game, save } = clod
      const go = (who, worn, stock = {}) => {
        if (game.state.kind !== 'menu') game.toMenu()
        bot.seat(who, worn, { stock })
        bot.fling({ yaw: 0.02, pitch: 0.3 })
        // whoever has flung before has a better sling, and that is not the gear
        const v = game.ragdoll.velocity(new clod.THREE.Vector3()).length() / game.perks.tape
        // before anything on the way hands out more
        const { tantrums } = game.state.fling
        clod.step(70, 1 / 60, false)
        const { y } = game.ragdoll.velocity(new clod.THREE.Vector3())
        const r = bot.finish(), sum = (l) => l.reduce((a, b) => a + b, 0)
        // for as many knocks, or it goes by who happened to land on what
        return { v, y, tantrums, total: r.total, hurt: sum(Object.values(bot.me().wear)) / sum([...bot.last.claim.hurt.values()].map((n) => Math.min(1, n / 36))), booms: stock.bomb }
      }
      const plain = go('dusty', {}), rocket = go('dusty', { back: 'rocket' }), wings = go('unit', { back: 'wings' }), heavy = go('unit', {}), wrap = go('dusty', { body: 'mat' }), bomb = go('dusty', {}, { bomb: 1, bribe: 1 })
      if (rocket.v < plain.v * 1.08 || rocket.tantrums <= plain.tantrums) throw new Error('rocket ' + JSON.stringify([plain, rocket]))
      if (wings.y < heavy.y + 0.8) throw new Error('wings ' + JSON.stringify([heavy, wings]))
      if (heavy.y > plain.y - 0.3) throw new Error('Unit 4 is not heavy ' + JSON.stringify([plain, heavy]))
      if (!(wrap.hurt < plain.hurt * 0.8)) throw new Error('crash mat ' + JSON.stringify([plain, wrap]))
      if (bomb.booms !== 0) throw new Error('briefcase did not go off')
      return { plain, bomb }
    })()`,
  },
  {
    name: 'shop-photos',
    // everything for sale has a picture of its own, and the till tells the truth
    js: `(async () => {
      const { game, save, step } = clod, seen = new Map(), q = (s) => document.querySelector(s)
      for (const id of ['gary', 'nana', 'dusty', 'unit']) {
        bot.seat(id, {}, { cash: 1000 })
        for (const tab of ['people', 'hair', 'eyes', 'hat', 'body', 'feet', 'back', 'kit']) {
          game.menus.shop(save, tab)
          await bot.pictures()
          for (const li of document.querySelectorAll('.ware')) {
            const { src } = li.querySelector('img'), was = seen.get(src)
            if (src.length < 3000) throw new Error('nothing in the picture of ' + li.dataset.id)
            if (was && was !== li.dataset.id) throw new Error(was + ' and ' + li.dataset.id + ' look the same')
            seen.set(src, li.dataset.id)
          }
        }
      }
      bot.seat('gary', {}, { cash: 10000 })
      game.menus.shop(save, 'hat')
      q('[data-id=crown] button').click()
      if (!q('.till.short') || !q('.patter').textContent.includes('short')) throw new Error('no fuss about the money')
      q('[data-id=cone] button').click()
      if (!q('.till.ring') || !q('[data-id=cone] .sold') || !q('.patter').textContent.includes('Sold')) throw new Error('no fuss about the sale')
      step(120, 1 / 60, false)
      const want = '$' + bot.me().cash.toLocaleString('en-US')
      if (bot.me().cash >= 10000 || q('.till output').textContent !== want) throw new Error('the till says ' + q('.till output').textContent + ', not ' + want)
      return { photos: seen.size }
    })()`,
  },
  {
    name: 'shop-waiting',
    // the pictures come one by one, and whoever is in the store does not have to wait for them
    js: `(async () => {
      const { game, save, step, renderer } = clod, m = game.menus, photos = m.act.photos(), need = (ok, what) => { if (!ok) throw new Error(what) }
      const q = (s) => document.querySelector(s), tab = (id) => q('[data-tab=' + id + ']').click(), empty = () => [...document.querySelectorAll('.ware img')].filter((e) => e.src.startsWith('data:image/gif')).length
      const beat = async (n) => { for (let i = 0; i < n; i++) { step(1, 1 / 60, false); await new Promise((done) => setTimeout(done, 6)) } }
      let drawn = 0, read = 0
      const { render, readRenderTargetPixels } = renderer
      renderer.render = function (...a) { drawn++; return render.apply(this, a) }
      renderer.readRenderTargetPixels = function (...a) { read++; return readRenderTargetPixels.apply(this, a) }
      const old = [photos.album, photos.latest].map((l) => [l, new Map(l)]), fresh = () => old.forEach(([l]) => l.clear())
      try {
        fresh()
        m.shop(save, 'kit')
        need(empty() === 6 && !drawn, 'a picture before the first frame')
        // the same place on the page, the same thing in hand, nothing moved
        const list = q('.shop-list'), hold = q('[data-id=tape] button'), where = () => JSON.stringify([...document.querySelectorAll('.shelf, .shelf img, .ware .btn')].map((e) => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]))
        hold.focus({ preventScroll: true })
        list.scrollTop = 40
        const at = list.scrollTop, before = where()
        await bot.pictures()
        need(document.activeElement === hold && hold.isConnected && list.scrollTop === at && where() === before, 'the page moved when the pictures came')
        need(drawn === 6 && !read, drawn + ' pictures of 6 things, ' + read + ' of them waited for')
        // the same shelf in peace and quiet, to compare with
        fresh()
        tab('hair')
        await bot.pictures()
        const calm = new Map([...document.querySelectorAll('.ware')].map((li) => [li.dataset.id, li.querySelector('img').src]))
        need(calm.size > 1 && new Set(calm.values()).size === calm.size, 'two of the same picture')
        // round every department before anything is ready, and back: only what is still on the page is finished
        for (const wait of [0, 1, 2, 3, 4]) {
          fresh()
          for (const id of ['hat', 'kit', 'hair', 'people', 'hair']) { tab(id); await beat(wait) }
          await bot.pictures()
          const ids = [...document.querySelectorAll('.ware')].map((li) => [li.dataset.id, li.querySelector('img').src])
          for (const [id, src] of ids) need(photos.album.get(id) === src && src === calm.get(id), 'the wrong picture of ' + id)
          need(!photos.wanted.size && photos.scene.children.length === 3, 'something was left in the studio')
        }
        // buying redraws the shelves
        fresh()
        bot.me().cash = 1e6
        tab('hat'); await beat(1)
        q('[data-id=cone] button').click()
        need(document.activeElement === q('[data-id=cone] button'), 'lost the place after a purchase')
        await bot.pictures()
        // somebody else in the chair
        fresh()
        save.hired = ['gary', 'nana']
        tab('people'); await beat(2)
        q('[data-id=nana] button').click()
        await bot.pictures()
        need(save.outfit === 'nana' && photos.latest.size === 4, 'not everybody has a portrait')
        // sitting down where they sat already opens the shop again
        fresh()
        m.shop(save, 'people'); await beat(1)
        q('[data-id=nana] button').click()
        await bot.pictures()
        // healed while the portrait is being taken: the old one is not kept
        fresh()
        bot.me().wear = { head: 3, chest: 3 }; bot.me().cash = 1e6
        m.shop(save, 'people'); await beat(3)
        q('[data-id=hospital] button').click()
        await bot.pictures()
        const people = [...photos.album.keys()].filter((k) => k.startsWith('nana'))
        need(people.length === 1 && people[0] === photos.latest.get('nana') && people[0].endsWith(',0,0]'), 'portraits of Nana: ' + people)
        // out of the door and into the sling: nothing more is taken until somebody comes back
        for (const wait of [1, 2, 3]) {
          fresh()
          m.shop(save, 'kit'); await beat(wait)
          q('.shop-page footer button').click()
          need(!photos.job && !photos.wanted.size && photos.scene.children.length === 3, 'took the work home')
          bot.fling({ yaw: 0.05, pitch: 0.3 })
          drawn = 0
          await beat(20)
          need(!drawn && game.state.kind === 'flight', 'pictures taken in mid-air: ' + drawn)
          game.toMenu()
          m.shop(save, 'kit')
          await bot.pictures()
        }
        // a card that does not answer costs a picture, not the store
        fresh()
        const ask = renderer.readRenderTargetPixelsAsync
        renderer.readRenderTargetPixelsAsync = () => Promise.reject()
        tab('hat'); await beat(30)
        renderer.readRenderTargetPixelsAsync = ask
        need(renderer.getRenderTarget() === null, 'the town is drawn on the film')
        need(empty() && !photos.wanted.size && !photos.job && photos.scene.children.length === 3, 'stuck')
        tab('hat')
        await bot.pictures()
        // nor does one that never answers at all, and an answer that comes too late spoils nothing
        fresh()
        let late
        renderer.readRenderTargetPixelsAsync = () => new Promise((_, no) => { late = no })
        tab('kit'); await beat(8)
        renderer.readRenderTargetPixelsAsync = ask
        need(photos.away, 'nobody is waiting')
        Object.assign(photos.away, { until: 0, frames: 1e9 })
        await beat(1)
        late()
        for (let i = 0; i < 400 && empty() > 1; i++) await beat(1)
        need(empty() === 1 && !photos.away && !photos.job, 'still waiting for it: ' + empty())
        // something breaks in the middle of a picture
        fresh()
        const { compile } = renderer, clear = renderer.getClearAlpha()
        renderer.compile = () => { throw new Error('no film') }
        tab('hat')
        try { await beat(6) } catch { /* that is the idea */ } finally { renderer.compile = compile }
        need(renderer.getRenderTarget() === null && renderer.getClearAlpha() === clear, 'the studio was left as it was')
        return { departments: 5 }
      } finally { Object.assign(renderer, { render, readRenderTargetPixels }) }
    })()`,
  },
  {
    name: 'settings-stick',
    // every control has to do something now, and still be like that tomorrow
    js: `(() => {
      const { game, save, step, input, post } = clod, all = (s) => [...document.querySelectorAll(s)], before = JSON.stringify(save.settings), quality = post.quality
      const open = () => { game.toMenu(); all('.doors .btn').at(-1).click(); step(2, 1 / 60, false) }
      open()
      const [sound, music, look] = all('.fader input'), [flip, buzz] = all('.lever input')
      for (const [e, v] of [[sound, 0.25], [music, 0.6], [look, 2]]) { e.value = v; e.dispatchEvent(new Event('input')) }
      flip.click()
      buzz.click()
      document.querySelector('[data-quality=mid]').click()
      step(30, 1 / 60, false)
      const now = JSON.stringify(save.settings), want = JSON.stringify({ ...JSON.parse(before), volume: 0.25, music: 0.6, sensitivity: 2, invert: !JSON.parse(before).invert, rumble: !JSON.parse(before).rumble, quality: 'mid' })
      if (now !== want) throw new Error('set ' + now + ', wanted ' + want)
      if (input.sensitivity !== 2 || input.invert !== save.settings.invert || input.rumbles !== save.settings.rumble || post.quality !== 'mid') throw new Error('nobody was told')
      if (JSON.stringify(JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('clod')))).settings) !== want) throw new Error('not stored')
      open()
      if (all('.fader input').map((i) => i.value).join() !== '0.25,0.6,2' || document.querySelector('[data-quality=mid]').getAttribute('aria-pressed') !== 'true') throw new Error('the page forgot')
      // leave it as it was for the next one
      document.querySelector('[data-quality=' + quality + ']').click()
      const old = JSON.parse(before)
      all('.fader input').forEach((e, i) => { e.value = [old.volume, old.music, old.sensitivity][i]; e.dispatchEvent(new Event('input')) })
      all('.lever input').forEach((e) => e.click())
      return JSON.parse(want)
    })()`,
  },
]
