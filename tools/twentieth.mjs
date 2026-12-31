// Test the other interchange, both directions on the stairs, a jump in
// a moving train and the automatic change of direction at the terminus.
import { forecourt } from './forecourt.mjs'
import { pinStation, rider } from './rail-rider.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await rider(page)
  console.log('pine', await page.evaluate(() => {
    const { main, stand, walk, until, lines, p, info, need } = bay
    const lower = main.platforms[5].lift, { x, z } = lines[0].stops[5].lift
    stand(x, z + 3, 0)
    walk(x, z)
    until(() => lower.floor === 1 && lower.door === 1, 7, 'no upper landing')
    walk(x, 10.68)
    walk(804.75, 10.68)
    walk(804.75, -2, 6)
    need(Math.abs(p.y - lines[2].floor - .88) < .04, 'bad north stairs ' + info())
    walk(804.75, 10.68, 6)
    need(Math.abs(p.y - lines[0].floor - .88) < .04, 'bad south stairs ' + info())
    return info()
  }))
  await pinStation(page, 'Ladd’s Gardens')
  await page.evaluate(() => { bay.expectRoute('Up the stairs to Twentieth') })
  await shot('pine-transfer')
  console.log('south', await page.evaluate(() => {
    const { park, walk, look, board, lines, need, g, wait, tap, info, w } = bay
    const z = lines[2].stops[3].at
    walk(804.75, -2, 6)
    walk(805.24, z + 1.97)
    look(808, z + 1.97)
    need(g.state.fling.foot.visit.focus?.machine?.tip === 'Train to Grant Street', 'no south button ' + info())
    tap()
    wait(.49)
    walk(804.75, z)
    board(park, 3)
    need(park.run.direction === 1, 'wrong way')
    walk(808, z)
    need(w.underfoot === park.body, 'missed train ' + info())
    return info()
  }))
  console.log('jump', await page.evaluate(() => {
    const { park, until, p, w, hz, tap, need, input, wait, info, look } = bay
    until(() => park.run.speed > 11, 10, 'no service south')
    const floor = p.y, ahead = park.run.position + 26
    look(808, ahead)
    input.press('KeyW')
    tap('Space')
    let high = 0
    for (let i = 0; i < hz; i++) {
      wait()
      high = Math.max(high, p.y - floor)
      need(park.aboard(p) && p.y < floor + .72, 'lost rider ' + info())
    }
    input.release('KeyW')
    wait(.24)
    need(w.grounded && high > .19 && w.underfoot === park.body, 'missed landing ' + info())
    need(p.z > park.run.position + 1.35, 'unable to move in coach ' + info())
    look(808, park.run.position - 5)
    wait(.51)
    return [high, ...info()]
  }))
  await shot('twentieth-aisle')
  console.log('terminus', await page.evaluate(() => {
    const { park, lines, until, board, p, need, w, info, walk } = bay
    bay.expectRoute('Get off at Ladd’s Gardens')
    board(park, 4)
    bay.expectRoute('Get off here · Ladd’s Gardens')
    need(park.aboard(p) && w.grounded, 'lost rider at Ladd’s Gardens ' + info())
    until(() => park.run.speed > 10, 10, 'no departure')
    bay.expectRoute('Stay aboard · Return toward Flanders Heights')
    board(park, 5)
    bay.expectRoute('Ride to Ladd’s Gardens')
    need(park.run.direction === -1 && park.run.next.name === 'Ladd’s Gardens', 'no return service')
    const z = lines[2].stops[5].at
    walk(808, z)
    walk(804.74, z)
    need(!park.aboard(p) && w.grounded, 'missed platform ' + info())
    need(bay.g.guide.target?.name === 'Ladd’s Gardens', 'a missed stop cleared the pin')
    bay.expectRoute('Board for Flanders Heights')
    return info()
  }))
  await shot('grant-street')
})
