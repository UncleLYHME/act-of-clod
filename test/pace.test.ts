import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Arrears, breather, Beat, Pace } from '../src/core/pace.ts'

/** A pretend machine: some work that is always there, and some for every pixel. */
function machine(base: number, perPixel: number, cap = 60, floor = 0.5) {
  let sharp = 1, simpler = 0, changes = 0
  const pace = new Pace((k) => {
    const next = Math.min(1, Math.max(floor, sharp * k))
    const by = next / sharp
    if (by === 1) return 1
    sharp = next
    changes++
    return by
  }, () => { simpler++; return false })
  return {
    pace,
    /** Plugged in, or not. */
    screen(hz: number) { cap = hz },
    run(seconds: number) {
      for (let t = 0; t < seconds;) {
        // a screen only shows a picture on its own beat
        const dt = Math.max(1 / cap, Math.ceil((base + perPixel * sharp * sharp) * cap - 1e-6) / cap)
        pace.frame(dt)
        t += dt
      }
    },
    get now() { return { sharp, simpler, changes, rate: pace.rate } },
  }
}

test('a fast machine is left alone', () => {
  const m = machine(0.004, 0.006)
  m.run(120)
  assert.deepEqual({ ...m.now, rate: Math.round(m.now.rate) }, { sharp: 1, simpler: 0, changes: 0, rate: 60 })
})

test('the first heavy view can try a smaller picture before the first full sample', () => {
  const slow = machine(0.005, 0.021)
  for (let n = 0; n < 23; n++) slow.pace.frame(1 / 30)
  assert.equal(slow.now.changes, 0)
  slow.pace.frame(1 / 30)
  assert.ok(slow.now.sharp < 1)
  assert.equal(slow.now.simpler, 0)
  const stalled = machine(0.004, 0.006)
  for (let n = 0; n < 24; n++) stalled.pace.frame(n < 6 ? 0.14 : 1 / 60)
  assert.equal(stalled.now.changes, 0)
  const fixed = machine(0.004, 0.006, 30, 0.76)
  fixed.run(3)
  assert.ok(fixed.now.sharp > 0.99, 'return the pixels when lowering resolution does not help')
})

test('the first reduction can help even when the new frame is still slower than 30 Hz', () => {
  const slow = machine(.01, .05, 60, .76)
  for (let n = 0; n < 24; n++) slow.pace.frame(.06)
  assert.equal(slow.now.sharp, .76)
  for (let n = 0; n < 48; n++) slow.pace.frame(.04)
  assert.equal(slow.now.simpler, 1)
  assert.equal(slow.now.sharp, .76, 'keep the improvement from 60 ms to 40 ms')
})

test('isolated hitches during the first probe do not blur a 30 Hz screen', () => {
  for (const floor of [.5, .76]) for (const hitches of [[.1], [.3], [1 / 15, 1 / 15]]) {
    const fixed = machine(.004, .006, 30, floor)
    for (let n = 0; n < 24; n++) fixed.pace.frame(hitches[n - 9] ?? 1 / 30)
    assert.ok(fixed.now.sharp < 1)
    fixed.run(6)
    assert.ok(fixed.now.sharp > .99, `left at ${fixed.now.sharp} after ${hitches} s`)
  }
})

test('a mixture of slow and fast refreshes must actually improve to keep the reduction', () => {
  for (const floor of [.5, .76]) {
    const fixed = machine(.004, .006, 60, floor)
    for (let n = 0; n < 240; n++) fixed.pace.frame(n % 4 === 3 ? 1 / 60 : 1 / 30)
    assert.ok(fixed.now.sharp > .99, `unchanged cadence left at ${fixed.now.sharp}`)
  }
  const quicker = machine(.004, .006, 60, .76)
  for (let n = 0; n < 24; n++) quicker.pace.frame(n < 13 ? 1 / 30 : 1 / 20)
  for (let n = 0; n < 48; n++) quicker.pace.frame(1 / 30)
  assert.equal(quicker.now.sharp, .76)
})

test('a machine short of pixels gets to 60, and stays there without fidgeting', () => {
  const m = machine(0.005, 0.02)
  m.run(60)
  assert.ok(m.now.sharp < 0.8 && m.now.sharp > 0.55, `ended at ${m.now.sharp}`)
  assert.equal(Math.round(m.now.rate), 60)
  const { changes } = m.now
  m.run(300)
  assert.ok(m.now.changes - changes <= 10, `${m.now.changes - changes} changes in five minutes`)
  assert.equal(m.now.simpler, 0)
})

test('blurring the picture is not tried for long when it does not help', () => {
  const m = machine(0.004, 0.006, 30)
  m.run(120)
  assert.ok(m.now.sharp > 0.99, `left at ${m.now.sharp}`)
})

test('a machine that crawls whatever happens gets a simpler town', () => {
  const m = machine(0.045, 0.001)
  m.run(30)
  assert.ok(m.now.simpler >= 1)
  assert.ok(m.now.sharp > 0.99, `left at ${m.now.sharp}`)
})

/** Best, Medium and Fast, with a time for each and no pixels to spare. Says when each step down came. */
function steps(seconds: number, ms: (setting: number, t: number) => number): number[] {
  const at: number[] = []
  let t = 0
  const pace = new Pace(() => 1, () => at.length < 2 && at.push(t) > 0)
  while (t < seconds) {
    const dt = ms(at.length, t) / 1000
    t += dt
    pace.frame(dt)
  }
  return at
}

test('a very slow machine does not wait long for the lowest setting', () => {
  const at = steps(60, (setting) => [57, 40, 25][setting]!)
  assert.equal(at.length, 2)
  assert.ok(at[1]! < 20, `took ${at[1]!.toFixed(1)} s`)
})

test('sustained missed frames lower detail, even if most frames arrive on time', () => {
  // A 60 Hz screen presenting two frames on time and missing a beat on the third averages 45 fps.
  let i = 0
  const at = steps(60, setting => setting ? 16.7 : ++i % 3 ? 1000 / 60 : 1000 / 30)
  assert.equal(at.length, 1)
  assert.ok(at[0]! > 3 && at[0]! < 4)
  for (const rate of [48, 50]) assert.deepEqual(steps(60, () => 1000 / rate), [], `steady ${rate} fps keeps the detail`)
})

test('pauses, brief dips and isolated stalls do not add up to a sustained slowdown', () => {
  const changes: boolean[] = [], pace = new Pace(() => 1, severe => { changes.push(severe); return true })
  const feed = (n: number, dt: number) => { for (let i = 0; i < n; i++) pace.frame(dt) }
  for (let i = 0; i < 4; i++) {
    feed(96, 1 / 43)
    pace.skip()
  }
  for (let i = 0; i < 8; i++) {
    feed(46, 1 / 60)
    feed(2, 0.2)
  }
  feed(143, 1 / 43)
  assert.deepEqual(changes, [])
  feed(1, 1 / 43)
  assert.deepEqual(changes, [false], 'keep the post effects on the lowest setting')
})

test('fifteen slow seconds do not cost a fast machine two settings', () => {
  // from the start: a measurement that is only half slow would not be slow enough
  assert.equal(steps(120, (_, t) => (t < 15 ? 45 : 16.7)).length, 1)
})

test('a few very long frames do not cost a fast machine its setting', () => {
  for (const [n, long] of [[3, 300], [5, 200], [8, 120]] as const) for (const from of [0, 20]) {
    let left: number = n
    assert.deepEqual(steps(60, (_, t) => (t >= from && left-- > 0 ? long : 16.7)), [], `${n} of ${long} ms after ${from} s`)
  }
})

test('half of a measurement being slow is not enough, and one more frame is', () => {
  // either way the average is over the limit
  for (const [slow, want] of [[24, 0], [25, 1]] as const) {
    let i = 0
    assert.equal(steps(60, () => (i++ < slow ? 50 : 16.7)).length, want, `${slow} of 48`)
  }
})

test('with nothing left to lower, a very slow machine does not fidget', () => {
  const m = machine(0.05, 0)
  m.run(60)
  const { changes } = m.now
  m.run(300)
  assert.ok(m.now.changes - changes <= 25, `${m.now.changes - changes} changes in five minutes`)
})

test('a fast screen is used, once it has shown that it is one', () => {
  const m = machine(0.003, 0.0075, 120)
  m.run(5)
  assert.ok(m.now.sharp > 0.99, 'nobody knew yet')
  // looking at the sky for a moment
  for (let i = 0; i < 40; i++) m.pace.frame(1 / 120)
  m.run(60)
  assert.equal(Math.round(m.now.rate), 120)
  assert.ok(m.now.sharp > 0.7)
})

test('a fast screen that has gone back to 60 is hardly ever asked again', () => {
  const m = machine(0.004, 0.006)
  for (let i = 0; i < 40; i++) m.pace.frame(1 / 120)
  // long enough to find out
  m.run(15)
  const { changes } = m.now
  m.run(40)
  assert.equal(m.now.changes, changes)
  // an hour of it: a few seconds less sharp now and then, less and less often
  m.run(3600)
  assert.ok(m.now.changes - changes < 50, `${m.now.changes - changes} changes`)
  assert.ok(m.now.sharp > 0.99, `left at ${m.now.sharp}`)
  // and it may be fast again
  for (let i = 0; i < 40; i++) m.pace.frame(1 / 120)
  m.run(1)
  assert.equal(m.now.sharp < 1, true, 'took no notice')
})

test('a fast screen that was held back for a while gets its speed back', () => {
  // it has to draw a little less to be fast, so it cannot find out by itself
  const m = machine(0.002, 0.009, 120)
  for (let i = 0; i < 40; i++) m.pace.frame(1 / 120)
  m.run(60)
  assert.equal(Math.round(m.now.rate), 120)
  m.screen(60); m.run(60)
  assert.equal(Math.round(m.now.rate), 60)
  m.screen(120); m.run(300)
  assert.equal(Math.round(m.now.rate), 120)
})

test('frames that are nearly on the beat are on the beat', () => {
  for (const [dt, beat] of [[0.0081, 1 / 120], [0.0171, 1 / 60], [0.0325, 1 / 30]] as const) assert.ok(Math.abs(new Beat().steady(dt) - beat) < 0.0002, `${dt}`)
  for (const dt of [0.0125, 0.5]) assert.equal(new Beat().steady(dt), dt)
})

test('a second takes a second on every screen', () => {
  for (const rate of [30, 48, 50, 59.94, 60, 72, 75, 90, 100, 120, 144, 165, 240]) {
    const beat = new Beat()
    let game = 0, last = 0
    for (let i = 0; i < rate * 10; i++) game += last = beat.steady(1 / rate)
    assert.ok(Math.abs(game - Math.round(rate * 10) / rate) < 0.05, `${rate} Hz: ${game.toFixed(2)} s in ten`)
    assert.ok(Math.abs(last * rate - 1) < 0.01, `${rate} Hz settles`)
  }
})

test('menus rest between pictures, and a fling never does', () => {
  /** Pictures in one second on a screen with this many beats. */
  const drawn = (hz: number, playing: boolean, focused: boolean, covered = false): number => {
    let last = 0, n = 0
    for (let i = 1; i <= hz; i++) if ((i * 1000) / hz - last >= breather(playing, focused, covered)) { last = (i * 1000) / hz; n++ }
    return n
  }
  for (const hz of [30, 60, 75, 120, 144]) assert.equal(drawn(hz, true, false), hz)
  assert.equal(drawn(60, false, true), 60)
  assert.equal(drawn(75, false, true), 75)
  assert.equal(drawn(120, false, true), 60)
  assert.equal(drawn(144, false, true), 72)
  // behind a page as big as the screen
  assert.equal(drawn(60, false, true, true), 30)
  assert.equal(drawn(120, false, true, true), 30)
  assert.equal(drawn(120, true, true, true), 120)
  assert.equal(drawn(60, false, false), 20)
  assert.equal(drawn(120, false, false), 20)
})

test('a second behind a menu takes a second, in pieces that physics can manage', () => {
  /** How long everything thinks a second was, on a screen with this many beats and a picture every `rest` ms. */
  const second = (hz: number, rest: number): { all: number; longest: number; times: number } => {
    const arrears = new Arrears(), pieces: number[] = []
    let last = 0
    for (let i = 1; i <= hz; i++) {
      arrears.add(1 / hz)
      if (i < hz && (i * 1000) / hz - last < rest) continue
      last = (i * 1000) / hz
      arrears.settle((dt) => pieces.push(dt) > 0)
    }
    return { all: pieces.reduce((a, b) => a + b, 0), longest: Math.max(...pieces), times: pieces.length }
  }
  for (const hz of [30, 50, 60, 75, 120, 144]) for (const rest of [0, 12.5, 29, 45]) {
    const { all, longest, times } = second(hz, rest)
    assert.ok(Math.abs(all - 1) < 1e-9, `${hz} Hz, ${rest} ms: ${all} s`)
    assert.ok(longest < 1 / 28, `${hz} Hz, ${rest} ms: a piece of ${longest} s`)
    assert.ok(times <= hz, `${hz} Hz, ${rest} ms: ${times} pieces`)
  }
  // a slow machine is not given more to do for being slow
  const arrears = new Arrears(), pieces: number[] = []
  arrears.add(0.05)
  arrears.settle((dt) => pieces.push(dt) > 0)
  assert.deepEqual(pieces, [0.05])
  // what was owed behind a menu is not taken out of the fling
  for (let i = 0; i < 5; i++) arrears.add(1 / 120)
  arrears.forget()
  arrears.add(1 / 120)
  arrears.settle((dt) => pieces.push(dt) > 0)
  assert.deepEqual(pieces.slice(1), [1 / 120])
  // nor is the rest of it, if they come back in the middle
  let times = 0
  for (let i = 0; i < 12; i++) arrears.add(1 / 120)
  arrears.settle(() => ++times < 2)
  assert.equal(times, 2)
  arrears.settle((dt) => pieces.push(dt) > 0)
  assert.equal(pieces.at(-1), 0)
})
