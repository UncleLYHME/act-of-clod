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
        const [a] = document.querySelector(q).getAnimations()
        need(a, 'no ' + q); a.finish()
        for (let n = 0; n < 200 && document.querySelector(q).classList.contains('on'); n++) await new Promise((d) => setTimeout(d, 20))
        hud.show(false); need(!playing(q), q + ' plays while hidden'); hud.show(true)
        need(!playing(q), q + ' played again after a pause')
        // cut short by the end of a fling
        go(); hud.show(false); hud.begin(''); hud.show(true)
        need(!playing(q), q + ' came along to the next fling')
      }
      return true
    })()`,
  },
  {
    name: 'found-news',
    // something found and something on the news share the top of the screen, so they take turns
    js: `(() => {
      const { game } = clod, { hud } = game, need = (ok, what) => { if (!ok) throw new Error(what) }, up = (q) => document.querySelector(q).classList.contains('on'), wait = (s) => { for (let n = Math.ceil(s * 60); n > 0; n--) hud.follow(1 / 60, () => null) }
      const gone = async () => { const [a] = document.querySelector('.toast').getAnimations(); need(a, 'nothing to see of what was found'); a.finish(); for (let n = 0; n < 200 && up('.toast'); n++) await new Promise((d) => setTimeout(d, 20)); need(!up('.toast'), 'what was found stays for ever') }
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
      const meshes = () => { let n = 0; game.doll.root.traverse((o) => { if (o.isMesh) n++ }); return n }
      game.menus.shop(save, 'hair')
      const plain = meshes()
      click('[data-tab=body]')
      click('[data-id=cardboard] button')
      if (bot.me().worn.body !== 'cardboard' || bot.me().cash >= 200000) throw new Error('not bought')
      const dressed = meshes()
      if (dressed === plain) throw new Error('nothing to see')
      const left = bot.me().cash
      click('[data-tab=hat]')
      // by looking at it, before anybody clicks
      document.querySelector('[data-id=crown]').dispatchEvent(new PointerEvent('pointerenter'))
      if (meshes() <= dressed) throw new Error('cannot try the crown on')
      click('[data-id=crown] button')
      if (bot.me().cash !== left || bot.me().owned.includes('crown')) throw new Error('crown on credit')
      click('.shop-page footer button')
      if (meshes() !== dressed) throw new Error('left wearing the crown')
      const stored = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('clod'))))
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
    js: `(() => {
      const { game, save, step } = clod, seen = new Map(), q = (s) => document.querySelector(s)
      for (const id of ['gary', 'nana', 'dusty', 'unit']) {
        bot.seat(id, {}, { cash: 1000 })
        for (const tab of ['people', 'hair', 'eyes', 'hat', 'body', 'feet', 'back', 'kit']) {
          game.menus.shop(save, tab)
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
      const now = JSON.stringify(save.settings), want = JSON.stringify({ volume: 0.25, music: 0.6, sensitivity: 2, invert: !JSON.parse(before).invert, rumble: !JSON.parse(before).rumble, quality: 'mid' })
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
