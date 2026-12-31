import type { Vector3 } from 'three'
import { clamp, money } from '../core/math.ts'
import { CHAIN_AWARDS, CHAIN_WINDOW, chainMultiplier, type Claim, type Line } from '../rules/claim.ts'
import { h, replay, within } from './dom.ts'
import { hints, type Moment } from './hints.ts'
import { icon } from './icons.ts'
import { Folio } from './folio.ts'
import { Street } from './street.ts'
import { key } from './pictograms.ts'
import { isPlayStation, type Device } from '../core/input.ts'
import type { Drive } from '../game/drive.ts'
import type { Guide } from '../game/guide.ts'
import type { Stamp } from '../game/inspections.ts'

/** Lines on the slip and pictures under the chain, at most. */
const ROWS = 4, LINKS = 9

interface Pop {
  el: HTMLElement
  amount: number
  life: number
  x: number
  y: number
}

/** What is on screen while somebody is in the air. */
export class Hud {
  readonly root = h('div', { class: 'hud', hidden: true })
  private readonly folio = new Folio()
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
  private readonly directory = new Street()
  readonly pocketMap = this.directory.canvas
  private readonly nerveBox = h('div', { class: 'meter nerve' }, h('span', {}, 'Nerve'), h('div', {}, this.nerve))
  private readonly pull = h('i')
  private readonly pullBox = h('div', { class: 'meter pull' }, h('span', {}, 'Red tape'), h('div', {}, this.pull))
  private readonly keys = h('div', { class: 'keys' })
  private readonly range = h('span')
  private readonly sight = h('div', { class: 'hook-sight', hidden: true }, h('i'), this.range)
  private readonly action = h('strong')
  private readonly button = h('b')
  private readonly meter = h('i', { 'aria-hidden': 'true' })
  private readonly handle = h('div', { class: 'car-handle', role: 'status', hidden: true },
    this.action, h('span', {}, 'Hold ', this.button, ' or tap again'), this.meter)
  private readonly note = h('div', { class: 'note' })
  private readonly grab = h('div', { class: 'grab', hidden: true }, 'Click to take hold of the mouse')
  private readonly tally = h('div', { class: 'tally' })
  private readonly towKey = h('kbd')
  private readonly tow = h('div', { class: 'tow', role: 'status', hidden: true }, key('repairs'), 'Call a tow', this.towKey)
  private readonly pops: Pop[] = []
  private readonly list = h('ul', { class: 'dares' })
  private readonly told = new Set<string>()
  private dareText = ''
  private readonly toastBox = h('div', { class: 'toast', role: 'status' })
  /** The current animation, or its elapsed time while the HUD is hidden. */
  private readonly captions = new Map<HTMLElement, Animation | number>()
  private readonly live = h('div', { class: 'live', role: 'status' }, h('b', {}, 'Live'), h('span'))
  private liveLeft = 0
  private readonly bubbles: { el: HTMLElement; at: Vector3; life: number }[] = []
  private driving = false
  private strongest = 0
  private readonly impact = h('div', { class: 'impact' })
  private shown = 0
  private paper = 0
  private keyText = ''
  private lesson = ''
  private lessonLeft = 0
  private offers = 0
  private offerDevice?: Device
  private offerLeft = 0
  private readonly practised = new Set<string>()

  constructor(parent: HTMLElement) {
    this.chain.append(this.chainCount, this.chainName, h('div', {}, this.chainBar))
    const jobs = h('div', { class: 'right' }, this.tally, this.list)
    // The multiplier and news share the space below the directions on a phone.
    // A change of device can move the panel without resizing it. CSS owns its top.
    new ResizeObserver(() => this.root.style.setProperty('--jobs', `${jobs.offsetHeight}px`)).observe(jobs)
    const slip = h('div', { class: 'claim-slip' }, this.total, this.slip)
    const corner = h('div', { class: 'corner' }, slip, h('div', { class: 'meters' }, this.nerveBox, this.pullBox))
    this.root.append(corner, this.directory.node, this.directory.speed, jobs, this.chain, this.strip, this.impact, this.keys, this.note, this.live, this.toastBox, this.grab)
    this.root.prepend(this.folio.node, this.directory.marker, this.tow, this.handle, this.sight)
    parent.append(this.root)
  }

  private caption(e: HTMLElement, elapsed = 0): void {
    if (this.root.hidden) {
      this.captions.set(e, elapsed)
      return
    }
    replay(e, 'on')
    const [a] = e.getAnimations()
    if (!a) {
      this.captions.delete(e)
      e.classList.remove('on')
      return
    }
    if (elapsed) a.currentTime = elapsed
    this.captions.set(e, a)
    // A replacement can arrive before animationend is delivered. Only
    // the animation that owns the message may clear its space for news.
    const clear = (): void => {
      if (this.captions.get(e) !== a) return
      this.captions.delete(e)
      e.classList.remove('on')
    }
    void a.finished.then(clear, clear)
  }

  show(on: boolean): void {
    if (this.root.hidden === !on) return
    if (!on) for (const [e, a] of this.captions) {
      if (typeof a === 'number') continue
      if (a.playState === 'finished') this.captions.delete(e)
      else this.captions.set(e, Number(a.currentTime))
      e.classList.remove('on')
    }
    this.root.hidden = !on
    if (on) for (const [e, elapsed] of this.captions) if (typeof elapsed === 'number') this.caption(e, elapsed)
  }
  begin(tally: string): void {
    this.folio.show()
    this.directory.reset()
    this.sight.hidden = true
    this.lesson = ''
    this.offers = 0
    this.handle.hidden = true
    this.tow.hidden = true
    this.root.classList.remove('flying', 'roaming', 'printed')
    this.paper = 0
    this.slip.replaceChildren()
    this.fresh.length = 0
    this.shown = this.strongest = 0
    this.impact.classList.remove('on')
    this.total.textContent = '$0'
    this.total.classList.remove('large')
    this.chain.classList.remove('on')
    this.strip.replaceChildren()
    this.told.clear()
    this.captions.clear()
    this.toastBox.classList.remove('on')
    this.note.classList.remove('on')
    for (const b of [...this.bubbles.splice(0), ...this.pops.splice(0)]) b.el.remove()
    this.live.classList.remove('on')
    this.liveLeft = 0
    this.tally.textContent = tally
    this.tally.hidden = !tally
  }
  setTally(text: string): void {
    if (this.tally.textContent !== text) {
      this.tally.textContent = text
      this.tally.hidden = !text
    }
  }
  inspected(stamp: Stamp): void {
    this.directory.file(`✓ ${stamp.mark}` + (stamp.fee ? ` +${money(stamp.fee)}` : ''))
  }

  street(dt: number, guide: Guide, moment: Moment | null, drive?: Drive, highDive = false): void {
    this.folio.show(moment?.kind === 'foot' ? moment.page : undefined)
    const hook = moment?.kind === 'foot' ? moment.hook : undefined
    this.sight.hidden = !hook
    if (hook) {
      this.sight.classList.toggle('ready', hook.ready)
      this.sight.classList.toggle('linked', hook.mode === 'link')
      this.sight.classList.toggle('busy', hook.mode !== 'aim' && hook.mode !== 'link')
      if (this.range.textContent !== hook.label) this.range.textContent = hook.label
    }
    const rising = (moment?.kind === 'flight' || moment?.kind === 'down') && moment.recover
    const tip = moment?.kind === 'foot' ? moment.tip ?? moment.ride?.tip : undefined
    this.driving = !!drive?.car
    this.offerDoor(drive)
    this.tow.hidden = !!hook || !guide.showTow || (moment?.kind !== 'foot' && moment?.kind !== 'driving')
    if (!this.tow.hidden) {
      const shortcut = document.documentElement.dataset.device === 'pad' ? (isPlayStation() ? 'Share · Map' : 'View · Map') : 'T'
      if (this.towKey.textContent !== shortcut) this.towKey.textContent = shortcut
    }
    this.nerveBox.hidden = !!drive || !!rising
    if (!drive) this.directory.hide()
    const place = drive ? this.directory.show(dt, guide, drive) : highDive ? 'High dive · Aim for the spray' : 'Free fall · Quarter pay'
    const where = rising || (moment?.kind === 'foot' && moment.flip) ? '' : tip ?? place
    const progress = drive ? guide.progress : ''
    this.setTally(progress ? (guide.trial && where ? `${progress}\n${where}` : progress) : where)
    this.root.classList.toggle('roaming', !!drive)
    this.paper = this.fresh.length ? 4.5 : Math.max(0, this.paper - dt)
    this.root.classList.toggle('printed', this.paper > 0)
  }

  /** Always show a pending choice, including with teaching hints disabled. */
  private offerDoor(drive?: Drive): void {
    const request = drive?.intent.pending
    this.handle.hidden = !request
    if (!drive || !request) return
    const { car, leaving, key } = request
    const label = leaving ? drive.overturned ? 'Climb out' : 'Get out' : drive.entry ?? 'Get in'
    const target = !leaving && drive.entry === 'Get in' && request.seat ? drive.place : car.name
    const title = key === 'TouchUse' && !drive.overturned ? target : label + ' · ' + target
    const press = key === 'TouchUse' ? leaving ? 'Exit' : label
      : key === 'MouseRight' ? 'right mouse' : key === 'Pad1' ? isPlayStation() ? '○' : 'B' : key.slice(3)
    if (this.action.textContent !== title) this.action.textContent = title
    if (this.button.textContent !== press) this.button.textContent = press
    this.meter.style.transform = 'scaleX(' + drive.intent.progress + ')'
  }

  line(l: Line): void {
    this.fresh.push(l)
  }
  /** Only what there is room for. A hundred things can break in one frame. */
  private write(): void {
    const { fresh, slip, strip } = this
    if (!fresh.length) return
    for (const l of fresh.slice(-ROWS)) {
      const text = l.kind === 'knockon' ? l.text.replace(/, consequential$/, '') : l.text
      slip.prepend(h('li', { class: l.kind }, h('span', {}, text), h('b', {}, money(l.amount))))
    }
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
    // The discovery carries its own amount. Later payments still update
    // the total and receipt, without floating across the message.
    if (this.captions.has(this.toastBox)) return
    const roaming = this.root.classList.contains('roaming')
    const pocket = roaming && (innerWidth < 780 || innerHeight < 540)
    if (pocket) {
      // Leave the map, directions and touch controls readable. Show the
      // largest payment in a burst and keep the individual lines on the bill.
      if (this.pops.some(p => p.life > 0.6 && p.amount > l.amount)) return
      for (const p of this.pops) p.el.remove()
      this.pops.length = 0
    }
    // in a landslide only the boulders get a caption
    if (this.pops.length >= 2 && l.amount < 1800) return
    if (this.pops.length >= 3) this.pops.shift()?.el.remove()
    const size = clamp(l.amount / 4000)
    const el = h('div', { class: `pop${l.kind === 'feat' ? ' feat' : ''}` }, `+${money(l.amount)}`)
    el.style.fontSize = `${16 + size * (pocket ? 6 : 20)}px`
    this.root.append(el)
    // Keep the crash itself clear. The receipt has every line.
    if (pocket) {
      const tall = innerHeight > innerWidth
      // An upright phone puts the returning latch just below centre.
      // Let the room payment rise in the gap beside the map.
      const walking = tall && !this.driving
      x = innerWidth * (walking ? .49 : tall ? .7 : .32)
      y = innerHeight * (walking ? .44 : tall ? .6 : .72)
    } else if (Math.abs(x - innerWidth / 2) < innerWidth * 0.19) x = innerWidth * (x < innerWidth / 2 ? 0.28 : 0.72)
    const at = within(this.root, x, y)
    const life = 1.1 + size * 0.5
    x = pocket ? at.x : at.x + (Math.random() - 0.5) * 60
    y = at.y - 30
    if (roaming && !pocket) {
      // Reserve the full rise above a payment. The room name, route timer
      // and printed claim can all arrive in the same frame as the money.
      const edge = within(this.root, innerWidth, innerHeight)
      const right = x > edge.x / 2
      x = clamp(x, 94, edge.x - 94)
      const low = Math.max((right ? 124 : 172) + 55 * life, edge.y * 0.36)
      const high = Math.max(low, edge.y - 224)
      y = clamp(y, low, high)
      const near = this.pops.filter(p => Math.abs(p.x - x) < 176 && p.life > 0.14)
      if (near.some(p => Math.abs(p.y - y) < 48)) {
        const above = Math.min(...near.map(p => p.y)) - 48
        y = above >= low ? above : Math.max(...near.map(p => p.y)) + 48
      }
    } else y -= this.pops.filter(p => p.life > 0.75).length * 34
    this.pops.push({ el, amount: l.amount, life, x, y })
  }

  say(text: string): void {
    this.note.textContent = text
    this.caption(this.note)
  }

  /** Local news. It is mostly local. Waits its turn if something was just found: `follow` puts it up. */
  news(text: string): void {
    const line = this.live.lastElementChild
    if (line) line.textContent = text
    this.liveLeft = 4.5
  }

  /** Something hidden turned up. */
  toast(title: string, note: string, paid = 0): void {
    // The first payment arrives just before the discovery.
    for (const p of this.pops.splice(0)) p.el.remove()
    const label = paid ? `Found +${money(paid)}` : 'Found'
    this.toastBox.replaceChildren(h('small', {}, label), h('strong', {}, title), h('span', {}, note))
    this.caption(this.toastBox)
    // news that has been up for long enough to read does not come back afterwards
    if (this.liveLeft < 2) this.liveLeft = 0
  }

  /** The three open dares, ticked off as they happen. */
  dares(list: readonly { id: string; text: string; have: number; need: number }[], done?: () => void): void {
    const text = list.map((d) => `${d.text}|${Math.min(d.have, d.need)}`).join()
    if (text === this.dareText) return
    this.dareText = text
    this.list.replaceChildren(...list.map((d) => {
      const met = d.have >= d.need
      if (met && done && !this.told.has(d.id)) {
        this.told.add(d.id)
        done()
      }
      return h('li', { class: met ? 'met' : '' }, h('span', {}, d.text), d.need > 1 ? h('b', {}, `${Math.min(d.have, d.need)}/${d.need}`) : null)
    }))
  }

  /** Speech bubble that stays with whoever said it. */
  shout(text: string, at: Vector3): void {
    if (this.bubbles.length >= 2) this.bubbles.shift()?.el.remove()
    const el = h('div', { class: 'bubble' }, text)
    this.root.append(el)
    this.bubbles.push({ el, at, life: Math.max(1.7, 1 + text.length * 0.055) })
  }
  follow(dt: number, screen: (p: Vector3, speech?: boolean) => { x: number; y: number } | null): void {
    this.write()
    this.directory.point(this.root, screen)
    // one at a time: they share the top of the screen, and small ones have no room for both
    const found = this.toastBox.classList.contains('on')
    if (!found) this.liveLeft = Math.max(0, this.liveLeft - dt)
    this.live.classList.toggle('on', !found && this.liveLeft > 0)
    if (!this.bubbles.length) return
    // Keep the receipt, map and the road clear. Measure with the actual UI zoom
    // and safe areas. A hidden caption keeps its size for the next frame.
    const busy = [...this.root.querySelectorAll('.claim-slip, .right, .meters, .street, .pin, .dials, .car-handle, .tow, .toast.on, .live.on, .door-pin, .chain.on, .pop')]
      .map(e => e.getBoundingClientRect()).filter(r => r.width)
    if (this.driving && !this.directory.node.hidden) busy.push(new DOMRect(innerWidth * 0.22, innerHeight * 0.18, innerWidth * 0.56, innerHeight * 0.74))
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i]
      if (!b) continue
      b.life -= dt
      if (b.life <= 0) {
        b.el.remove()
        this.bubbles.splice(i, 1)
        continue
      }
      const p = screen(b.at, true)
      if (!p || p.x < 0 || p.x > innerWidth || p.y < 0 || p.y > innerHeight || (this.pops.length > 1 && i !== this.bubbles.length - 1)) {
        b.el.style.visibility = 'hidden'
        continue
      }
      const { width, height } = b.el.getBoundingClientRect(), margin = width / 2 + 8
      const x = clamp(p.x, margin, innerWidth - margin), y = clamp(p.y, height + 10, innerHeight - 92)
      const r = new DOMRect(x - margin, y - height - 5, width + 16, height + 18)
      if (busy.some(q => r.left < q.right && r.right > q.left && r.bottom > q.top && r.top < q.bottom)) {
        b.el.style.visibility = 'hidden'
        continue
      }
      busy.push(r)
      const at = within(this.root, x, y)
      b.el.style.visibility = ''
      b.el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`
    }
  }

  /** Shown when the browser has not given us the mouse. */
  needsClick(on: boolean): void {
    this.grab.hidden = !on
  }

  hints(dt: number, device: Device, moment: Moment | null): void {
    // A new activity or input device gets a brief reminder. Handles,
    // rides, recovery and other immediate choices stay until resolved.
    const mode = device + (this.driving ? '-drive' : '-walk')
    const moving = (moment?.kind === 'foot' || moment?.kind === 'driving') && this.directory.glance
    if (moving) this.practised.add(mode)
    const phase = moving ? 'moving' : this.practised.has(mode) ? 'rest' : 'first'
    const general = moment?.kind === 'driving' ? !moment.tune && moment.pedals === 'ready' && this.tow.hidden
      : moment?.kind === 'foot' && !moment.hook && !moment.usingPump && !moment.light && !moment.car && !moment.operate && !moment.ride && !moment.highDive && !moment.carrying && !moment.book
    const lesson = general ? mode + phase : ''
    // Reaching somebody is a new opportunity even if the reminder
    // to wave has expired. Leaving them should not reteach walking.
    const offers = general && moment?.kind === 'foot' ? (moment.wave ? 1 : 0) | (moment.kick ? 2 : 0) | (moment.pickup ? 4 : 0) : 0
    if (offers && (device !== this.offerDevice || (offers & ~this.offers))) {
      this.offerDevice = device
      this.offerLeft = 5
    }
    this.offers = offers
    this.offerLeft -= dt
    if (lesson !== this.lesson) {
      this.lesson = lesson
      this.lessonLeft = 5
    }
    this.lessonLeft -= dt
    const quiet = lesson && (offers ? this.offerLeft : this.lessonLeft) <= 0 && !(moment?.kind === 'foot' && moment.flip === 'ready')
    const list = moment && this.handle.hidden && !quiet ? hints(device, moment, phase) : []
    const text = list.map((k) => k.join()).join()
    if (text === this.keyText) return
    this.keyText = text
    this.keys.replaceChildren(...list.map(([k, v, keep]) => h('div', { class: keep ? 'keep' : undefined }, h('kbd', {}, k), v)))
  }

  update(dt: number, claim: Claim | null, nerve: number, pull: number | null, awards = true): void {
    if (claim) {
      if (claim.hardest > Math.max(17, this.strongest * 1.2)) {
        this.strongest = claim.hardest
        this.impact.textContent = claim.hardest > 36 ? 'KRAK!' : 'WHUMP!'
        replay(this.impact, 'on')
      }
      // The floating payment already animates. The printed total must
      // agree with the lines on the receipt on the very same frame.
      if (this.shown !== claim.total) {
        this.shown = claim.total
        this.total.classList.toggle('large', this.shown >= 100000)
        this.total.textContent = money(this.shown)
      }
      const on = claim.chain > 1
      this.chain.classList.toggle('on', on)
      this.strip.classList.toggle('over', claim.chain === 0)
      if (on) {
        this.chainCount.textContent = `×${chainMultiplier(claim.chain).toFixed(2).replace(/\.?0+$/, '')}`
        const next = !awards ? undefined : CHAIN_AWARDS.find(a => a.links > claim.bestChain)
        this.chainName.textContent = next ? `${claim.chain} linked · ${next.links} for ${money(next.pay)}` : `${claim.chain} linked events`
        this.chainBar.style.transform = `scaleX(${clamp(claim.chainLeft / CHAIN_WINDOW)})`
      }
    }
    this.nerve.style.transform = `scaleX(${clamp(nerve / 100)})`
    this.nerveBox.hidden = pull !== null
    this.pullBox.hidden = !pull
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
