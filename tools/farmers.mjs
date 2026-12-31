import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 993, height: 563 })
  console.log(await page.evaluate(() => {
    const { g, town, input, stand, wait, need, until, tap, T } = bay
    bot.clean()
    g.setting({ time: 'day', weather: 'clear' })
    input.use('keys')
    g.play('roam')
    wait(.31)
    bay.stalls = town.fixtures.all.filter(f => f.at.x > 239 && f.at.x < 257 && f.at.z > -41 && f.at.z < -23)
    bay.take = (f, distance = 1.02) => {
      const { at, yaw } = f
      const foot = stand(at.x + distance * Math.sin(yaw), at.z + distance * Math.cos(yaw), -yaw)
      need(f === foot.visit.focus, 'missed ' + JSON.stringify([at, g.walker.pos, g.moment, f.thing.name]))
      return foot.visit
    }
    bay.tryIt = (tip, verb, next, use = tap) => {
      const f = bay.stalls.find(f => f.machine?.tip === tip)
      need(f, 'missing ' + tip)
      const visit = bay.take(f)
      need(g.moment.operate === verb, 'missing prompt ' + tip)
      use()
      need(visit.operator, 'ignored at ' + tip)
      until(() => !visit.operator && f.machine.verb === next, 4.8, 'no result at ' + tip)
      need(town.sheltered(g.walker.pos), 'out in rain at ' + tip + ' ' + JSON.stringify(g.walker.pos))
      wait(.19)
    }
    const controls = bay.stalls.filter(f => f.machine)
    const books = bay.stalls.filter(f => f.book)
    need(controls.length === 5 && books.length === 2, 'market stock')
    need(!town.sheltered(new T.Vector3(248, .88, -32)), 'no daylight in the aisle')
    for (const z of [-35.25, -28.75]) {
      stand(235, z, Math.PI / 2)
      input.press('ShiftLeft')
      input.press('KeyW')
      until(() => {
        need(Math.abs(g.walker.pos.z - z) < .11, 'deflected in aisle ' + z + ' ' + JSON.stringify(g.walker.pos))
        return g.walker.pos.x >= 258
      }, 4.4, 'cross aisle blocked ' + z)
      input.release('KeyW')
      input.release('ShiftLeft')
    }
    stand(248, -19, 0)
    wait(.49)
    return [controls.map(f => f.machine.tip), books.map(f => f.book.title.title)]
  }))
  await shot('market')
  await page.evaluate(() => {
    const { g, input, wait, until } = bay
    input.press('KeyW')
    until(() => g.walker.pos.z < -21.9, 3, 'south entrance')
    input.release('KeyW')
    wait(.27)
  })
  await shot('aisle')
  await page.evaluate(() => { bay.stand(248.18, -35.65, -1.45); bay.wait(.5) })
  await shot('baskets')
  await page.evaluate(() => {
    const { tryIt, pressB, tap, until, g } = bay
    tryIt('Bread oven', 'Bake', 'Eat', pressB)
    tryIt('Espresso', 'Brew', 'Drink')
    tap()
    until(() => g.moment.operate === 'Brew', 3, 'no espresso served')
    tryIt('Listening station', 'Play', 'Stop')
    tap()
    until(() => g.moment.operate === 'Play', 2, 'turntable still running')
    tryIt('Produce scale', 'Weigh', 'Eat')
  })
  await shot('weigh-in')
  await page.evaluate(() => bay.tryIt('Potting bench', 'Water', 'Prune'))
  await shot('bloom')
  await page.evaluate(() => {
    const { take, stalls, need, tap, wait, until } = bay
    const book = stalls.find(f => f.book)
    const visit = take(book)
    tap()
    until(() => visit.reader?.ready, 2.6, 'book not ready')
    tap('KeyQ')
    wait(.37)
    need(book.book.location === 'held' && visit.reader?.page, 'page not open')
  })
  await shot('paperback')
  await page.evaluate(() => {
    const { tap, wait, need, g } = bay
    tap()
    wait(.48)
    need(g.moment.car === 'Return', 'missing return')
    tap()
    wait(.95)
    need(bay.stalls.every(f => !f.book || f.book.location === 'shelf'), 'missing book')
  })
  console.log('Market OK at', hz)
})
