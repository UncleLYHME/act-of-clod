import type { Outfit } from '../actor/outfits.ts'
import type { Report } from '../core/report.ts'

/** Milliseconds of work between redraws. Nothing glides from one to the next: while a phone is working it does not move anything. */
const REDRAW = 80
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`

/** The sling on the loading screen. Its markup and styles are in index.html, so that it is up before any of this arrives. */
export class Loading {
  private readonly box: HTMLElement | null
  private readonly text: HTMLElement | null
  private readonly meter: HTMLElement | null
  private readonly share: HTMLElement | null
  private shown = 0
  private drawn = -REDRAW

  constructor(id = 'loading') {
    this.box = document.getElementById(id)
    this.text = this.box?.querySelector('[data-doing]') ?? null
    this.share = this.box?.querySelector('[data-share]') ?? null
    this.meter = this.box?.querySelector('[role="progressbar"]') ?? null
  }

  /** A share of the whole, for a job that counts from 0 to 1 by itself. */
  part(from: number, to: number): Report {
    return (done, doing) => this.report(from + (to - from) * done, doing)
  }

  async report(done: number, doing: string): Promise<void> {
    this.shown = Math.max(this.shown, Math.min(1, done))
    if (this.text) this.text.textContent = doing
    this.box?.style.setProperty('--pull', this.shown.toFixed(3))
    if (this.share) this.share.textContent = `${Math.round(this.shown * 100)}%`
    this.meter?.setAttribute('aria-valuenow', String(Math.round(this.shown * 100)))
    this.meter?.setAttribute('aria-valuetext', doing)
    // small jobs share a frame: the point is to show the work, not to hold it up
    if (performance.now() - this.drawn < REDRAW) return
    await new Promise<void>((next) => {
      // a tab in the background gets no frames, and its timers are held back. A message is not, and still gives the browser a turn
      if (document.hidden) {
        const { port1, port2 } = new MessageChannel()
        port1.onmessage = () => { port1.close(); next() }
        port2.postMessage(0)
        return
      }
      // a page in front that gets no frames still has to load
      const late = setTimeout(next, 120)
      // the second frame only starts once the first is on the screen
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); next() })))
    })
    this.drawn = performance.now()
  }

  /** Whoever is in the chair in the game is in this one too. */
  dress(o: Outfit): void {
    for (const part of ['skin', 'shirt', 'trousers', 'shoes', 'hair', 'accent'] as const) this.box?.style.setProperty(`--${part}`, hex(o[part]))
    if (this.box) this.box.dataset.who = o.id
  }

  /** Let go. The game is already running underneath, but hidden: whoever has `seen` the joke gets there without it. */
  launch(seen: boolean): void {
    const { box } = this
    if (!box) return
    this.meter?.removeAttribute('role')
    box.setAttribute('aria-hidden', 'true')
    if (seen || matchMedia('(prefers-reduced-motion: reduce)').matches) box.classList.add('fade')
    else box.classList.add('go')
    box.addEventListener('animationend', (e) => { if (e.target === box) box.remove() })
    // in case the animation never gets to run
    setTimeout(() => box.remove(), 4000)
  }
  remove(): void {
    this.box?.remove()
  }

  /** Without a reason, the download broke off: index.html has the words, because it may have to say so by itself. The first reason stays. */
  fail(why = this.text?.dataset.broke ?? ''): void {
    if (!this.box || this.box.classList.contains('failed')) return
    this.box.classList.add('failed')
    this.box.setAttribute('role', 'alert')
    if (this.text) this.text.textContent = why
  }
}
