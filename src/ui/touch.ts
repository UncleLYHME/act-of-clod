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
const RELEASE = ['pointerup', 'pointercancel', 'lostpointercapture'] as const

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
  private readonly buttons: Record<'tow' | 'tune' | 'boost' | 'car' | 'panel' | 'pull' | 'cancel' | 'flop' | 'grab' | 'smack' | 'wave' | 'kick' | 'lift' | 'hook' | 'pose' | 'rage' | 'done' | 'pause' | 'lights' | 'gas', HTMLButtonElement>
  private contextTip = false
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
    this.stick(left, right, map)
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
      for (const kind of RELEASE) b.addEventListener(kind, e => {
        if (!fingers.delete(e.pointerId) || fingers.size) return
        b.classList.remove('on')
        if (b === this.buttons.car && kind !== 'pointerup') input.cancelTouchUse()
        else up()
      })
      return b
    }
    const tap = (code: string) => (): void => { input.press(code); input.release(code) }, hold = (code: string): [() => void, () => void] => [() => input.press(code), () => input.release(code)]
    const pedal = (code: string): HTMLButtonElement =>
      make(code.toLowerCase(), code, () => {
        this.steeringOnly = true
        input.stick.y = 0
        this.knob.style.translate = `${input.stick.x * THROW}px 0`
        input.press(code)
      }, () => input.release(code))
    this.buttons = {
      gas: pedal('Gas'), boost: pedal('Boost'),
      // one thumb does it all: hold to pull, slide to aim, let go to fling
      tune: make('tune', 'Tune', tap('KeyQ')),
      tow: make('tow', 'Call a tow', tap('KeyT')),
      car: make('board', 'Get in', ...hold('TouchUse')),
      lights: make('lights', 'Lights', tap('KeyH')),
      pull: make('pull', 'Pull', ...hold('Pull'), true), cancel: make('cancel', 'Think again', tap('KeyC')),
      smack: make('smack', 'Smack', () => tap(this.driving ? 'KeyV' : 'KeyQ')()),
      wave: make('wave', 'Wave', tap('KeyH')),
      kick: make('kick', 'Kick', tap('KeyX')),
      lift: make('lift', 'Pick up', tap('KeyG')),
      panel: make('car-part', 'Open', tap('KeyB')),
      hook: make('hook', 'Hook', tap('KeyZ')),
      flop: make('flop', 'Flop', ...hold('Space')), grab: make('hang', 'Grab', ...hold('Grab')), rage: make('rage', 'Tantrum', tap('KeyF')), done: make('finish', 'Finish', tap('Enter')), pause: make('stop', 'II', tap('KeyP')),
      pose: make('pose', 'Pose', () => {
        this.posing = !this.driving
        if (this.posing) this.pose = (this.pose + 1) % 4
        input.press(this.posing ? `Digit${this.pose + 1}` : 'Grab')
      }, () => input.release(this.posing ? `Digit${this.pose + 1}` : 'Grab')),
    }
    this.buttons.pause.setAttribute('aria-label', 'Pause')
    this.buttons.tune.prepend(key('customs'))
    this.buttons.tow.prepend(key('repairs'))
    this.buttons.lights.prepend(icon('headlights'))
    this.buttons.lights.setAttribute('aria-label', 'Headlights')
    this.root.append(left, right, this.ring, this.rest, ...Object.values(this.buttons))
    parent.append(this.root)
  }

  private stick(left: HTMLElement, right: HTMLElement, map: HTMLCanvasElement): void {
    let id = -1, x0 = 0, y0 = 0
    const { stick } = this.input
    // The map sits over the look zone. A drag that starts inside it
    // still steers, and a second finger can tap it while steering.
    const on = (kind: 'pointerdown' | 'pointermove' | typeof RELEASE[number], handle: (e: PointerEvent) => void): void => {
      for (const zone of [left, right]) zone.addEventListener(kind, handle)
    }
    on('pointerdown', (e) => {
      const r = map.getBoundingClientRect(), { clientX: x, clientY: y } = e
      if (!this.mapTap && x >= r.left && x < r.right && y >= r.top && y < r.bottom) {
        this.mapTap = { id: e.pointerId, x, y }
      }
      const zone = e.currentTarget === left ? left : right
      if (zone === right && this.mapTap?.id !== e.pointerId) return
      if (id === -1 || this.mapTap?.id === e.pointerId) zone.setPointerCapture(e.pointerId)
      if (id !== -1) return
      id = e.pointerId
      this.steeringOnly = this.driving && (this.buttons.gas.classList.contains('on') || this.buttons.boost.classList.contains('on'))
      x0 = x
      y0 = y
      this.ring.hidden = this.mapTap?.id === id
      this.ring.classList.remove('sprinting')
      const at = within(this.root, x0, y0)
      this.ring.style.translate = `${at.x}px ${at.y}px`
      this.knob.style.translate = '0 0'
    })
    on('pointermove', (e) => {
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
      if (reach >= THROW && !this.rest.hidden && (this.walking || this.driving) && !this.contextTip) {
        this.learned.add(this.driving ? 'drive' : 'walk')
        this.rest.hidden = true
      }
      this.ring.classList.toggle('sprinting', this.walking && stick.sprint > 0.32)
      this.knob.style.translate = `${dx * k}px ${dy * k}px`
    })
    for (const kind of RELEASE) on(kind, (e) => {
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
    zone.addEventListener('pointerdown', (e) => {
      if (e.pointerId === this.mapTap?.id) return
      zone.setPointerCapture(e.pointerId)
      last.set(e.pointerId, [e.clientX, e.clientY])
    })
    zone.addEventListener('pointermove', (e) => {
      const was = last.get(e.pointerId)
      if (!was) return
      this.input.look((e.clientX - was[0]) * SWIPE, (e.clientY - was[1]) * SWIPE)
      last.set(e.pointerId, [e.clientX, e.clientY])
    })
    for (const kind of RELEASE) zone.addEventListener(kind, (e) => last.delete(e.pointerId))
  }

  /** Only what can be used right now. */
  show(m: Moment | null, tow = false, hints = true): void {
    const moment = m?.kind, ground = m?.kind === 'foot' || m?.kind === 'driving'
    const car = ground ? m.car ?? (m.kind === 'foot' && m.operate || undefined) : null, driving = moment === 'driving', mowing = car === 'Let go'
    const pedals = m?.kind === 'driving' ? m.pedals : undefined
    const lit = m?.kind === 'driving' && m.headlights
    const view = m?.kind === 'driving' && m.view
    const horn = m?.kind === 'driving' && m.horn
    const passenger = m?.kind === 'driving' && m.passenger
    const nextSeat = m?.kind === 'driving' && m.nextSeat
    const panel = m?.kind === 'foot' ? m.panel : nextSeat ? 'Seat' : undefined
    const ride = m?.kind === 'foot' ? m.ride : undefined
    const flip = m?.kind === 'foot' ? m.flip : undefined, turning = flip === 'turning'
    const wave = m?.kind === 'foot' && m.wave, kick = m?.kind === 'foot' && m.kick
    const pump = m?.kind === 'foot' && m.usingPump, pushing = m?.kind === 'foot' && m.pushing
    const pour = m?.kind === 'foot' ? m.pour : undefined, light = m?.kind === 'foot' && m.light
    const remote = m?.kind === 'foot' && m.remote
    const book = m?.kind === 'foot' && m.book
    const page = m?.kind === 'foot' ? m.page : undefined
    const seated = m?.kind === 'foot' && m.seated
    const carrying = m?.kind === 'foot' && m.carrying, lift = carrying || !!book && !seated && !page || m?.kind === 'foot' && m.pickup
    const hook = m?.kind === 'foot' ? m.hook : undefined
    const mode = hook?.mode, canHook = m?.kind === 'foot' && m.canHook
    const attached = mode === 'pull' || mode === 'swing' || mode === 'vault'
    const air = m?.kind === 'flight' || m?.kind === 'down' ? m : null
    const off = m?.kind === 'aim' && m.off
    const b = this.buttons
    b.boost.hidden = m?.kind !== 'driving' || !m.boost
    b.tune.hidden = m?.kind !== 'driving' || !m.tune || tow
    b.tow.hidden = !!hook || !tow || !ground
    const key = [moment, car, panel, passenger, nextSeat, lit, pedals, view, horn, hints, remote, book, page?.number, page?.count, seated, pump, pour, light, pushing, off, flip, wave, kick, lift, carrying, mode, canHook, hook?.count, !!ride, ride?.cabin, ride?.exit, ride?.action,
      air?.strolling, air?.recover, air?.tantrum, air?.flop, air?.grab, air?.pose].join('|')
    if (key === this.shown) return
    this.shown = key
    this.root.hidden = !m
    if (!ground) this.mapTap = null
    b.pull.hidden = moment !== 'aim' && moment !== 'pulling'
    b.pull.textContent = moment === 'pulling' ? 'Let go' : 'Pull'
    b.cancel.hidden = moment !== 'pulling'
    b.car.hidden = !car && (!hook || mode === 'cast' || mode === 'vault')
    b.lights.hidden = !driving || !!passenger
    b.gas.hidden = pedals !== 'ready'
    // A roll can hide Gas for a few frames. Keep the captured finger
    // and its steering partner until release or a change of driver.
    if (!driving && this.driving) {
      this.input.release('Gas')
      this.input.release('Boost')
      b.boost.classList.remove('on')
      b.gas.classList.remove('on')
      this.steeringOnly = false
    }
    b.lights.setAttribute('aria-pressed', String(lit))
    b.car.textContent = hook ? (mode === 'aim' ? 'Pin' : mode === 'link' ? 'Link' : mode === 'pull' ? 'Swing' : 'Reel') : car ?? ''
    if (car === 'Get in' || car === 'Steal') b.car.prepend(icon('motor'))
    this.driving = driving
    this.root.classList.toggle('driving', driving)
    this.walking = moment === 'foot' && !mowing && !carrying && !pump && !seated && !book
    // The idle stick teaches each gesture once. The touch zone stays live.
    this.contextTip = !!ride || mowing
    this.rest.hidden = !hints || !ground || !!seated || !!book || !!pump || !!carrying || (driving && pedals !== 'ready') ||
      (!this.contextTip && this.learned.has(driving ? 'drive' : 'walk'))
    this.action.textContent = driving || mowing ? 'Steer' : ride?.exit ? 'Exit' : 'Move'
    const out = ride?.exit === 'W' ? 'Up to exit' : ride?.exit === 'S' ? 'Down to exit' : 'Swipe to look'
    this.tip.textContent = driving ? '↓ Reverse' : pushing ? 'Drag up to push' : mowing ? 'Drag up to mow' : ride ? out : 'Drag far to run'
    this.ring.classList.toggle('sprinting', this.walking && this.input.stick.sprint > 0.32)
    b.panel.hidden = !panel
    b.panel.textContent = panel?.replace('rear door', 'rear').replace('cargo door', 'cargo') ?? ''
    b.panel.classList.toggle('crowded', !!lift)
    b.panel.setAttribute('aria-label', nextSeat ? 'Move to ' + nextSeat : panel ?? '')
    b.pose.hidden = ground ? !!seated || !!book || !!passenger || !driving && !!panel || !!hook || !!pump || mowing || !!ride?.cabin || turning || !!lift : !air?.pose
    b.pose.textContent = driving ? 'Rear' : 'Pose'
    b.grab.hidden = !air?.grab
    b.smack.hidden = remote ? false : book ? !!page && page.number === page.count : turning || !this.walking && !view && !carrying && !pour
    b.lift.hidden = !lift
    b.lift.textContent = book ? 'Toss' : carrying ? 'Set down' : 'Pick up'
    b.wave.hidden = !wave
    b.hook.hidden = !canHook && !hook
    b.hook.textContent = hook ? 'Stow' : 'Hook'
    this.root.classList.toggle('hooked', !!hook)
    b.kick.hidden = !light && !kick && !hook?.count
    b.kick.textContent = hook ? 'Cut' : light ? 'Light' : 'Kick'
    b.smack.textContent = remote || (book ? page ? 'Next' : 'Read' : hook ? (mode === 'aim' ? 'Pull' : attached ? 'Release' : 'Cancel') :
      pour ?? (carrying ? 'Throw' : driving ? 'View' : ride?.action === 'Whistle' ? 'Toot' : ride?.action ?? 'Smack'))
    b.done.hidden = !ground && !air && !off
    b.rage.hidden = driving ? !horn : !!book || !!seated || !!pushing || !!hook || !!pump || !!carrying || !ground && !air?.tantrum
    b.flop.hidden = ground ? !!book || !!seated || pedals === 'held' || !!pump || turning || !!carrying : !(air?.flop || air?.recover)
    b.flop.textContent = driving || pushing ? 'Brake' : flip === 'ready' ? 'Flip' : ground ? 'Jump' : air?.recover ? 'Get up' : 'Flop'
    b.rage.textContent = driving ? 'Horn' : ground ? 'Dive' : 'Tantrum'
    b.done.textContent = off ? 'Get off' : ground || air?.strolling ? 'Sling' : 'Finish'
    b.done.classList.toggle('ready', moment === 'down' && !air?.recover)
    // A thumb held through the door animation still steers on the other side.
    if (!m) this.ring.hidden = true
  }
}
