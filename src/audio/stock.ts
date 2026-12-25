/** The sounds that are worked out number by number. */
export interface Stock {
  /** The echo of the street. */
  readonly street: AudioBuffer
  /** One second of white noise. */
  readonly hiss: AudioBuffer
  /** One plucked string at 110 Hz. Higher notes play it faster, so it lasts for the longest note at the highest key of a falling piano: 830 Hz for a second and a half. */
  readonly string: AudioBuffer
}

/** Samples between two looks at the clock. */
const PIECE = 4096
/** Milliseconds of work at a time, and of rest in between: the menu is moving meanwhile. */
const WORK = 2, REST = 20
/** What nearly every phone and computer runs at. Nobody can ask before there is an audio context. */
const USUAL = 48000

const blank = (channels: number, seconds: number, rate: number): AudioBuffer => new AudioBuffer({ numberOfChannels: channels, length: Math.floor(rate * seconds), sampleRate: rate })

/** The echo of a narrow street: a few slaps off the fronts, then a short tail. */
function* street(rate: number): Generator<void, AudioBuffer> {
  const b = blank(2, 1.3, rate), n = b.length
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    let low = 0
    for (let from = 0; from < n; from += PIECE) {
      for (let i = from, to = Math.min(n, from + PIECE); i < to; i++) {
        const t = i / rate, dull = 0.55 * Math.exp(-t * 3) + 0.06
        low += (Math.random() * 2 - 1 - low) * dull
        d[i] = low * Math.exp(-t * 5.2) * Math.min(1, t * 60)
      }
      yield
    }
    for (const [t, v] of [[0.031, 0.9], [0.057, 0.6], [0.096, 0.45], [0.149, 0.3]] as const) {
      const i = Math.floor((t + c * 0.006) * rate)
      d[i] = (d[i] ?? 0) + v
    }
  }
  return b
}

function* noise(rate: number): Generator<void, AudioBuffer> {
  const b = blank(1, 1, rate), d = b.getChannelData(0), n = d.length
  for (let from = 0; from < n; from += PIECE) {
    for (let i = from, to = Math.min(n, from + PIECE); i < to; i++) d[i] = Math.random() * 2 - 1
    yield
  }
  return b
}

/** A burst of noise going round and round a short loop, losing its edge: that is all a string is. */
function* string(rate: number, hz: number, seconds: number): Generator<void, AudioBuffer> {
  const b = blank(1, seconds, rate), d = b.getChannelData(0), n = d.length, loop = Math.round(rate / hz)
  for (let i = 0; i < loop; i++) d[i] = Math.random() * 2 - 1
  for (let from = loop; from < n; from += PIECE) {
    for (let i = from, to = Math.min(n, from + PIECE); i < to; i++) d[i] = ((d[i - loop] ?? 0) + (d[i - loop + 1] ?? 0)) * 0.4985
    yield
  }
  return b
}

function* fill(rate: number): Generator<void, Stock> {
  return { street: yield* street(rate), hiss: yield* noise(rate), string: yield* string(rate, 110, 11.5) }
}
const finish = (job: Generator<void, Stock>): Stock => {
  for (;;) {
    const { done, value } = job.next()
    if (done) return value
  }
}

/** Fills the shelves before anybody asks, so that the first click does not have to. */
export class Pantry {
  private job: Generator<void, Stock> | null = null
  private ready: Stock | null = null

  /** Bit by bit, until it is done or somebody takes it. */
  async prepare(): Promise<void> {
    const job = this.job = fill(USUAL)
    while (!this.ready) {
      await new Promise((done) => { setTimeout(done, REST) })
      if (this.job !== job) return
      try {
        const from = performance.now()
        while (!this.ready && performance.now() - from < WORK) {
          const { done, value } = job.next()
          if (done) this.ready = value
        }
      } catch {
        // no room, for one. The click starts again from nothing
        this.job = null
        return
      }
    }
  }

  /** Everything, now: what is not done yet is done on the spot, and so is all of it if this is not the usual rate. */
  take(rate: number): Stock {
    const { job, ready } = this
    this.job = this.ready = null
    return rate !== USUAL || !job ? finish(fill(rate)) : ready ?? finish(job)
  }
}
