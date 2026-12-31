import { forecourt } from './forecourt.mjs'
import { lots, point } from '../src/world/city/blocks.ts'
import { library } from '../src/world/city/venues.ts'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 1000, height: 610 })
  await page.evaluate(() => {
    const { g, wait, input } = bay
    bot.clean()
    input.use('keys')
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.25)
  })
  for (const [key, x, z, heading] of [
    ['library', library.x, library.z + 14.9, 0],
    ['reading', library.x + .17, library.z + 6.53, .16],
    ['stacks', library.x + .01, library.z + 3.25, -.85],
    ['tables', library.x - .35, library.z + 3.21, .89],
  ]) {
    await page.evaluate(([x, z, heading]) => { bay.stand(x, z, heading); bay.wait(.85) }, [x, z, heading])
    await shot(key)
  }
  const shop = lots.filter(l => l.use === 'shop').sort((a, b) => a.x - b.x)
  for (const v of [2, 4]) {
    const l = shop.find(l => l.variant === v)
    const p = point(l, 0, v === 2 ? 4.65 : 12.25)
    await page.evaluate(([x, z, yaw]) => { bay.stand(x, z, yaw); bay.wait(.74) }, [p.x, p.z, -l.ry + (v === 2 ? -.11 : 0)])
    await shot(v === 2 ? 'bookseller' : 'coffee')
  }
  await page.evaluate(({ x, z }) => {
    const { g, wait, until, stand, need, input } = bay
    // Start on the road side of the kerb so a lamp in the approach
    // cannot hide between the street and our starting point.
    stand(x, z + 14.9)
    const door = g.town.doors.entranceAt(new bay.T.Vector3(x, 1, z + 7.78), .65)
    input.press('KeyW')
    let swung = false
    until(() => {
      if (g.walker.pos.z > z + 11) need(Math.abs(g.walker.pos.x - x) < .2, 'obstruction on the library approach')
      swung ||= !!g.town.doors.swing(door)
      return g.walker.pos.z < z + 4
    }, 4.45, 'library doorway')
    input.release('KeyW')
    wait(.31)
    need(swung && g.town.east.inside(g.walker.pos)?.use === 'library' && g.town.sheltered(g.walker.pos), 'library entry ' + JSON.stringify([swung, g.walker.pos, g.town.east.inside(g.walker.pos)?.use]))
  }, library)
  const count = await page.evaluate(() => {
    const { town, g, need, stand, wait, input, tap, until, T } = bay
    const all = town.fixtures.all.filter(o => o.book)
    const s = all.find(o => o.at.x > 625 && o.at.x < 631 && o.at.z > -32 && Math.cos(o.yaw) > .9)
    const sofa = town.fixtures.all.find(o => o.kind === 'seat' && Math.abs(o.at.x - 636.136) < .3 && o.at.z > -26 && o.at.z < -25)
    need(s && sofa, 'reading room fixtures')
    const book = s.book
    const foot = stand(s.at.x, s.at.z + 1.06)
    const { visit } = foot
    bay.reading = { visit, book, s, sofa }
    bay.face = ({ at, yaw }, d = 1.02) => {
      const point = new T.Vector3(at.x + Math.sin(yaw) * d, .09, at.z + Math.cos(yaw) * d)
      g.walker.start(point, yaw + Math.PI, false)
      g.rig.onFoot(g.walker.pos, -yaw)
      wait(.4)
    }
    bay.take = (use = tap) => {
      need(visit.focus?.book === book && g.moment.car === 'Take', 'no book ' + JSON.stringify([g.moment, g.walker.pos, s.at]))
      use()
      until(() => visit.reader?.ready, 2.6, 'could not take book')
      wait(.24)
      need(book.location === 'held' && !book.thing.body.isEnabled() && g.moment.book, 'copy not in hand')
    }
    bay.checkPage = (i = 0) => {
      const page = document.querySelector('.folio')
      need(visit.reader?.page?.number === i + 1 && page?.checkVisibility() &&
        page.textContent.includes(book.title.pages[i]) && page.textContent.includes(book.title.title), 'wrong page ' + page?.textContent)
    }
    need(book.location === 'shelf', 'not stocked')
    input.use('keys')
    return all.length
  })
  await shot('take-book')
  await page.evaluate(() => bay.take())
  await shot('in-hand')
  await page.evaluate(() => { bay.tap('KeyQ'); bay.wait(.35); bay.checkPage() })
  await shot('stand-read')
  await page.evaluate(() => {
    const { g, wait, need, tap, reading, until, face, take } = bay
    const { visit, book, s, sofa } = reading
    tap('KeyQ'); wait(.21); bay.checkPage(1)
    tap(); wait(.37)
    need(document.querySelector('.folio').hidden && g.moment.car === 'Return', 'no return option')
    tap(); wait(.92)
    need(!visit.reader && book.location === 'shelf' && !book.thing.body.isEnabled() && book.shelf === s, 'failed to return')
    take()
    const chair = bay.town.fixtures.all.find(o => o.thing.name === 'Reading chair' && Math.abs(o.at.x - 635.675) < .2 && o.at.z < -37)
    face(chair, .694)
    need(visit.focus === chair, 'missed table chair')
    tap()
    until(() => visit.seat?.settled, 2.4, 'sitting at the table')
    tap('KeyQ'); wait(.51); bay.checkPage()
  })
  await shot('desk-reading')
  await page.evaluate(() => {
    const { g, wait, need, tap, reading, until, face } = bay
    const { visit, sofa } = reading
    tap(); wait(.28); tap(); wait(.93)
    need(!visit.seat && visit.reader?.ready, 'could not stand up between the chairs')
    face(sofa)
    need(visit.focus === sofa && g.moment.car === 'Sit', 'missed sofa ' + JSON.stringify([g.moment, g.walker.pos, sofa.at, g.rig.heading]))
    tap()
    until(() => visit.seat?.settled, 2, 'missed seat')
    wait(.4)
    tap('KeyQ'); wait(.55); bay.checkPage()
  })
  await shot('sofa-reading')
  await page.evaluate(() => {
    const { g, T, wait, need, tap, reading, until, face, take, pressB, input } = bay
    const { visit, book, s } = reading
    tap()
    wait(.33)
    need(visit.seat.settled && g.moment.car === 'Stand', 'closed book stood up')
    tap(); wait(.75)
    need(!visit.seat && visit.reader.ready && g.walker.body.isEnabled(), 'lost book standing up')
    // Throw down the clear central aisle. Go to where this copy
    // actually stopped, turn towards it and pick it up with the pad.
    g.walker.start(new T.Vector3(632, .08, -26.7), Math.PI, false)
    g.rig.onFoot(g.walker.pos, 0)
    wait(.43)
    tap('KeyG'); wait(.32)
    need(book.location === 'loose' && book.thing.body.isEnabled() && book.thing.body.linvel().z < -5, 'throw')
    wait(2.34)
    const land = book.thing.body.translation()
    need(land.z < -29 && land.z > -39.8, 'crossed wall ' + JSON.stringify(land))
    face({ at: land, yaw: 0 }, .91)
    input.use('pad')
    take(pressB)
    input.use('keys')
    g.walker.start(new T.Vector3(632, .08, -27.4), 0, false)
    g.rig.onFoot(g.walker.pos, Math.PI)
    wait(.39)
    input.press('KeyW')
    until(() => g.walker.pos.z > -21, 4.4, 'take book through library door')
    input.release('KeyW')
    wait(1.6)
    need(visit.reader?.ready && book.location === 'held', 'lost the book on the way out')
    face(s)
    input.use('pad')
    pressB()
    until(() => book.location === 'shelf', 2.5, 'pad return')
    input.use('touch')
    wait(.37)
    need(visit.focus === s, 'no touch prompt')
  })
  await page.setViewportSize({ width: 390, height: 720 })
  await page.locator('.thumb.board').tap({ timeout: 2000 })
  await page.evaluate(() => {
    bay.wait(2.23)
    const b = bay.buttons()
    bay.need(b.includes('Read') && b.includes('Toss') && !b.includes('Smack'), b.join())
  })
  await page.locator('.thumb.smack').tap({ timeout: 2000 })
  const check = async () => page.evaluate(() => {
    bay.wait(.33); bay.checkPage()
    const b = bay.buttons()
    bay.need(b.includes('Close') && b.includes('Next') && !b.some(t => ['Toss', 'Jump', 'Hook', 'Steal', 'Dive'].includes(t)), b.join())
    const rect = document.querySelector('.folio').getBoundingClientRect()
    bay.need(rect.top >= 0 && rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight, 'text clipped')
  })
  await check()
  await shot('read-phone')
  await page.setViewportSize({ width: 640, height: 320 })
  await check()
  await shot('read-landscape')
  await page.locator('.thumb.smack').tap({ timeout: 2000 })
  await page.evaluate(() => { bay.wait(.24); bay.checkPage(1) })
  await page.locator('.thumb.board').tap({ timeout: 2000 })
  await page.evaluate(() => bay.wait(.32))
  await page.locator('.thumb.board').tap({ timeout: 2000 })
  await page.evaluate(() => {
    const { need, wait, town, reading } = bay
    const { s, book } = reading
    wait(.8)
    need(book.location === 'shelf', 'touch return')
    // A table stops the capsule well before it stops an outstretched arm.
    const { T, input, face, g, tap, until } = bay
    const p = new T.Vector3(636.57, .84, -29.86)
    book.drop(p, new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2), new T.Vector3())
    book.thing.body.setAngvel(new T.Vector3(), true)
    input.use('keys')
    face({ at: p, yaw: 0 }, 1.23)
    need(g.moment.car === 'Take', 'no table prompt ' + JSON.stringify([g.moment, book.thing.body.translation()]))
    tap()
    wait(2.45)
    need(reading.visit.reader?.ready && book.location === 'held', 'missed book at centre of table ' +
      JSON.stringify([g.walker.pos, book.thing.body.translation(), g.moment]))
    face(s)
    tap()
    until(() => book.location === 'shelf', 2.25, 'could not reshelve the table book')
    s.thing.loosen()
    wait(.62)
    need(book.location === 'loose' && town.fixtures.loose.has(book) && book.thing.body.isEnabled(), 'lost displaced copy')
    wait(.35)
    need(book.location === 'loose', 'copy regenerated')
    town.reset()
    wait(.23)
    need(book.location === 'shelf' && !town.fixtures.loose.has(book) && !book.thing.body.isEnabled(), 'reset')
  })
  console.log(count, 'copies. Library entrance, shelf, seat, pages, throw, retrieval, return, spill and reset at', hz, 'Hz')
})
