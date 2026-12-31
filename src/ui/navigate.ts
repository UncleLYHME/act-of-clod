import { clamp } from '../core/math.ts'
import { PAD } from '../core/input.ts'

type Way = 'up' | 'down' | 'left' | 'right'
const FOCUS = 'button:not(:disabled), input, select'
const ARROWS: Partial<Record<string, Way>> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

/** Menus without a mouse: arrow keys, or a stick and two buttons. */
export class Navigator {
  private readonly root: HTMLElement
  private readonly back: () => void
  private readonly held = new Set<number>()
  private way: Way | null = null
  private centreStick = false
  private wait = 0
  /** Somebody mashing the flop button should not sign the form by accident. */
  private page: Element | null = null
  private grace = 0

  constructor(root: HTMLElement, back: () => void) {
    this.root = root
    this.back = back
    addEventListener('keydown', (e) => {
      const decision = this.root.firstElementChild?.classList.contains('decision')
      // A key held to steer, jump or brake belongs to the street. It must
      // neither move the choice to Quit nor activate a newly focused button.
      if (decision && e.repeat) { e.preventDefault(); return }
      if (decision && e.key === 'Tab') {
        e.preventDefault()
        const choices = [...this.root.querySelectorAll<HTMLButtonElement>('button')]
        choices.find(b => b !== this.focused)?.focus()
        return
      }
      const way = ARROWS[e.code]
      // on the controls page they are being tried out, like everything else
      if (!way || !this.open || e.target instanceof HTMLSelectElement || this.trying) return
      if (e.target instanceof HTMLInputElement && (way === 'left' || way === 'right')) return
      e.preventDefault()
      this.go(way)
    })
  }

  private get open(): boolean {
    return this.root.childElementCount > 0
  }
  private get trying(): boolean {
    return this.root.querySelector('.controls') !== null
  }
  private get focused(): HTMLElement | null {
    const e = document.activeElement
    return e instanceof HTMLElement && this.root.contains(e) ? e : null
  }

  /** Once a frame. Buttons that were already down when the menu opened do nothing until they are pressed again. */
  update(dt: number, pad: Gamepad | null): void {
    if (!pad) return
    const taps: number[] = []
    pad.buttons.forEach((b, i) => {
      if (!b.pressed) this.held.delete(i)
      else if (!this.held.has(i)) {
        this.held.add(i)
        taps.push(i)
      }
    })
    const page = this.root.firstElementChild
    if (page !== this.page) {
      this.grace = page?.classList.contains('claim') ? 0.7 : 0
      this.centreStick = !!page?.classList.contains('decision')
    }
    this.page = page
    this.grace -= dt
    if (!this.open || this.grace > 0) return
    // trying the buttons out: only the way back does anything
    if (this.trying) {
      if (taps.includes(PAD.b)) this.back()
      return
    }
    const [x = 0, y = 0] = pad.axes, far = Math.max(Math.abs(x), Math.abs(y)) > 0.55, down = (i: number): boolean => pad.buttons[i]?.pressed ?? false
    const way: Way | null = down(PAD.up) ? 'up' : down(PAD.down) ? 'down' : down(PAD.left) ? 'left' : down(PAD.right) ? 'right' : !far ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'
    this.wait -= dt
    if (!way) this.centreStick = false
    if (way && !this.centreStick && (way !== this.way || this.wait <= 0)) {
      this.wait = way === this.way ? 0.12 : 0.38
      this.go(way)
      if (page?.classList.contains('decision')) {
        this.centreStick = true
        // Pressing A while moving the stick is not a separate confirmation.
        return
      }
    }
    this.way = way
    this.root.querySelectorAll('.shop-list, .sheet, .parts-list').forEach((e) => { e.scrollTop += (Math.abs(pad.axes[3] ?? 0) > 0.2 ? (pad.axes[3] ?? 0) : 0) * 900 * dt })
    for (const b of taps) {
      if (b === PAD.a) this.press()
      else if (b === PAD.b) this.back()
      else if (b === PAD.start) this.root.querySelector<HTMLElement>('.btn.main:not(:disabled, .shop-page *, .work-order *)')?.click()
      else if (b === PAD.lb || b === PAD.rb) this.tab(b === PAD.rb ? 1 : -1)
      if (this.root.firstElementChild !== page) return
    }
  }

  private press(): void {
    const e = this.focused ?? this.root.querySelector<HTMLElement>('[data-focus]')
    e?.click()
  }
  /** Next or previous department. */
  private tab(step: number): void {
    const tabs = [...this.root.querySelectorAll<HTMLElement>('.shop-tabs button')], at = tabs.findIndex((t) => t.getAttribute('aria-pressed') === 'true')
    tabs[(at + step + tabs.length) % tabs.length]?.click()
  }

  /** Page through an open list before moving to the next button. Overlap
   * each page so the footer can't permanently hide part of a charge. */
  private readBill(from: HTMLElement, next: HTMLElement | undefined, down: boolean): boolean {
    const sheet = from.closest<HTMLElement>('.claim'), footer = sheet?.querySelector('footer')
    if (!sheet || !footer || from.getAttribute('aria-expanded') !== 'true') return false
    const top = sheet.getBoundingClientRect().top, bottom = footer.getBoundingClientRect().top
    const end = next ?? footer.previousElementSibling
    const distance = down && end ? end.getBoundingClientRect().bottom - bottom : top - from.getBoundingClientRect().top
    if (distance <= 1) return false
    const before = sheet.scrollTop
    sheet.scrollTop += (down ? 1 : -1) * Math.min(distance + 12, (bottom - top) * .72)
    return sheet.scrollTop !== before
  }

  private go(way: Way): void {
    const all = [...this.root.querySelectorAll<HTMLElement>(FOCUS)].filter((e) => e.offsetParent), from = this.focused
    if (!from) {
      (this.root.querySelector<HTMLElement>('[data-focus]') ?? all[0])?.focus()
      return
    }
    if ((way === 'left' || way === 'right') && this.adjust(from, way === 'right' ? 1 : -1)) return
    // On a long bill the sticky footer can sit above a buried subtotal.
    // Go by reading order, so Up can always reach it from Go again.
    if ((way === 'up' || way === 'down') && from.closest('.form') && this.root.querySelector('.breakdown')) {
      const body = all.filter(e => !e.closest('footer'))
      const index = from.closest('footer') ? body.length : body.indexOf(from)
      if (this.readBill(from, body[index + 1], way === 'down')) return
      const next = way === 'up' ? body[index - 1] : body[index + 1] ?? (index < body.length ? this.root.querySelector<HTMLElement>('footer .main') : null)
      if (next) {
        next.focus({ preventScroll: true })
        next.scrollIntoView({ block: next.closest('footer') ? 'nearest' : 'center' })
      }
      return
    }
    // nearest one that way, where being off to the side counts double
    const a = from.getBoundingClientRect(), side = way === 'left' || way === 'right'
    let best: HTMLElement | null = null, least = Infinity
    for (const e of all) {
      if (e === from) continue
      const b = e.getBoundingClientRect(), gap = { up: a.top - b.bottom, down: b.top - a.bottom, left: a.left - b.right, right: b.left - a.right }[way]
      if (gap < -6) continue
      const off = side ? Math.max(0, b.top - a.bottom, a.top - b.bottom) + Math.abs(b.top + b.bottom - a.top - a.bottom) * 0.1 : Math.max(0, b.left - a.right, a.left - b.right) + Math.abs(b.left - a.left) * 0.1
      const cost = Math.max(0, gap) + off * 2
      if (cost < least) [best, least] = [e, cost]
    }
    if (!best) return
    best.focus({ preventScroll: true })
    best.scrollIntoView({ block: 'nearest' })
  }
  /** Sliders and lists change instead of losing the focus. */
  private adjust(e: HTMLElement, step: number): boolean {
    if (e instanceof HTMLInputElement && e.type === 'range') {
      if (step > 0) e.stepUp(2)
      else e.stepDown(2)
      e.dispatchEvent(new Event('input'))
      return true
    }
    if (e instanceof HTMLSelectElement) {
      e.selectedIndex = clamp(e.selectedIndex + step, 0, e.length - 1)
      e.dispatchEvent(new Event('change'))
      return true
    }
    return false
  }
}
