import type { Input } from '../core/input.ts'
import { clamp } from '../core/math.ts'
import { h, svg, within } from './dom.ts'
import type { Moment } from './hints.ts'
import { icon } from './icons.ts'
import { key } from './pictograms.ts'

/** How far a thumb has to go for full steering, in pixels. */
const THROW = 52
/** Past the stick's rim, give the player another thumb-width to reach a sprint. */
const EXTENSION = 20
/** A finger is not a mouse: this many times more turn per pixel. */
const SWIPE = 1.9
/** Let a thumb wobble this many CSS pixels without turning a map tap into a step. */
const SLOP = 9

/** Everything a thumb needs: a stick wherever the left one lands, the view under the right one, and a few large buttons. */
export class TouchPad {
  readonly root = h('div', { class: 'touch', hidden: true })
  private readonly input: Input
  private readonly knob = h('i')
  private readonly ring = h('div', { class: 'stick', hidden: true }, this.knob)
  private readonly action = h('i')
  private readonly tip = h('span')
  private readonly rest = h('div', { class: 'stick rest', hidden: true, 'aria-hidden': 'true' },
    svg('svg', { viewBox: '0 0 100 100' }, svg('path', { d: 'M50 4l8 10H42ZM50 96l8-10H42ZM4 50l10 8V42ZM96 50l-10 8V42Z' })), this.action, this.tip)
  private readonly learned = new Set<'drive' | 'walk'>()
  private readonly buttons: Record<'tow' | 'car' | 'pull' | 'cancel' | 'flop' | 'grab' | 'smack' | 'pose' | 'rage' | 'done' | 'pause' | 'lights' | 'gas', HTMLButtonElement>
  private steeringOnly = false
  private pose = 0
  private posing = false
  private driving = false
  private walking = false
  private shown = ''
  private mapTap: { id: number; x: number; y: number } | null = null

  constructor(parent: HTMLElement, input: Input, map: HTMLCanvasElement) {
    this.input = input
    const left = h('div', { class: 'zone left' }), right = h('div', { class: 'zone right' })
    this.stick(left, map)
    this.drag(right)
    const make = (name: string, text: string, down: () => void, up: () => void = () => {}, look = false): HTMLButtonElement => {
      const b = h('button', { type: 'button', class: `thumb ${name}`, tabindex: -1 }, text)
      if (look) this.drag(b)
      const fingers = new Set<number>()
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        b.setPointerCapture(e.pointerId)
        fingers.add(e.pointerId)
        if (fingers.size === 1) { b.classList.add('on'); down() }
      })
      for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(kind, e => {
        if (!fingers.delete(e.pointerId) || fingers.size) return
        b.classList.remove('on')
        if (b === this.buttons.car && kind !== 'pointerup') input.cancelTouchUse()
        else up()
      })
      return b
    }
    const tap = (code: string) => (): void => { input.press(code); input.release(code) }, hold = (code: string): [() => void, () => void] => [() => input.press(code), () => input.release(code)]
    this.buttons = {
      gas: make('gas', 'Gas', () => {
        this.steeringOnly = true
        input.stick.y = 0
        this.knob.style.translate = `${input.stick.x * THROW}px 0`
        input.press('Gas')
      }, () => input.release('Gas')),
      // one thumb does it all: hold to pull, slide to aim, let go to fling
      tow: make('tow', 'Call a tow', tap('KeyT')),
      car: make('board', 'Get in', ...hold('TouchUse')),
      lights: make('lights', 'Lights', tap('KeyH')),
      pull: make('pull', 'Pull', ...hold('Pull'), true), cancel: make('cancel', 'Think again', tap('KeyC')),
      smack: make('smack', 'Smack', () => tap(this.driving ? 'KeyV' : 'KeyQ')()),
      flop: make('flop', 'Flop', ...hold('Space')), grab: make('hang', 'Grab', ...hold('Grab')), rage: make('rage', 'Tantrum', tap('KeyF')), done: make('finish', 'Finish', tap('Enter')), pause: make('stop', 'II', tap('KeyP')),
      pose: make('pose', 'Pose', () => {
        this.posing = !this.driving
        if (this.posing) this.pose = (this.pose + 1) % 4
        input.press(this.posing ? `Digit${this.pose + 1}` : 'Grab')
      }, () => input.release(this.posing ? `Digit${this.pose + 1}` : 'Grab')),
    }
    this.buttons.pause.setAttribute('aria-label', 'Pause')
    this.buttons.tow.prepend(key('repairs'))
    this.buttons.lights.prepend(icon('headlights'))
    this.buttons.lights.setAttribute('aria-label', 'Headlights')
    this.root.append(left, right, this.ring, this.rest, ...Object.values(this.buttons))
    parent.append(this.root)
  }

  private stick(zone: HTMLElement, map: HTMLCanvasElement): void {
    let id = -1, x0 = 0, y0 = 0
    const { stick } = this.input
    zone.addEventListener('pointerdown', (e) => {
      // The steering thumb may already own the stick. A second finger
      // can still tap the map without moving or releasing the first.
      const r = map.getBoundingClientRect(), { clientX: x, clientY: y } = e
      if (!this.mapTap && x >= r.left && x < r.right && y >= r.top && y < r.bottom) {
        this.mapTap = { id: e.pointerId, x, y }
      }
      if (id === -1 || this.mapTap?.id === e.pointerId) zone.setPointerCapture(e.pointerId)
      if (id !== -1) return
      id = e.pointerId
      this.steeringOnly = this.driving && this.buttons.gas.classList.contains('on')
      x0 = x
      y0 = y
      this.ring.hidden = this.mapTap?.id === id
      this.ring.classList.remove('sprinting')
      const at = within(this.root, x0, y0)
      this.ring.style.translate = `${at.x}px ${at.y}px`
      this.knob.style.translate = '0 0'
    })
    zone.addEventListener('pointermove', (e) => {
      const tap = this.mapTap
      if (tap && e.pointerId === tap.id) {
        if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < SLOP) return
        this.mapTap = null
        if (e.pointerId === id) this.ring.hidden = false
      }
      if (e.pointerId !== id) return
      const dx = e.clientX - x0
      let dy = e.clientY - y0
      if (this.driving) {
        // Once the other thumb works the pedal, steer until this finger
        // lifts. A small diagonal drift must not reverse a coasting car.
        if (this.steeringOnly || Math.abs(dy) < .4 * Math.abs(dx)) dy = 0
      }
      const reach = Math.hypot(dx, dy)
      const k = Math.min(1, THROW / Math.max(1, reach))
      stick.x = (dx * k) / THROW
      stick.y = (-dy * k) / THROW
      stick.sprint = clamp((reach - THROW) / EXTENSION)
      if (reach >= THROW && !this.tip.hidden && (this.walking || this.driving)) {
        this.learned.add(this.driving ? 'drive' : 'walk')
        this.tip.hidden = true
      }
      this.ring.classList.toggle('sprinting', this.walking && stick.sprint > 0.32)
      this.knob.style.translate = `${dx * k}px ${dy * k}px`
    })
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(kind, (e) => {
      const tap = this.mapTap
      if (tap && e.pointerId === tap.id) {
        this.mapTap = null
        if (kind === 'pointerup' && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < SLOP) {
          this.input.press('KeyM')
          this.input.release('KeyM')
        }
      }
      if (e.pointerId !== id) return
      id = -1
      stick.x = stick.y = stick.sprint = 0
      this.ring.hidden = true
    })
  }
  private drag(zone: HTMLElement): void {
    const last = new Map<number, [number, number]>()
    zone.addEventListener('pointerdown', (e) => { zone.setPointerCapture(e.pointerId); last.set(e.pointerId, [e.clientX, e.clientY]) })
    zone.addEventListener('pointermove', (e) => {
      const was = last.get(e.pointerId)
      if (!was) return
      this.input.look((e.clientX - was[0]) * SWIPE, (e.clientY - was[1]) * SWIPE)
      last.set(e.pointerId, [e.clientX, e.clientY])
    })
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(kind, (e) => last.delete(e.pointerId))
  }

  /** Only what can be used right now. */
  show(m: Moment | null, tow = false): void {
    this.buttons.tow.hidden = !tow || m?.kind !== 'foot'
    const moment = m?.kind ?? null, tantrum = m !== null && 'tantrum' in m && m.tantrum, off = m?.kind === 'aim' && m.off, walking = moment === 'foot', car = m?.kind === 'foot' ? m.car : null, driving = car === 'Exit'
    const ride = m?.kind === 'foot' ? m.ride : undefined
    const lit = m?.kind === 'foot' && !!m.headlights
    const recover = m && 'recover' in m && m.recover
    const key = `${car} ${lit} ${moment} ${recover} ${tantrum} ${off} ${!!ride} ${ride?.cabin} ${ride?.exit} ${ride?.action}`
    if (key === this.shown) return
    this.shown = key
    const b = this.buttons, aiming = moment === 'aim' || moment === 'pulling', flying = moment === 'flight' || moment === 'down' || walking
    this.root.hidden = moment === null
    if (!walking) this.mapTap = null
    b.pull.hidden = !aiming
    b.pull.textContent = moment === 'pulling' ? 'Let go' : 'Pull'
    b.cancel.hidden = moment !== 'pulling'
    b.car.hidden = !car
    b.lights.hidden = !driving
    b.gas.hidden = !driving
    if (!driving && this.driving) {
      this.input.release('Gas')
      b.gas.classList.remove('on')
      this.steeringOnly = false
    }
    b.lights.setAttribute('aria-pressed', String(lit))
    b.car.textContent = car ?? ''
    if (car === 'Get in') b.car.prepend(icon('motor'))
    b.flop.hidden = !flying
    this.driving = driving
    this.root.classList.toggle('driving', driving)
    const mowing = car === 'Let go'
    this.walking = walking && !driving && !mowing
    // This is a suggestion, not a hit target. A thumb can start anywhere on the left.
    this.rest.hidden = !walking
    this.action.textContent = driving || mowing ? 'Steer' : ride?.exit ? 'Exit' : 'Move'
    const out = ride?.exit === 'W' ? 'Up to exit' : ride?.exit === 'S' ? 'Down to exit' : 'Swipe to look'
    this.tip.textContent = driving ? '↓ Reverse' : mowing ? 'Drag up to mow' : ride ? out : 'Drag far to run'
    this.tip.hidden = !ride && !mowing && this.learned.has(driving ? 'drive' : 'walk')
    this.ring.classList.toggle('sprinting', this.walking && this.input.stick.sprint > 0.32)
    b.pose.hidden = !flying || mowing || !!ride?.cabin
    b.pose.textContent = driving ? 'Rear' : 'Pose'
    // pushing the stick all the way is running
    b.grab.hidden = !flying || walking
    b.smack.hidden = !this.walking && !driving
    b.smack.textContent = driving ? 'View' : ride?.action === 'Whistle' ? 'Toot' : ride?.action ?? 'Smack'
    b.done.hidden = !flying && !off
    b.rage.hidden = !flying || !(tantrum || walking)
    b.flop.textContent = driving ? 'Brake' : walking ? 'Jump' : recover ? 'Get up' : 'Flop'
    b.rage.textContent = driving ? 'Horn' : walking ? 'Dive' : 'Tantrum'
    b.done.textContent = off ? 'Get off' : walking ? 'Sling' : 'Finish'
    b.done.classList.toggle('ready', moment === 'down' && !recover)
    // A thumb held through the door animation still steers on the other side.
    if (moment === null) this.ring.hidden = true
  }
}
