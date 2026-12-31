import { clamp } from './math.ts'

/** What somebody is holding. The hints and buttons on screen follow the last one that was touched. */
export type Device = 'keys' | 'pad' | 'touch'
const USE = ['KeyE', 'KeyC', 'MouseRight', 'TouchUse'] as const
export type UseKey = typeof USE[number] | 'Pad1'

export interface Controls {
  device: Device
  /** Time between input samples, before slow motion and the physics step limit. */
  elapsed: number
  /** Steering, camera relative: x right, y forward. */
  x: number
  y: number
  /** Movement tapped and possibly released between frames. */
  movePressed?: boolean
  /** How far past the walking ring a thumb has travelled, from 0 to 1. */
  sprint: number
  /** Look movement since the last frame, in radians. */
  lookX: number
  lookY: number
  /** Pulling the sling back. Letting go is what counts. */
  pull: boolean
  /** Holding on to something. */
  grab: boolean
  /** Pressed this frame. */
  flop: boolean
  jumpHeld: boolean
  smack: boolean
  wave: boolean
  kick: boolean
  lift: boolean
  hook: boolean
  panel?: boolean
  tune?: boolean
  boost?: boolean
  seat?: number
  changeView: boolean
  headlights: boolean
  /** Once per fling: everything at once. */
  tantrum: boolean
  retry: boolean
  /** A fresh interaction and the button still down, if any. Never a request to end a walk. */
  use?: UseKey
  useHeld?: UseKey
  useCancelled?: boolean
  file: boolean
  cancel: boolean
  pause: boolean
  help: boolean
  tow: boolean
  map: boolean
  /** Index of the stunt pose being held, or -1. */
  stunt: number
}

const dead = (v: number): number => (Math.abs(v) < 0.16 ? 0 : v)
/** Slow near the middle of the stick, for people who are trying to aim. */
const ease = (v: number): number => dead(v) * (0.35 + 0.65 * Math.abs(v))
/** Standard gamepad layout. */
export const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 } as const

export const currentPad = (): Gamepad | null => navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard') ?? navigator.getGamepads?.().find((p) => p?.connected) ?? null
export const isPlayStation = (): boolean => /054c|playstation|dualsense|dualshock/i.test(currentPad()?.id ?? '')

/** WebKit can warp an offscreen pointer back to the edge every frame
 * under pointer lock. A real turn may arrive in that very same event. */
function lockedDelta(at: number, delta: number, size: number): number {
  if (at < 0 && at + delta >= 0) return at + delta
  if (at >= size && at + delta <= size - 1) return at + delta - (size - 1)
  return delta
}

/** Mouse, keyboard, controller and fingers folded into one packet per frame. */
export class Input {
  sensitivity = 1
  invert = false
  rumbles = true
  device: Device = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches ? 'touch' : 'keys'
  /** When somebody last pressed something, on whatever they are holding. */
  touched = 0
  /** Pointer lock is only wanted while a fling is on. */
  wantLock = false
  /** Told whenever somebody picks up something else. */
  onDevice: (d: Device) => void = () => {}
  /** On-screen stick, -1 to 1. */
  readonly stick = { x: 0, y: 0, sprint: 0 }
  private readonly keys = new Set<string>()
  private readonly tapped = new Set<string>()
  private readonly pads = new Set<number>()
  private upTime = 0
  private rightTime = 0
  /** Pad buttons that were down when a menu closed. They count again once they have been let go. */
  private readonly stale = new Set<number>()
  private fiddled = false
  private button = false
  /** Mouse buttons, wherever the pointer is, and when it last moved. */
  private clicks = 0
  private moved = 0
  private dx = 0
  private dy = 0
  private readonly canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    // On AZERTY '?' can occupy the US M key. Shift may come up before
    // that key, so remember its physical position until release.
    const helpKeys = new Set<string>()
    for (const kind of ['pointerdown', 'keydown'] as const) addEventListener(kind, () => { this.touched = performance.now() }, true)
    addEventListener('keydown', (e) => {
      this.use('keys')
      if (e.key === '?' || e.key === '/') {
        if (e.ctrlKey || e.altKey || e.metaKey) return
        if (this.wantLock) e.preventDefault()
        if (e.repeat) return
        helpKeys.add(e.code)
        return this.press('Slash')
      }
      if (e.code === 'Slash') return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) if (this.wantLock) e.preventDefault()
      // Holding Enter through a page change must not accept the next focused button.
      if (e.repeat && e.code === 'Enter') e.preventDefault()
      if (e.repeat) return
      this.press(e.code)
    })
    addEventListener('keyup', (e) => {
      if (helpKeys.delete(e.code)) {
        if (!helpKeys.size) this.release('Slash')
      } else if (e.code !== 'Slash') this.release(e.code)
    })
    addEventListener('blur', () => { helpKeys.clear(); this.flush(); this.clicks = 0 })
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.use('touch') }, true)
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || !this.wantLock) return
      this.use('keys')
      if (!this.locked) this.lock()
      else if (e.button === 0) this.tapped.add('MouseLeft')
      if (e.button === 0) this.button = true
    })
    // a second button going down while the first is held is not a new pointer
    canvas.addEventListener('mousedown', (e) => { if (e.button === 2 && this.wantLock && this.device === 'keys') this.press('MouseRight') })
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.button = false
      if (e.button === 2) this.release('MouseRight')
    })
    for (const kind of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel'] as const) addEventListener(kind, (e) => {
      if (e.pointerType === 'touch') return
      this.clicks = e.buttons
    }, true)
    addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return
      const locked = this.locked
      const dx = locked ? lockedDelta(e.clientX, e.movementX, innerWidth) : e.movementX
      const dy = locked ? lockedDelta(e.clientY, e.movementY, innerHeight) : e.movementY
      const distance = Math.abs(dx) + Math.abs(dy)
      if (!distance) return
      if (distance > 2) this.moved = performance.now()
      if (distance > 3) this.use('keys')
      if (!this.wantLock || (!locked && e.buttons === 0) || distance > 500) return
      this.look(dx, dy)
    })
  }

  private use(d: Device): void {
    if (this.device === d) return
    this.rightTime = this.upTime = 0
    this.device = d
    // On a hybrid screen, pointer lock can redirect taps to the last mouse
    // position. Release it before showing any of the thumb controls.
    if (d === 'touch') {
      this.button = false
      this.unlock()
    }
    this.onDevice(d)
  }

  /** A key goes down. The buttons on a touch screen press keys as well. */
  press(code: string): void {
    this.keys.add(code)
    this.tapped.add(code)
  }
  release(code: string): void {
    this.keys.delete(code)
  }
  /** A phone can take a finger back before its first press has even been read. */
  cancelTouchUse(): void {
    this.release('TouchUse')
    this.tapped.delete('TouchUse')
    this.tapped.add('CancelUse')
  }
  look(dx: number, dy: number): void {
    this.dx += dx
    this.dy += dy
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas
  }
  /** Some browsers cannot. Dragging with the button held works without. */
  get canLock(): boolean {
    return 'requestPointerLock' in this.canvas
  }
  lock(): void {
    // nobody needs a mouse for a thumb
    if (this.device !== 'keys' || !this.canLock) return
    // refused when the browser thinks it is too soon after Esc; the next click asks again
    void Promise.resolve(this.canvas.requestPointerLock()).catch(() => undefined)
  }
  unlock(): void {
    if (this.locked) document.exitPointerLock()
  }

  /** Everything being pressed right now, by name. For showing, not for playing. */
  lit(): Set<string> {
    if (this.device === 'pad') {
      const { buttons = [], axes = [] } = currentPad() ?? {}, on = new Set(buttons.flatMap((b, i) => (b.pressed || b.value > 0.35 ? [`Pad${i}`] : [])))
      for (const [id, i] of [['StickL', 0], ['StickR', 2]] as const) if (Math.hypot(axes[i] ?? 0, axes[i + 1] ?? 0) > 0.3) on.add(id)
      return on
    }
    const on = new Set(this.keys)
    if (this.clicks & 1) on.add('MouseLeft')
    if (this.clicks & 2) on.add('MouseRight')
    if (!on.size && performance.now() - this.moved < 120) on.add('MouseMove')
    return on
  }

  /** Somebody is busy with a controller, or has only just let go. Keys and clicks report themselves, but these have to be looked at every time or a short tap is missed. */
  fiddling(): boolean {
    const pad = currentPad(), was = this.fiddled
    this.fiddled = pad !== null && (pad.buttons.some((b) => b.pressed || b.value > 0.35) || pad.axes.slice(0, 4).some((v) => Math.abs(v) > 0.16))
    return this.fiddled || was
  }

  /** Forget presses made in a menu. */
  flush(): void {
    this.rightTime = this.upTime = 0
    this.keys.clear()
    this.tapped.clear()
    this.stick.x = this.stick.y = this.stick.sprint = 0
    this.button = false
    this.dx = this.dy = 0
    currentPad()?.buttons.forEach((b, i) => { if (b.pressed) this.stale.add(i) })
  }

  /** Something hit something. `k` from 0 to 1. */
  rumble(k: number): void {
    if (!this.rumbles) return
    if (this.device === 'pad') void currentPad()?.vibrationActuator?.playEffect('dual-rumble', { duration: 90 + k * 260, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * 0.7) }).catch(() => undefined)
    else if (this.device === 'touch' && k > 0.35) navigator.vibrate?.(Math.round(12 + k * 40))
  }

  read(dt: number, driving = false, walking = false, elapsed = dt): Controls {
    const k = this.keys, hit = (...c: string[]): boolean => c.some((x) => this.tapped.has(x)), held = (...c: string[]): boolean => c.some((x) => k.has(x))
    const turn = 0.0022 * this.sensitivity
    // Independent aim and movement for keyboards and browsers without pointer lock.
    const look = (positive: string, negative: string) =>
      (Number(k.has(positive) || hit(positive)) - Number(k.has(negative) || hit(negative))) * dt * this.sensitivity
    const c: Controls = {
      device: this.device, elapsed,
      sprint: this.stick.sprint,
      x: clamp((held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0) + this.stick.x, -1, 1),
      y: clamp((held('KeyW', 'ArrowUp') ? 1 : 0) - (held('KeyS', 'ArrowDown') ? 1 : 0) + this.stick.y, -1, 1),
      movePressed: hit('KeyW', 'ArrowUp', 'KeyA', 'ArrowLeft', 'KeyS', 'ArrowDown', 'KeyD', 'ArrowRight'),
      lookX: this.dx * turn + look('KeyL', 'KeyJ') * Math.PI * 0.75,
      lookY: this.dy * turn + look('KeyK', 'KeyI') * Math.PI * 0.5,
      pull: this.button || held('Space', 'Pull'), grab: (!driving && !walking && this.button) || held('ShiftLeft', 'ShiftRight', 'Grab'),
      smack: walking && hit('KeyQ', 'MouseLeft'),
      wave: walking && hit('KeyH'),
      kick: walking && hit('KeyX'),
      lift: walking && hit('KeyG'),
      hook: walking && hit('KeyZ'),
      tune: driving && hit('KeyQ'),
      boost: driving && held('KeyN', 'Boost'),
      panel: (walking || driving) && hit('KeyB'),
      seat: driving ? ['Digit1', 'Digit2', 'Digit3', 'Digit4'].findIndex(d => hit(d)) : undefined,
      changeView: driving && hit('KeyV'),
      headlights: driving && hit('KeyH'),
      use: USE.find(code => this.tapped.has(code)), useHeld: USE.find(code => k.has(code)), useCancelled: hit('CancelUse'),
      flop: hit('Space'), jumpHeld: held('Space'), tantrum: hit('KeyF'), retry: hit('KeyR'), file: hit('Enter'), cancel: hit('MouseRight', 'KeyC'), pause: hit('Escape', 'KeyP'),
      stunt: ['Digit1', 'Digit2', 'Digit3', 'Digit4'].findIndex((d) => k.has(d)),
      tow: hit('KeyT'), map: hit('KeyM'), help: hit('Slash'),
    }
    if (driving && held('Gas')) c.y = 1
    this.tapped.clear()
    this.dx = this.dy = 0
    this.gamepad(c, dt, driving, walking)
    if (this.invert) c.lookY = -c.lookY
    return c
  }

  private gamepad(c: Controls, dt: number, driving: boolean, walking: boolean): void {
    const pad = currentPad()
    if (!pad) { this.rightTime = this.upTime = 0; return }
    pad.buttons.forEach((b, i) => { if (!b.pressed) this.stale.delete(i) })
    const axis = (i: number): number => pad.axes[i] ?? 0, down = (i: number): boolean => !this.stale.has(i) && ((pad.buttons[i]?.pressed ?? false) || (pad.buttons[i]?.value ?? 0) > 0.35)
    const tap = (i: number): boolean => {
      const now = down(i), was = this.pads.has(i)
      if (now) this.pads.add(i)
      else this.pads.delete(i)
      return now && !was
    }
    const pressed = pad.buttons.some((b) => b.pressed), far = Math.max(0, ...pad.axes.slice(0, 4).map(Math.abs))
    if (pressed || far > 0.35) this.use('pad')
    // nobody sends word of these. A page scrolls from here on
    if (pressed || far > 0.2) this.touched = performance.now()
    if (this.device !== 'pad') return
    c.device = 'pad'
    c.x = clamp(c.x + dead(axis(0)), -1, 1)
    c.y = clamp(c.y - dead(axis(1)), -1, 1)
    c.lookX += ease(axis(2)) * 2.6 * this.sensitivity * dt
    c.lookY += ease(axis(3)) * 2 * this.sensitivity * dt
    const right = tap(PAD.rb), left = tap(PAD.lb), view = tap(PAD.r3), lights = tap(PAD.l3), lift = tap(PAD.lt)
    const tune = tap(PAD.up)
    if (driving) {
      c.tune ||= tune
      c.boost ||= down(PAD.left)
      const trigger = (i: number): number => this.stale.has(i) ? 0 : (pad.buttons[i]?.value ?? 0)
      const throttle = trigger(PAD.rt) - trigger(PAD.lt)
      if (Math.abs(throttle) > 0.06) c.y = throttle
      c.pull ||= down(PAD.a)
      c.grab ||= down(PAD.lb)
      c.changeView ||= view
      c.headlights ||= lights
      c.tantrum ||= right
    } else {
      c.pull ||= down(PAD.rt) || down(PAD.a)
      c.grab ||= down(PAD.rt) || (!walking && down(PAD.lt))
      c.lift ||= walking && lift
      c.tantrum ||= right || (!walking && left)
      c.smack ||= walking && left
      c.wave ||= walking && lights
      c.kick ||= walking && view
    }
    c.flop = tap(PAD.a) || c.flop
    c.jumpHeld ||= down(PAD.a)
    if (tap(PAD.b)) { c.use = 'Pad1'; c.cancel = true }
    if (down(PAD.b)) c.useHeld = 'Pad1'
    c.retry = tap(PAD.y) || c.retry
    c.file = tap(PAD.x) || c.file
    c.pause = tap(PAD.start) || c.pause
    c.map = tap(PAD.view) || c.map
    // A tap equips the hook. Hold to keep all four poses on foot.
    if (walking && !down(PAD.up) && this.upTime > 0 && this.upTime < .23) c.hook = true
    this.upTime = walking && down(PAD.up) ? this.upTime + c.elapsed : 0
    if ((walking || driving) && !down(PAD.right) && this.rightTime > 0 && this.rightTime < .23) c.panel = true
    this.rightTime = (walking || driving) && down(PAD.right) ? this.rightTime + c.elapsed : 0
    for (const [i, b] of [PAD.up, PAD.right, PAD.down, PAD.left].entries()) {
      if (walking && (i === 0 && this.upTime < .23 || i === 1 && this.rightTime < .23)) continue
      if (down(b)) c.stunt = i
    }
  }
}
