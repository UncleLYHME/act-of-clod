import type { Vector3 } from 'three'
import { clamp, money } from '../core/math.ts'
import { CHAIN_WINDOW, chainMultiplier, type Claim, type Line } from '../rules/claim.ts'
import { h, within } from './dom.ts'
import type { Hint } from './hints.ts'
import { icon } from './icons.ts'

/** Lines on the slip and pictures under the chain, at most. */
const ROWS = 6, LINKS = 18

interface Pop {
  el: HTMLElement
  life: number
  x: number
  y: number
}

/** What is on screen while somebody is in the air. */
export class Hud {
  readonly root = h('div', { class: 'hud', hidden: true })
  private readonly total = h('div', { class: 'total' }, '$0')
  private readonly slip = h('ol', { class: 'slip' })
  private readonly chain = h('div', { class: 'chain' })
  private readonly chainCount = h('b')
  private readonly chainName = h('span')
  private readonly chainBar = h('i')
  /** One picture per link, the way a good accident should be remembered. */
  private readonly strip = h('div', { class: 'strip' })
  /** Lines since the last frame. */
  private readonly fresh: Line[] = []
  private readonly nerve = h('i')
  private readonly nerveBox = h('div', { class: 'meter nerve' }, h('span', {}, 'Nerve'), h('div', {}, this.nerve))
  private readonly pull = h('i')
  private readonly pullBox = h('div', { class: 'meter pull' }, h('span', {}, 'Red tape'), h('div', {}, this.pull))
  private readonly keys = h('div', { class: 'keys' })
  private readonly note = h('div', { class: 'note' })
  private readonly grab = h('div', { class: 'grab', hidden: true }, 'Click to take hold of the mouse')
  private readonly tally = h('div', { class: 'tally' })
  private readonly pops: Pop[] = []
  private readonly list = h('ul', { class: 'dares' })
  private readonly told = new Set<string>()
  private dareText = ''
  private readonly toastBox = h('div', { class: 'toast', role: 'status' })
  private readonly live = h('div', { class: 'live', role: 'status' }, h('b', {}, 'Live'), h('span'))
  private liveLeft = 0
  private readonly bubbles: { el: HTMLElement; at: Vector3; life: number }[] = []
  private shown = 0
  private keyText = ''

  constructor(parent: HTMLElement) {
    this.chain.append(this.chainCount, this.chainName, h('div', {}, this.chainBar))
    const jobs = h('div', { class: 'right' }, this.tally, this.list)
    // on an upright screen the news goes under the dares, however many lines they take
    new ResizeObserver(() => this.live.style.setProperty('--under', `${jobs.offsetTop + jobs.offsetHeight + 8}px`)).observe(jobs)
    // or it plays again whenever the rest of this comes back
    for (const e of [this.toastBox, this.note]) e.addEventListener('animationend', () => e.classList.remove('on'))
    this.root.append(h('div', { class: 'corner' }, h('div', { class: 'claim-slip' }, this.total, this.slip), h('div', { class: 'meters' }, this.nerveBox, this.pullBox)), jobs, this.chain, this.strip, this.keys, this.note, this.live, this.toastBox, this.grab)
    parent.append(this.root)
  }

  show(on: boolean): void {
    this.root.hidden = !on
  }
  begin(tally: string): void {
    this.slip.replaceChildren()
    this.fresh.length = 0
    this.shown = 0
    this.total.textContent = '$0'
    this.chain.classList.remove('on')
    this.strip.replaceChildren()
    this.told.clear()
    this.toastBox.classList.remove('on')
    this.note.classList.remove('on')
    for (const b of this.bubbles.splice(0)) b.el.remove()
    this.live.classList.remove('on')
    this.liveLeft = 0
    this.tally.textContent = tally
    this.tally.hidden = !tally
  }
  setTally(text: string): void {
    if (this.tally.textContent !== text) this.tally.textContent = text
  }

  line(l: Line): void {
    this.fresh.push(l)
  }
  /** Only what there is room for. A hundred things can break in one frame. */
  private write(): void {
    const { fresh, slip, strip } = this
    if (!fresh.length) return
    for (const l of fresh.slice(-ROWS)) slip.prepend(h('li', { class: l.kind }, h('span', {}, l.text), h('b', {}, money(l.amount))))
    while (slip.children.length > ROWS) slip.lastElementChild?.remove()
    let links = fresh.filter((l) => l.linked && l.cover)
    const first = links.findLastIndex((l) => l.chain <= 1)
    if (first >= 0) {
      strip.replaceChildren()
      links = links.slice(first)
    }
    for (const l of links.slice(-LINKS)) if (l.cover) strip.append(icon(l.cover))
    while (strip.children.length > LINKS) strip.firstElementChild?.remove()
    fresh.length = 0
  }

  /** Amount floating up from where it was earned. */
  pop(l: Line, x: number, y: number): void {
    // in a landslide only the boulders get a caption
    if (this.pops.length > 5 && l.amount < 400) return
    if (this.pops.length > 9) this.pops.shift()?.el.remove()
    const size = clamp(l.amount / 4000)
    const el = h('div', { class: `pop${l.kind === 'feat' ? ' feat' : ''}` }, `+${money(l.amount)}`)
    el.style.fontSize = `${20 + size * 34}px`
    this.root.append(el)
    const at = within(this.root, x, y)
    x = at.x
    y = at.y
    this.pops.push({ el, life: 1.1 + size * 0.5, x: x + (Math.random() - 0.5) * 60, y: y - 30 - this.pops.filter((p) => p.life > 0.75).length * 34 })
  }

  say(text: string): void {
    this.note.textContent = text
    this.note.classList.remove('on')
    void this.note.offsetWidth
    this.note.classList.add('on')
  }

  /** Local news. It is mostly local. Waits its turn if something was just found: `follow` puts it up. */
  news(text: string): void {
    const line = this.live.lastElementChild
    if (line) line.textContent = text
    this.liveLeft = 4.5
  }

  /** Something hidden turned up. */
  toast(title: string, note: string): void {
    this.toastBox.replaceChildren(h('small', {}, 'Found'), h('strong', {}, title), h('span', {}, note))
    this.toastBox.classList.remove('on')
    void this.toastBox.offsetWidth
    this.toastBox.classList.add('on')
    // news that has been up for long enough to read does not come back afterwards
    if (this.liveLeft < 2) this.liveLeft = 0
  }

  /** The three open dares, ticked off as they happen. */
  dares(list: readonly { text: string; have: number; need: number }[], done?: () => void): void {
    const text = list.map((d) => `${d.text}|${Math.min(d.have, d.need)}`).join()
    if (text === this.dareText) return
    this.dareText = text
    this.list.replaceChildren(...list.map((d) => {
      const met = d.have >= d.need
      if (met && done && !this.told.has(d.text)) {
        this.told.add(d.text)
        done()
      }
      return h('li', { class: met ? 'met' : '' }, h('span', {}, d.text), d.need > 1 ? h('b', {}, `${Math.min(d.have, d.need)}/${d.need}`) : null)
    }))
  }

  /** Speech bubble that stays with whoever said it. */
  shout(text: string, at: Vector3): void {
    if (this.bubbles.length > 3) this.bubbles.shift()?.el.remove()
    const el = h('div', { class: 'bubble' }, text)
    this.root.append(el)
    this.bubbles.push({ el, at, life: Math.max(1.7, 1 + text.length * 0.055) })
  }
  follow(dt: number, screen: (p: Vector3) => { x: number; y: number } | null): void {
    this.write()
    // one at a time: they share the top of the screen, and small ones have no room for both
    const found = this.toastBox.classList.contains('on')
    if (!found) this.liveLeft = Math.max(0, this.liveLeft - dt)
    this.live.classList.toggle('on', !found && this.liveLeft > 0)
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i]
      if (!b) continue
      b.life -= dt
      const p = screen(b.at)
      if (b.life <= 0) {
        b.el.remove()
        this.bubbles.splice(i, 1)
      } else if (p) {
        const at = within(this.root, clamp(p.x, 120, innerWidth - 120), clamp(p.y, 90, innerHeight - 120))
        b.el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`
      }
      b.el.hidden = !p
    }
  }

  /** Shown when the browser has not given us the mouse. */
  needsClick(on: boolean): void {
    this.grab.hidden = !on
  }

  hints(list: readonly Hint[]): void {
    const text = list.map((k) => k.join()).join()
    if (text === this.keyText) return
    this.keyText = text
    this.keys.replaceChildren(...list.map(([k, v]) => h('div', {}, h('kbd', {}, k), v)))
  }

  update(dt: number, claim: Claim | null, nerve: number, pull: number | null): void {
    if (claim) {
      const gap = claim.total - this.shown
      this.shown = gap < 1 ? claim.total : this.shown + gap * (1 - Math.exp(-11 * dt))
      this.total.textContent = money(this.shown)
      const on = claim.chain > 1
      this.chain.classList.toggle('on', on)
      this.strip.classList.toggle('over', claim.chain === 0)
      if (on) {
        this.chainCount.textContent = `×${chainMultiplier(claim.chain).toFixed(2).replace(/\.?0+$/, '')}`
        this.chainName.textContent = `${claim.chain} linked events`
        this.chainBar.style.transform = `scaleX(${clamp(claim.chainLeft / CHAIN_WINDOW)})`
      }
    }
    this.nerve.style.transform = `scaleX(${clamp(nerve / 100)})`
    this.nerveBox.hidden = pull !== null
    this.pullBox.hidden = pull === null
    if (pull !== null) this.pull.style.transform = `scaleX(${pull})`
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]
      if (!p) continue
      p.life -= dt
      p.y -= dt * 55
      if (p.life <= 0) {
        p.el.remove()
        this.pops.splice(i, 1)
      } else {
        p.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(-4deg)`
        p.el.style.opacity = String(clamp(p.life * 3))
      }
    }
  }
}
