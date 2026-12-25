/** Frames in one measurement. */
const WINDOW = 48
/** Anything slower than this share of what the screen can do is late. */
const LATE = 0.9, CRAWL = 1 / 33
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
  private calm = 0
  /** Measurements to sit out before trying anything else. */
  private rest = 0
  private patience = 6
  /** Measurements left before asking again whether the screen is as fast as it once was, and how many next time. */
  private doubt = Infinity
  private again = 75
  private trial: Trial = { kind: 'none' }
  private readonly pixels: (k: number) => number
  private readonly simpler: () => boolean

  /** `pixels` multiplies the resolution as far as it can, and says by how much it did. `simpler` is for when that is not enough, and says whether there was a lower setting. */
  constructor(pixels: (k: number) => number, simpler: () => boolean) {
    this.pixels = pixels
    this.simpler = simpler
  }

  frame(dt: number): void {
    this.quick = dt < 1 / 95 ? this.quick + 1 : 0
    if (this.quick > 20) this.due = 1 / 120
    this.frames++
    this.spent += dt
    if (dt > CRAWL) this.crawled++
    // a guess that was wrong should be over quickly
    if (this.frames < (this.trial.kind === 'more' ? WINDOW / 3 : WINDOW)) return
    const each = this.spent / this.frames
    const crawls = each > CRAWL && this.crawled * 2 > this.frames
    this.rate = 1 / each
    this.skip()
    this.judge(each, crawls)
  }
  /** Something else was going on: do not count it. */
  skip(): void {
    this.frames = this.spent = this.crawled = 0
  }

  private judge(each: number, crawls: boolean): void {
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
      const helped = trial.kind !== 'less' || each < trial.was * 0.95, k = this.pixels(0.8)
      if (k < 1) {
        this.trial = trial.kind === 'less' && !helped ? { kind: 'less', was: trial.was, taken: trial.taken * k } : { kind: 'less', was: each, taken: k }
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
      this.rest = SULK
      if (crawls && this.simpler() && each > DIRE) this.rest = HASTE
      return
    }
    if (++this.calm < this.patience) return
    this.calm = 0
    const given = this.pixels(1.12)
    if (given > 1) this.trial = { kind: 'more', given }
  }
}
