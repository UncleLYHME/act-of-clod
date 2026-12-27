/** Frames in one measurement. */
const WINDOW = 48
/** Try a reversible reduction sooner on a consistently slow first view. */
const PROBE = WINDOW / 2
/** Anything slower than this share of what the screen can do is late. */
const LATE = 0.9, CRAWL = 1 / 33
/** Three consecutive measurements below 48 fps, even with the cost of individual stalls capped. */
const STRAIN = 1 / 48, SUSTAINED = 3
/** Long enough that a wrong guess is not noticed twice. */
const SULK = 24
/** The same after a lower setting on a machine so slow that measuring takes ages. A 30 Hz screen is not that slow. */
const HASTE = 6, DIRE = 1 / 28

/**
 * Milliseconds to leave between one picture and the next. Menus and a stopped town look the same at 60 as at 120, and
 * nobody looks closely at a window they are not working in, or at what sticks out from behind a page that is nearly as
 * big as the screen (`covered`). A fling is never held back.
 */
export const breather = (playing: boolean, focused: boolean, covered = false): number => (playing ? 0 : !focused ? 45 : covered ? 29 : 12.5)

/** Time that went by without a picture. It is made up for before the next one, or clocks and cars would be slow behind a menu. */
export class Arrears {
  private owed = 0
  private longest = 0

  /** Playing starts or stops here, and has nothing to make up for. */
  forget(): void {
    this.owed = this.longest = 0
  }
  /** Another beat of the screen. */
  add(dt: number): void {
    this.owed += dt
    this.longest = Math.max(this.longest, dt)
  }
  /** In one go if that is a thirtieth or a single slow frame, otherwise in pieces: physics leaves out what does not fit in one. `live` says whether to go on: the rest is not for whoever starts to play in the middle of it. */
  settle(live: (dt: number) => boolean): void {
    const n = Math.max(1, Math.ceil(this.owed / Math.max(1 / 30, this.longest) - 0.05)), each = this.owed / n
    this.owed = this.longest = 0
    for (let i = 0; i < n && live(each); i++);
  }
}

const BEATS = [1 / 120, 1 / 60, 1 / 30] as const
/**
 * A frame a hair early or late still belongs on the beat. Counting the hairs would make everything judder, so they are
 * paid back a little at a time. On a screen with a beat of its own, 144 for one, that soon comes to the real thing.
 */
export class Beat {
  private owed = 0

  steady(dt: number): number {
    const b = BEATS.find((x) => Math.abs(dt - x) < x * 0.2)
    this.owed += dt - (b ?? dt)
    const back = b ? this.owed * 0.1 : Math.max(-dt, this.owed)
    this.owed -= back
    return (b ?? dt) + back
  }
}

type Trial = { kind: 'none' } | { kind: 'less'; was: number; taken: number } | { kind: 'more'; given: number }

/** Omit the slowest eighth on each side of a resolution trial. One or
 * two missed refreshes can otherwise look like a lasting improvement. */
function cost(times: Float64Array, frames: number): number {
  const sample = times.subarray(0, frames).sort()
  const count = Math.round(frames * .875)
  let sum = 0
  for (let i = 0; i < count; i++) sum += sample[i]!
  return sum / count
}

/**
 * Finds the sharpest picture a machine can draw at full speed. It takes pixels away while frames are late, and offers
 * some back once they have been on time for a while. A screen only changes on its own beat, so one step down often
 * looks like it did nothing: it goes all the way before deciding that pixels are not the trouble (an iPhone on Low
 * Power Mode never goes above 30), and then it puts them back.
 */
export class Pace {
  /** Frames a second over the last measurement. */
  rate = 0
  /** Seconds a frame may take: a sixtieth, unless the screen turns out to be faster. */
  private due = 1 / 60
  private quick = 0
  private frames = 0
  private spent = 0
  /** Frames in this measurement that crawled. A few very long ones are something falling down, not a slow machine. */
  private crawled = 0
  private struggling = 0
  private readonly times = new Float64Array(WINDOW)
  private capped = 0
  private slowWindows = 0
  private calm = 0
  /** Measurements to sit out before trying anything else. */
  private rest = 0
  private patience = 6
  /** Measurements left before asking again whether the screen is as fast as it once was, and how many next time. */
  private doubt = Infinity
  private again = 75
  private trial: Trial = { kind: 'none' }
  private readonly pixels: (k: number) => number
  private readonly simpler: (severe: boolean) => boolean

  /** `pixels` multiplies the resolution as far as it can, and says by how much it did. `simpler` is for when that is not enough, and says whether there was a lower setting. */
  constructor(pixels: (k: number) => number, simpler: (severe: boolean) => boolean) {
    this.pixels = pixels
    this.simpler = simpler
  }

  frame(dt: number): void {
    this.quick = dt < 1 / 95 ? this.quick + 1 : 0
    if (this.quick > 20) this.due = 1 / 120
    this.times[this.frames] = dt
    this.frames++
    this.spent += dt
    this.capped += Math.min(dt, 1 / 30)
    if (dt > CRAWL) this.crawled++
    if (dt > 1 / 39) this.struggling++
    // No change of preset on a partial sample. A machine with pixels to
    // spare can already be playing faster by the time the first car moves.
    if (!this.rate && this.frames === PROBE && this.struggling >= PROBE * 0.75) {
      const taken = this.pixels(0.76)
      if (taken < 1) {
        const was = cost(this.times, this.frames)
        this.rate = PROBE / this.spent
        this.trial = { kind: 'less', was, taken }
        this.clearSample()
        return
      }
    }
    // a guess that was wrong should be over quickly
    if (this.frames < (this.trial.kind === 'more' ? WINDOW / 3 : WINDOW)) return
    const each = this.spent / this.frames
    const crawls = each > CRAWL && this.crawled * 2 > this.frames
    // Allow a microsecond of rounding in the sum at exactly 48 Hz.
    const strained = this.frames === WINDOW && this.capped > WINDOW * STRAIN + 1e-6
    this.slowWindows = strained ? this.slowWindows + 1 : 0
    this.rate = 1 / each
    const typical = cost(this.times, this.frames)
    this.clearSample()
    this.judge(each, crawls, typical)
  }
  private clearSample(): void {
    this.frames = this.spent = this.crawled = this.struggling = this.capped = 0
  }
  /** Something else was going on: do not count it. */
  skip(): void {
    this.clearSample()
    this.slowWindows = 0
  }
  /** A graphics choice cancels the previous setting's trial and cooldown. */
  reset(): void {
    this.skip()
    this.trial = { kind: 'none' }
    this.patience = 6
    this.calm = this.rest = this.rate = 0
  }

  private judge(each: number, crawls: boolean, typical: number): void {
    const { trial } = this, late = each > this.due / LATE
    this.trial = { kind: 'none' }
    if (trial.kind === 'more' && late) {
      // that was too much to ask: ask less often
      this.pixels(1 / trial.given)
      this.patience = Math.min(240, this.patience * 2)
      this.calm = 0
      return
    }
    // a battery that is being saved is charged sooner or later
    if (--this.doubt < 0) [this.due, this.doubt] = [1 / 120, Infinity]
    if (this.rest > 0) {
      this.rest--
      return
    }
    if (late) {
      this.calm = 0
      const helped = trial.kind !== 'less' || typical < trial.was * 0.95, k = this.pixels(0.8)
      if (k < 1) {
        this.trial = trial.kind === 'less' && !helped ? { kind: 'less', was: trial.was, taken: trial.taken * k } : { kind: 'less', was: typical, taken: k }
        return
      }
      if (trial.kind === 'less' && !helped) {
        this.pixels(1 / trial.taken)
        // a steady sixtieth whatever it draws: that is the screen now, however fast it once was
        if (Math.abs(each * 60 - 1) < 0.05) {
          this.due = 1 / 60
          this.doubt = this.again
          this.again = Math.min(1200, this.again * 2)
        }
      }
      // With no resolution left to trade, a run of missed beats matters even if most frames hit 60.
      if (crawls || this.slowWindows >= SUSTAINED) {
        this.rest = this.simpler(crawls) && each > DIRE ? HASTE : SULK
      } else if (trial.kind === 'less' && !helped) this.rest = this.slowWindows ? HASTE : SULK
      return
    }
    if (++this.calm < this.patience) return
    this.calm = 0
    const given = this.pixels(1.12)
    if (given > 1) this.trial = { kind: 'more', given }
  }
}
