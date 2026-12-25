import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Pantry, type Stock } from '../src/audio/stock.ts'

/** Pretend buffers, dice that always fall the same way, and a clock on which every look costs a millisecond. */
function bench(t: TestContext) {
  const c = { made: 0, room: Infinity, roll: (): void => { seed = 1 } }
  let seed = 1, now = 0
  class Buffer {
    readonly sampleRate: number
    readonly length: number
    private readonly channels: Float32Array[]
    constructor(o: { numberOfChannels: number; length: number; sampleRate: number }) {
      if (++c.made > c.room) throw new RangeError('no room')
      this.sampleRate = o.sampleRate
      this.length = o.length
      this.channels = Array.from({ length: o.numberOfChannels }, () => new Float32Array(o.length))
    }
    getChannelData(i: number): Float32Array | undefined { return this.channels[i] }
  }
  Object.assign(globalThis, { AudioBuffer: Buffer })
  t.after(() => { Reflect.deleteProperty(globalThis, 'AudioBuffer') })
  t.mock.method(Math, 'random', () => (seed = (seed * 48271) % 2147483647) / 2147483647)
  t.mock.method(performance, 'now', () => now++)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  return c
}
/** Let the timers run out `n` times. */
const turns = async (t: TestContext, n: number): Promise<void> => {
  for (let i = 0; i < n; i++) {
    t.mock.timers.tick(20)
    await null
    await null
  }
}
const same = (a: Stock, b: Stock): void => {
  for (const k of ['street', 'hiss', 'string'] as const) for (let c = 0; c < (k === 'street' ? 2 : 1); c++) assert.ok(Buffer.from(a[k].getChannelData(c).buffer).equals(Buffer.from(b[k].getChannelData(c).buffer)), `${k} ${c}`)
}

for (const [when, n, made] of [['at once', 0, 0], ['half way', 40, 2], ['when it is all there', 1000, 3]] as const) test(`taken ${when}, it is what the click would have made`, async (t) => {
  const c = bench(t), plain = new Pantry().take(48000), pantry = new Pantry()
  c.roll()
  c.made = 0
  const work = pantry.prepare()
  await turns(t, n)
  assert.equal(c.made, made, 'one after the other')
  same(pantry.take(48000), plain)
  assert.equal(c.made, 3, 'nothing is made twice')
  await turns(t, 2)
  await work
})

test('a phone that runs at another rate gets its own', async (t) => {
  bench(t)
  const pantry = new Pantry()
  void pantry.prepare()
  await turns(t, 1000)
  const { street, hiss, string } = pantry.take(44100)
  assert.deepEqual([street, hiss, string].map((b) => [b.sampleRate, b.length]), [[44100, 57330], [44100, 44100], [44100, 507150]])
})

test('no room beforehand is no reason for silence', async (t) => {
  const c = bench(t), pantry = new Pantry()
  c.room = 2
  const work = pantry.prepare()
  await turns(t, 1000)
  await work
  c.room = Infinity
  const { string } = pantry.take(48000)
  assert.ok(string.getChannelData(0).some((v) => v !== 0))
})
