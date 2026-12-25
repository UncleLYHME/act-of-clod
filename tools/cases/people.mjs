// Four people, four wallets, four sets of injuries, and no outfit may hide a bandage.
import { ITEMS } from '../../src/rules/catalogue.ts'
import { PEOPLE, PERSON_IDS } from '../../src/rules/people.ts'

export default [
  {
    name: 'people-hire',
    js: `(() => {
      const { game, save } = clod, card = (id) => document.querySelector('[data-id=' + id + '] button')
      bot.fling({ yaw: 0, pitch: 0.05 })
      bot.finish()
      game.toMenu()
      const hurt = JSON.stringify(save.people.gary.wear)
      if (hurt === '{}') throw new Error('Gary is fine')
      save.people.gary.cash = ${PEOPLE.nana.fee - 1}
      game.menus.shop(save, 'people')
      card('nana').click()
      if (save.outfit !== 'gary') throw new Error('hired on credit')
      save.people.gary.cash = 100000
      Object.assign(save.people.gary, { owned: ['cone'], worn: { hat: 'cone' } })
      game.menus.shop(save, 'people')
      card('nana').click()
      if (save.outfit !== 'nana' || save.people.gary.cash !== ${100000 - PEOPLE.nana.fee}) throw new Error('not hired: ' + save.outfit + ' ' + save.people.gary.cash)
      if (game.doll.worn.hat) throw new Error('Nana is wearing Gary\\'s hat')
      if (Object.keys(bot.me().wear).length || bot.me().cash) throw new Error('Nana got something of Gary\\'s')
      if ([...game.doll.wounds.values()].some((w) => w.stage)) throw new Error('Nana is wearing Gary\\'s bandages')
      bot.fling({ yaw: 0, pitch: 0.05 })
      bot.finish()
      const nana = save.people.nana.cash
      if (!nana || save.people.gary.cash !== ${100000 - PEOPLE.nana.fee}) throw new Error('paid the wrong person')
      game.toMenu()
      game.menus.shop(save, 'people')
      card('gary').click()
      if (game.doll.worn.hat !== 'cone') throw new Error('Gary is not wearing his hat')
      if (JSON.stringify(bot.me().wear) !== hurt) throw new Error('Gary changed while he was away')
      if (![...game.doll.wounds.values()].some((w) => w.stage)) throw new Error('Gary lost his bandages')
      const names = [...'gnd'].map((x, i) => { const id = ['gary', 'nana', 'dusty'][i]; if (!save.hired.includes(id)) bot.me().cash = 1e6; game.menus.shop(save, 'people'); card(id).click(); document.querySelector('[data-tab=hair]').click(); const t = document.querySelector('.shop-page h2').textContent + document.querySelectorAll('.shop-list li').length; document.querySelector('.shop-page footer button').click(); return t })
      if (new Set(names).size !== 3) throw new Error('same shop twice: ' + names)
      return { nana, names }
    })()`,
  },
  {
    name: 'people-once',
    // making somebody takes a phone a whole frame, so the store does it once for whoever sits down, and not at all for looking round
    js: `(() => {
      const { game, save } = clod, need = (ok, what) => { if (!ok) throw new Error(what) }, card = (id) => document.querySelector('[data-id=' + id + '] button'), on = () => JSON.stringify(game.doll.worn)
      const made = (act) => { const seen = new Set([game.doll]), real = game.tryOn; game.tryOn = function (w) { real.call(this, w); seen.add(this.doll) }; try { act() } finally { delete game.tryOn } return seen.size - 1 }
      Object.assign(save.people.nana, { owned: ['rinse'], worn: { hair: 'rinse' } })
      Object.assign(save.people.gary, { owned: ['cone'], worn: { hat: 'cone' }, cash: 1e6 })
      game.sit('gary')
      const out = { open: made(() => game.menus.shop(save, 'people')) }
      for (const [what, id] of [['hire', 'nana'], ['play as', 'gary'], ['play as again', 'nana']]) {
        out[what] = made(() => card(id).click())
        need(game.doll.outfit.id === id && on() === JSON.stringify(save.people[id].worn), what + ' ' + id + ': ' + game.doll.outfit.id + ' in ' + on())
      }
      // the same clothes, put on in another order
      const both = { hat: 'cone', hair: 'rinse' }
      game.tryOn(both)
      out['other order'] = made(() => game.tryOn({ hair: 'rinse', hat: 'cone' }))
      game.tryOn(bot.me().worn)
      out.department = made(() => document.querySelector('[data-tab=hair]').click())
      need(JSON.stringify(Object.values(out)) === '[0,1,1,1,0,0]', 'made too often: ' + JSON.stringify(out))
      // what is only tried on goes on, and comes off again
      const plain = on(), other = [...document.querySelectorAll('.ware')].find((li) => li.dataset.id !== 'rinse')
      other.dispatchEvent(new PointerEvent('pointerenter'))
      need(on().includes(other.dataset.id), 'cannot try on ' + other.dataset.id)
      document.querySelector('.shop-list').dispatchEvent(new PointerEvent('pointerleave'))
      need(on() === plain, 'still wearing ' + on())
      return out
    })()`,
  },
  ...PERSON_IDS.map((id) => ({
    name: `people-bandages-${id}`,
    // look at the gauze from all round, in every outfit: it has to be the first thing in the way
    js: `(() => {
      const { game, THREE } = clod, bad = [], ray = new THREE.Raycaster(), items = ${JSON.stringify(ITEMS.filter((i) => i.who === id).map(({ id: item, slot }) => ({ item, slot })))}
      bot.seat('${id}')
      game.toMenu()
      let looks = 0, least = 1
      // every hat with every armour, and everything else by itself
      const of = (s) => items.filter((i) => i.slot === s), sets = [[], ...items.filter((i) => i.slot !== 'back').map((i) => [i]), ...of('hat').flatMap((a) => of('body').map((b) => [a, b])), ...of('hair').flatMap((a) => of('eyes').map((b) => [a, b]))]
      for (const set of sets) {
        game.tryOn(Object.fromEntries(set.map((i) => [i.slot, i.item])))
        const doll = game.doll
        for (const stage of [2, 3]) for (const part of ['head', 'chest', 'pelvis']) {
          doll.patch(part, stage)
          const gauze = doll.wounds.get(part).group.children[0], under = doll.layers[part]
          for (const m of [gauze, ...under]) { m.updateMatrix(); m.matrixWorld.copy(m.matrix) }
          let seen = 0, n = 0
          for (const y of { head: [0.15, 0.17], chest: [-0.14, -0.08], pelvis: [-0.045, -0.03] }[part]) for (let k = 0; k < 24; k++) {
            const a = (k / 24) * Math.PI * 2 + 0.05
            ray.set(new THREE.Vector3(Math.sin(a) * 2, y, Math.cos(a) * 2), new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)))
            const hit = ray.intersectObjects([gauze, ...under], false)[0]
            n++
            if (hit?.object === gauze) seen++
          }
          looks++
          least = Math.min(least, seen / n)
          if (seen / n < 0.6) bad.push([set.map((i) => i.item).join('+') || 'plain', part, stage, (seen / n).toFixed(2)].join(' '))
        }
      }
      if (bad.length) throw new Error(bad.length + ' of ' + looks + ' covered: ' + bad.slice(0, 8).join(', '))
      return { looks, least: +least.toFixed(2) }
    })()`,
  })),
]
