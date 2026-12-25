import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Loading } from '../src/ui/loading.ts'

/** A pretend page, until the end of the test. Its frames and timers only come when they are called for. */
function page(t: TestContext, hidden: boolean) {
  const c = { timers: new Map<number, { ms: number; go: () => void }>(), frames: [] as (() => void)[], set: 0 }
  const put = (name: string, value: unknown): void => {
    const was = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value })
    t.after(() => { if (was) Object.defineProperty(globalThis, name, was); else Reflect.deleteProperty(globalThis, name) })
  }
  put('document', { hidden, getElementById: () => null })
  put('requestAnimationFrame', (f: () => void) => c.frames.push(f))
  put('setTimeout', (go: () => void, ms = 0) => { c.timers.set(++c.set, { ms, go }); return c.set })
  put('clearTimeout', (id: number) => c.timers.delete(id))
  put('matchMedia', undefined)
  return c
}
/** Report once, and tell whether that is over without giving the browser a turn. */
function report() {
  let done = false
  const wait = new Loading().report(0.1, 'x').then(() => { done = true })
  return { wait, over: async () => { for (let i = 0; i < 20; i++) await null; return done } }
}
const waits = (c: ReturnType<typeof page>): number[] => [...c.timers.values()].map((x) => x.ms)

test('a hidden page needs no timer and no frame, but gives the browser a turn', async (t) => {
  const c = page(t, true), { wait, over } = report()
  assert.equal(await over(), false)
  assert.deepEqual([c.set, c.frames.length], [0, 0])
  await wait
})

test('a page in front waits for the picture', async (t) => {
  const c = page(t, false), { wait, over } = report()
  for (const n of [1, 2]) {
    assert.equal(await over(), false, `before frame ${n}`)
    assert.equal(c.frames.length, 1)
    c.frames.pop()?.()
  }
  assert.equal(await over(), false)
  assert.deepEqual(waits(c), [120, 0])
  c.timers.get(2)?.go()
  await wait
  assert.deepEqual(waits(c), [0], 'the way out is shut')
})

test('a page in front that gets no frames goes on all the same', async (t) => {
  const c = page(t, false), { wait, over } = report()
  assert.equal(await over(), false)
  assert.deepEqual(waits(c), [120])
  c.timers.get(1)?.go()
  await wait
})

test('the joke on the way out is for whoever has not seen it', (t) => {
  page(t, false)
  for (const [seen, calm, way] of [[false, false, 'go'], [true, false, 'fade'], [false, true, 'fade']] as const) {
    const classes: string[] = []
    const box = { querySelector: () => null, setAttribute: () => {}, blur: () => {}, addEventListener: () => {}, classList: { add: (c: string) => classes.push(c) } }
    Object.assign(document, { getElementById: () => box })
    Object.assign(globalThis, { matchMedia: () => ({ matches: calm }) })
    new Loading().launch(seen)
    assert.deepEqual(classes, [way])
  }
})
