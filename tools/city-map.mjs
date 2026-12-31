// Use the paused map with real controls. The survey comes from the
// populated level, so this catches a lift entrance hidden by a fixture.
import assert from 'node:assert/strict'
import { buildings, stations, garages, platforms, highlights } from '../src/game/city-stops.ts'
import { STRIDE, cell } from '../src/game/survey.ts'
import { PORTLAND } from '../src/world/city/portland.ts'
import { painted } from './browser.mjs'
import { forecourt } from './forecourt.mjs'

const stops = [...new Set([...buildings, ...platforms, ...stations, ...garages, ...highlights])]
const info = stops.map(s => ({
  name: s.listing?.address ?? s.name, x: s.front.x, z: s.front.z,
  k: cell(Math.round(s.front.x), Math.round(s.front.z)), drive: s.symbol !== 'city',
}))
const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  page.setDefaultTimeout(6000)
  const tick = () => page.evaluate(() => bay.wait(.08))
  const tap = async k => { await page.keyboard.press(k); await tick() }
  const choose = async name => {
    await page.getByRole('button', { name, exact: true }).tap()
    await tick()
    await painted(page)
  }
  const size = async (width, height) => { await page.setViewportSize({ width, height }); await tick(); await painted(page) }
  const search = page.locator('.city-search'), paper = page.locator('.city-paper canvas')
  const list = page.locator('.directory button:not(.more)')
  const chosen = () => page.evaluate(() => bay.g.guide.target?.name ?? null)
  const pad = i => page.evaluate(i => {
    const { pad, wait } = bay
    pad.buttons[i].pressed = true
    wait(.05)
    pad.buttons[i].pressed = false
    wait(.16)
    return document.activeElement.textContent
  }, i)
  const layout = async () => {
    await page.evaluate(() => {
      const { need } = bay
      const sheet = document.querySelector('.city-map'), bounds = sheet.getBoundingClientRect()
      const items = [...sheet.querySelectorAll('button, a, canvas, input, .directory, header b, .city-filters, .city-paper, .city-lookup')]
        .filter(b => b.offsetWidth && b.offsetHeight && b.checkVisibility() && !b.closest('.directory li'))
      for (const el of items) {
        const b = el.getBoundingClientRect(), name = el.className || el.nodeName
        const clip = b.left < bounds.left - 1 || b.right > bounds.right + 1 ||
          b.top < bounds.top - 1 || b.bottom > bounds.bottom + 1 || el.scrollWidth > el.clientWidth + 1
        const over = items.filter(k => !el.contains(k) && !k.contains(el)).find(k => {
          const r = k.getBoundingClientRect()
          return Math.min(r.right, b.right) - Math.max(r.left, b.left) > 2 &&
            Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 2
        })
        need(!clip && !over, [innerWidth, innerHeight, name, clip, over?.className].join(' '))
      }
      need(sheet.querySelector('.directory').clientHeight >= 84 && sheet.querySelector('canvas').offsetHeight >= 88,
        'not enough map or results at ' + [innerWidth, innerHeight])
    })
  }

  console.log('survey', await page.evaluate(({ info, stride }) => {
    const { g, wait, need } = bay
    bot.clean()
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.24)
    const { foot, road } = g.guide.directions.survey
    let worst = '', maximum = 0
    for (const { k, x, z, name, drive } of info) {
      let best = Infinity
      for (let i = -4; i <= 4; ++i) for (let j = -4; j <= 4; ++j) {
        if (foot[k + i + j * stride]) best = Math.min(best, Math.hypot(Math.round(x) + i - x, Math.round(z) + j - z))
      }
      if (maximum < best) { maximum = best; worst = name }
      need(best < 2.2 && (!drive || road[k]), 'inaccessible ' + name)
    }
    return { count: info.length, maximum, worst }
  }, { info, stride: STRIDE }))

  // Bumpers change sheets. Down follows the results instead of skipping to the footer.
  await pad(8)
  assert.equal(await pad(4), 'City')
  assert.equal(await pad(13), 'Services')
  assert.equal(await pad(15), 'Jobs')
  await pad(0)
  await pad(13)
  assert.match(await pad(13), /^Air Mail/)
  assert.match(await pad(13), /^Split Second Ices/)
  assert.match(await pad(13), /^Taxi shift/)
  await pad(0)
  assert.equal(await chosen(), 'Taxi shift')
  await tap('m')
  await choose('Clear pin')
  assert.equal(await chosen(), null)

  await size(1370, 800)
  await tap('m')
  await choose('City')
  const credit = page.locator('.map-credit')
  assert.match(await credit.innerText(), /OpenStreetMap contributors/)
  const href = await credit.locator('a[download]').getAttribute('href')
  const data = JSON.parse(decodeURIComponent(href.split(',')[1]))
  assert.equal(data.licence, 'https://opendatacommons.org/licenses/odbl/1-0/')
  assert.deepEqual(data.streets, PORTLAND)
  for (const [tab, n] of [['Explore', 19], ['Trains', 20], ['Services', 24], ['Jobs', 3], ['Buildings', 40]]) {
    await choose(tab)
    assert.equal(await list.count(), n)
    await layout()
    await shot('city-' + tab.toLowerCase())
  }
  await page.locator('.directory .more').tap()
  await tick()
  assert.equal(await list.count(), 80)
  assert.ok(await list.nth(40).evaluate(b => b === document.activeElement))
  await search.focus()
  await page.keyboard.type('m p / 4')
  await tick()
  assert.equal(await search.inputValue(), 'm p / 4')
  await search.fill('no_such_city_address')
  await tap('Enter')
  assert.equal(await list.count(), 0)
  assert.ok(await search.isVisible())
  await tap('Escape')
  assert.equal(await search.inputValue(), '')
  assert.equal(await list.count(), 40)
  await search.fill('books')
  assert.ok(await list.count() > 10)
  await tap('ArrowDown')
  assert.ok(await list.first().evaluate(b => b === document.activeElement))
  await search.fill('632 Alder')
  assert.equal(await list.count(), 1)
  await shot('city-library')
  await tap('Enter')
  assert.equal(await chosen(), 'Alder Street Library')
  assert.ok(await page.evaluate(() => bay.g.guide.trail.metres > 500))
  await tap('m')
  assert.equal(await page.locator('.directory [aria-pressed=true]').count(), 1)
  await choose('Clear pin')
  await tap('m')
  await choose('City')

  // A drag must not commit the pin. A tap at the same zoom must.
  const serial = () => paper.evaluate(c => c.toDataURL())
  await choose('Zoom in')
  const rect = await paper.boundingBox()
  const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2
  const image = await serial()
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx - 68, cy + 46, { steps: 5 })
  await page.mouse.up()
  assert.ok(await serial() !== image && !await chosen())
  await choose('Fit')
  await search.fill('632 Alder')
  await page.touchscreen.tap(cx, cy)
  await tick()
  assert.equal(await chosen(), 'Alder Street Library')
  await tap('m')
  await choose('Clear pin')
  await tap('m')
  await choose('City')
  await search.fill('1 Backlash Lane')
  await tap('Enter')
  assert.equal(await page.evaluate(() => bay.g.guide.target?.building?.spec.name), '1 Backlash Lane')
  await tap('m')
  await choose('Clear pin')

  await page.evaluate(() => {
    bay.tap()
    bot.transfer(true)
    bay.wait(.22)
    bay.need(bay.g.guide.vehicle, 'missing driver')
  })
  await tap('m')
  await choose('City')
  await choose('Buildings')
  await list.first().tap()
  await tick()
  await tap('m')
  for (const [w, h] of [[320, 568], [390, 475], [390, 844], [500, 320], [568, 320], [840, 390], [620, 480], [1000, 652]]) {
    await size(w, h)
    assert.equal(await page.locator('.city-map footer button:visible').count(), 6)
    await layout()
    if (w === 320 || w === 500) await shot('city-driver-' + w)
  }
  await choose('Clear pin')
  await page.evaluate(() => {
    const { g, park, wait } = bay
    park(g.guide.vehicle, 740, 45, Math.PI / 2)
    wait(.48)
  })
  await tap('m')
  await choose('Repairs')
  assert.equal(await chosen(), 'Main Street Motors')
  await tap('m')
  await choose('Fuel')
  const pump = await page.evaluate(() => {
    const { g, town, wait } = bay, p = g.guide.target
    const nearest = town.stations.slice(1).sort((a, b) => {
      const gap = ({ place }) => Math.hypot(place.x - g.guide.at.x, place.z - g.guide.at.z)
      return gap(a) - gap(b)
    })[0]
    bay.need(p?.name === nearest.place.name && g.guide.driveUp, 'wrong petrol station')
    for (const pump of nearest.pumps) pump.thing.remove()
    wait(.12)
    return p.name
  })
  assert.equal(await chosen(), null)
  await tap('m')
  await choose('Services')
  await search.fill(pump)
  assert.ok(await list.first().isDisabled())
  await choose('Fuel')
  assert.notEqual(await chosen(), pump)
  assert.ok(await chosen())
  console.log('Passed city lookup, map, pad, phone layouts, visits and closures at', hz, 'Hz')
})
