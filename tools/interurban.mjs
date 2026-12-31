// Enter from street level, ride the Morrison line over the river,
// change at Grand Square and take the northbound train.
import { forecourt } from './forecourt.mjs'
import { pinStation, rider } from './rail-rider.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 1000, height: 585 })
  await rider(page)
  await page.evaluate(() => { bay.stand(bay.lines[0].stops[0].at, 17.87, Math.PI) })
  await pinStation(page, 'Ankeny')
  await page.evaluate(() => {
    const { expectRoute, need, g } = bay
    const trip = expectRoute('Take the lift at Old Town')
    need(trip.lift.name === 'Old Town' && trip.tracks.length === 2 && trip.changes.join() === 'Grand Square', 'wrong route')
    need(g.guide.trail.metres > 300, 'missing ride distance')
  })
  await shot('west-station')
  await page.evaluate(() => {
    const { main, p, w, walk, wait, lines, need, until, info } = bay
    const shaft = main.platforms[0].lift, { x, z } = lines[0].stops[0].lift
    walk(x, z)
    until(() => p.y > 3, 2.1, 'lift failed to leave')
    need(w.underfoot === shaft.body && w.grounded, 'lost lift at ' + info())
    wait(.45)
  })
  await shot('west-lift')
  await page.evaluate(() => {
    const { p, main, until, walk, lines, need } = bay
    until(() => main.platforms[0].lift.floor && main.platforms[0].lift.door === 1, 5, 'no upper landing')
    bay.expectRoute('Walk out onto the platform')
    walk(lines[0].stops[0].at, 17.35)
    need(Math.abs(p.y - lines[0].floor - .88) < .05, 'missed platform')
  })
  await page.evaluate(() => { bay.expectRoute('Board for East Woods', 'Wait for East Woods') })
  await shot('west-platform')
  await page.evaluate(() => {
    const { p, walk, wait, need, info, lines, w, main } = bay
    const x = lines[0].stops[0].at
    walk(x, 15.36)
    wait(1.84)
    need(main.run.door === 1 && !main.run.speed, 'left with rider in doorway')
    walk(x, 14)
    need(w.underfoot === main.body && main.aboard(p), 'missed train ' + info())
  })
  await page.evaluate(() => {
    const { expectRoute, g, town, need } = bay
    expectRoute('Ride to Grand Square')
    const nav = g.guide.directions, follow = nav.follow
    nav.follow = function (...args) {
      need(!town.east.transit.trains.some(t => t.aboard(g.guide.at)), 'street search while riding')
      return follow.apply(this, args)
    }
  })
  await shot('morrison-car')
  await page.evaluate(() => {
    const { main, p, w, wait, until, need, info } = bay
    until(() => main.run.speed > .2, 7, 'train never left')
    const dx = p.x - main.at.x
    for (let i = 0; i < bay.hz * 10 && main.run.position < 158; ++i) {
      wait()
      need(w.grounded && w.underfoot === main.body && Math.abs(p.x - main.at.x - dx) < .03, 'lost coach ' + info())
    }
  })
  await shot('morrison-river')
  await page.evaluate(() => {
    const { expectRoute, main, need, tap } = bay
    const trip = expectRoute('Ride to Grand Square')
    need(Math.abs(trip.tracks[0].from - main.run.position) < .01, 'route starts behind the train')
    tap('KeyM')
  })
  await page.evaluate(() => {
    const text = document.querySelector('.city-map .byline')?.textContent
    bay.need(text?.includes('Grand Square') && text.includes('North Quay'), 'missing change ' + text)
  })
  await shot('river-itinerary')
  for (const [width, height] of [[320, 568], [568, 320], [1000, 585]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const row = document.querySelector('.city-map .directory [aria-pressed=true]')
      const r = row.getBoundingClientRect(), list = row.closest('.directory').getBoundingClientRect()
      const count = document.querySelector('.city-map header b')
      bay.need(count.innerText === '20 platforms' && count.scrollWidth <= count.clientWidth + 1, 'platform count at ' + innerWidth)
      bay.need(row.innerText.includes('Ride to Grand Square') && r.top >= list.top - 1 && r.bottom <= list.bottom + 1 &&
        row.scrollWidth <= row.clientWidth + 1, 'missing on-board directions at ' + innerWidth)
    })
    if (width === 320) await shot('train-phone')
  }
  // Keep street labels and all matching roofs when browsing other
  // tabs with a rail route still pinned underneath.
  await page.getByRole('button', { name: 'Buildings', exact: true }).click()
  const ink = colour => page.locator('.city-paper canvas').evaluate((canvas, colour) => {
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    let count = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === colour[0] && pixels[i + 1] === colour[1] && pixels[i + 2] === colour[2]) ++count
    }
    return count
  }, colour)
  const labels = await ink([0x59, 0x43, 0x2c])
  await shot('train-houses')
  await page.locator('.city-search').fill('home')
  const dots = await ink([0x43, 0x37, 0x76])
  await shot('train-search')
  if (labels < 20 || dots < 200) throw Error('Map obscured by route ' + JSON.stringify({ labels, dots }))
  await page.getByRole('button', { name: 'Trains', exact: true }).click()
  await page.evaluate(() => bay.tap('KeyM'))
  console.log('river', await page.evaluate(() => {
    const { board, main, need, info, p, walk, look, w, tap, wait } = bay
    board(main, 1)
    need(main.aboard(p) && w.grounded, 'lost rider into station ' + info())
    walk(240.58, 14)
    look(240.58, 13)
    need(bay.g.state.fling.foot.visit.action === 'Sit', 'no seat ' + info())
    tap()
    wait(.91)
    need(bay.g.state.fling.foot.sitting?.settled, 'missed seat ' + info())
    return info()
  }))
  await shot('interurban-seat')
  await page.evaluate(() => {
    const { main, p, need, g, wait, until, info } = bay
    until(() => main.run.speed > 12, 9, 'stuck at East Market')
    wait(1.6)
    const seat = g.state.fling.foot.sitting?.seat
    need(seat?.thing === main.body && Math.abs(seat.at.x - p.x) < .15 && main.aboard(p), 'seat left behind ' + info())
  })
  await page.evaluate(() => { bay.expectRoute('Get off at Grand Square') })
  await shot('interurban-riding')
  console.log('change', await page.evaluate(() => {
    const { board, walk, main, need, info, wait, tap, w } = bay
    board(main, 2)
    bay.expectRoute('Get off here · Change for Grand')
    tap()
    wait(.63)
    need(w.grounded && !bay.g.state.fling.foot.sitting, 'could not stand ' + info())
    walk(318.25, 14)
    walk(318.25, 17.16)
    walk(324.75, 17.16)
    bay.look(324.75, 32)
    return info()
  }))
  await page.evaluate(() => { bay.expectRoute('Up the stairs to Grand') })
  await shot('change-trains')
  console.log('upstairs', await page.evaluate(() => {
    const { walk, lines, info, need, p, look } = bay
    walk(324.75, 30, 6)
    need(Math.abs(p.y - lines[1].floor - .88) < .05, 'bad stairs ' + info())
    const z = lines[1].stops[3].at
    walk(324.75, z)
    look(328, z)
    return info()
  }))
  await page.evaluate(() => { bay.expectRoute('Call the train to North Quay', 'Wait for North Quay', 'Board for North Quay') })
  await shot('grand-station')
  console.log('request', await page.evaluate(() => {
    const { grand, lines, info, board, walk, look, need, g, tap, wait } = bay
    const z = lines[1].stops[3].at
    walk(325.27, z - 1.97)
    look(328, z - 1.97)
    need(g.state.fling.foot.visit.focus?.machine?.tip === 'Train to North Quay', 'missing direction ' + info())
    tap()
    wait(1.43)
    bay.expectRoute('Wait for North Quay', 'Board for North Quay')
    walk(324.94, z)
    board(grand, 3)
    need(grand.run.direction === -1, 'wrong direction')
    bay.expectRoute('Board for North Quay')
    walk(328, z)
    return info()
  }))
  await shot('grand-northbound')
  console.log('north', await page.evaluate(() => {
    const { grand, p, w, until, need, board, info, lines, walk } = bay
    until(() => grand.run.speed < -10, 9, 'failed to start north')
    bay.expectRoute('Get off at Ankeny')
    board(grand, 2)
    bay.expectRoute('Get off here · Ankeny')
    need(w.grounded && grand.aboard(p), 'fell on Grand ' + info())
    const { x, z } = lines[1].stops[2].lift
    walk(x - 2.67, z)
    return info()
  }))
  await page.evaluate(() => bay.need(!bay.g.guide.target, 'still pinned after stepping off at Ankeny'))
  await shot('ankeny-platform')
  console.log('street', await page.evaluate(() => {
    const { w, p, until, walk, lines, info, need, grand } = bay
    const shaft = grand.platforms[2].lift
    const { x, z } = lines[1].stops[2].lift
    until(() => shaft.floor === 1 && shaft.door === 1, 7, 'no lift up ' + info())
    walk(x, z)
    until(() => shaft.floor === 0 && shaft.door === 1, 7, 'no lift down ' + info())
    walk(x - 2.47, z)
    need(w.on && p.y < .98 && w.grounded, 'failed to leave ' + info())
    return info()
  }))
  await shot('ankeny-arrival')
})
