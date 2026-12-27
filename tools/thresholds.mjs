// Try both sides of every furnished doorway. Give building indices to run
// a street at a time. --walk pushes on approach, --stay shuts without entry.
// --street limits the run to exterior doors. HZ sets the display rate.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const args = process.argv.slice(2)
const walk = args.includes('--walk'), stay = args.includes('--stay')
assert.ok(!(walk && stay), 'Choose one approach')
const street = args.includes('--street'), hz = Number(process.env.HZ || 60)
assert.ok([30, 60, 120].includes(hz))
const selected = args.filter(a => !['--walk', '--stay', '--street'].includes(a)).map(Number)
const { browser, page, errors } = await open('?manual&blank&q=low', { width: 660, height: 371 })
try {
  const counts = await page.evaluate(street => clod.game.town.buildings.map(b =>
    b.shell.doors.filter(leaf => !street || leaf.outside).length), street)
  let attempts = 0, failures = 0, worst = 0, motion = 0, turn = 0
  for (const i of selected.length ? selected : counts.keys()) {
    if (street && !counts[i] && !selected.length) continue
    assert.ok(counts[i] > 0, 'No doors for building ' + i)
    const result = await page.evaluate(({ i, walk, stay, street, hz }) => {
      const { game: g, THREE: T, camera, input, step } = clod
      const town = g.town, w = g.walker, b = town.buildings[i]
      const next = (n = 1) => step(n, 1 / hz, false)
      const tap = () => { input.press('KeyC'); input.release('KeyC') }
      const missed = [], point = new T.Vector3()
      const inverse = new T.Quaternion(), eye = new T.Vector3(), aim = new T.Quaternion()
      let worst = 0, motion = 0, turn = 0
      // Test access separately from surprises that throw the visitor out.
      const secret = town.site.events.secret
      town.site.events.secret = () => {}
      try {
        for (const [index, leaf] of b.shell.doors.entries()) for (const side of [1, -1]) {
          if (street && !leaf.outside) continue
          bot.clean()
          g.play('single')
          step(4, 1 / 60, false)
          const door = leaf.thing, { p, q } = door.home
          const dir = new T.Vector3(0, 0, -side).applyQuaternion(q)
          const start = p.clone().addScaledVector(dir, -1.03).setY(p.y - .5)
          const depth = () => point.copy(w.pos).sub(p).dot(dir)
          g.stroll(start, Math.atan2(dir.x, -dir.z), false, () => {})
          next(hz / 5)
          const f = g.state.fling, d = f.foot?.doorway
          const offered = action => d?.nearby === door && g.moment.car === action
          // If somebody stood on our starting mark, the character
          // controller placed us further down the pavement. Walk from
          // there until in reach, then let the pedestrian pass.
          if (leaf.outside) for (let n = 0; n < 3 * hz && !offered('Open'); n++) {
            if (depth() < -1.32) input.press('KeyW')
            else input.release('KeyW')
            next()
          }
          input.release('KeyW')
          if (!offered('Open')) { missed.push({ index, side, why: 'No Open prompt' }); continue }
          if (!walk) tap()
          let opened = false, stop = 0, asked = false, press = false, held = false, error = 0
          let clip, jump
          const width = door.spec.shapes[0].half[0]
          for (let n = 1; n <= 6 * hz && f.foot; n++) {
            if (!stay && n === (walk ? 1 : hz / 3)) input.press('KeyW')
            eye.copy(camera.position)
            aim.copy(camera.quaternion)
            next()
            const travel = eye.distanceTo(camera.position) * hz, orbit = aim.angleTo(camera.quaternion) * hz
            motion = Math.max(motion, travel)
            turn = Math.max(turn, orbit)
            if (travel > 16.8 || orbit > 8.4) jump ??= { n, travel, orbit }
            const here = door.body.translation()
            inverse.copy(door.body.rotation()).invert()
            g.doll.root.updateMatrixWorld(true)
            const head = g.doll.head.shape.getWorldPosition(point).sub(here).applyQuaternion(inverse)
            if (Math.hypot(Math.max(0, Math.abs(head.x) - width), Math.max(0, Math.abs(head.z) - .05)) < .256) {
              clip ??= { n, part: 'head' }
            }
            for (const x of [-.066, .066]) for (const y of [-.435, -.116]) for (const z of [.226, -.226]) {
              point.set(x, y, z).applyMatrix4(g.doll.bag.matrixWorld).sub(here).applyQuaternion(inverse)
              if (Math.abs(point.x) < width && Math.abs(point.z) < .05) clip ??= { n, part: 'case' }
            }
            const swing = town.doors.swing(door), hand = g.ragdoll.reach
            if (hand?.weight === 1 && hand.curl === 1 && d.touch?.door === door) {
              error = Math.max(error, g.ragdoll.hand(hand.side, point).distanceTo(hand.at))
              if (d.touch.phase === 'press') press = true
              if (asked && d.touch.manual && swing?.closing) held = true
            }
            if (swing?.progress === 1) opened = true
            if (opened && !swing) break
            if (!stop && (stay ? opened : depth() > .51)) {
              stop = n
              input.release('KeyW')
            }
            if (stop && n - stop >= hz / 10 && !asked && offered('Close')) { asked = true; tap() }
          }
          input.release('KeyW')
          worst = Math.max(worst, error)
          const damaged = f.claim.touched.has(door.id) || door.state !== 'home'
          if (jump || clip || !f.foot || !press || !opened || !stop || !held || error > .015 || damaged || door.stirred ||
              (stay ? depth() > -.35 : depth() < .46)) {
            missed.push({ index, side, name: b.shell.rooms.get(leaf.cell)?.name, press, opened, stop, asked, held,
              jump, clip, error, damaged, standing: !!f.foot, open: door.stirred, depth: depth() })
          }
        }
      } finally {
        input.release('KeyW')
        town.site.events.secret = secret
      }
      return { missed, worst, motion, turn }
    }, { i, walk, stay, street, hz })
    const total = 2 * counts[i]
    console.log('Building', i, total - result.missed.length, 'of', total, 'passed')
    for (const miss of result.missed) console.error('FAIL', i, JSON.stringify(miss))
    attempts += total
    failures += result.missed.length
    worst = Math.max(worst, result.worst)
    motion = Math.max(motion, result.motion)
    turn = Math.max(turn, result.turn)
  }
  console.log(stay ? 'Open and shut' : walk ? 'Walk and shut' : 'Open, enter and shut', { hz, attempts, failures, worst, motion, turn })
  assert.ok(attempts > 0)
  assert.deepEqual(errors, [])
  assert.equal(failures, 0)
} finally { await browser.close() }
