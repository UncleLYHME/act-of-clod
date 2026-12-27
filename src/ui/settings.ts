import type { Settings } from '../core/save.ts'
import { h, replay, svg } from './dom.ts'
import type { LivePage } from './hold.ts'

export function toggle(label: string, get: boolean, change: (on: boolean) => void, pic?: SVGElement): HTMLElement {
  const i = h('input', { type: 'checkbox', role: 'switch', checked: get, 'aria-label': label })
  i.addEventListener('change', () => change(i.checked))
  return h('label', { class: 'lever' }, pic, h('span', {}, label), i)
}

export interface SettingsActions {
  /** Something was changed: use it from now on. */
  change(graphics?: boolean): void
  /** So that people can hear how loud it is. */
  try(what: 'loud' | 'click'): void
  buzz(): void
}

const INK = '#1c2444', PAPER = '#f6ecd2', SKIN = '#e3a27c'
const line = { fill: 'none', stroke: INK, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
const picture = (name: string, ...parts: SVGElement[]): SVGElement => svg('svg', { viewBox: '0 0 64 64', class: `gag ${name}`, 'aria-hidden': 'true' }, ...parts)
const face = (): SVGElement[] => [
  svg('circle', { cx: 32, cy: 34, r: 19, fill: SKIN, stroke: INK, 'stroke-width': 4 }), svg('path', { d: 'M14 30c0-16 36-20 37-1-8-7-28-7-37 1z', fill: '#6e3b1e', stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }),
  svg('circle', { cx: 25, cy: 33, r: 3, fill: INK }), svg('circle', { cx: 39, cy: 33, r: 3, fill: INK }), svg('path', { d: 'M23 43c5-5 13-5 18 0z', fill: '#6e3b1e', stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' })]
/** The same face, on better and better televisions. */
function television(q: Settings['quality']): SVGElement {
  const screen = { low: [svg('path', { d: 'M20 18h24v24H20z', fill: SKIN }), svg('path', { d: 'M20 18h24v8H20zM24 30h4v4h-4zM36 30h4v4h-4zM26 37h12v3H26z', fill: INK })], mid: [svg('path', { d: 'M26 16h12l7 7v12l-7 7H26l-7-7V23z', fill: SKIN }), svg('path', { d: 'M19 25l7-9h12l7 9zM25 29h4v4h-4zM35 29h4v4h-4zM27 37h10v2H27z', fill: INK })], high: [svg('circle', { cx: 32, cy: 29, r: 13, fill: SKIN }), svg('path', { d: 'M19 26c2-14 24-14 26 0-7-4-19-4-26 0z', fill: '#6e3b1e' }), svg('circle', { cx: 27, cy: 29, r: 2, fill: INK }), svg('circle', { cx: 37, cy: 29, r: 2, fill: INK }), svg('path', { d: 'M26 36q6-5 12 0z', fill: '#6e3b1e' }), svg('path', { d: 'M49 13l1.500 3.500L54 18l-3.500 1.500L49 23l-1.500-3.500L44 18l3.500-1.500z', fill: '#fff' })] }[q]
  return svg('svg', { viewBox: '0 0 64 56', 'aria-hidden': 'true' }, svg('path', { d: 'M22 2l10 8L42 2', ...line, 'stroke-width': 3 }), svg('rect', { x: 6, y: 9, width: 52, height: 40, rx: 8, fill: '#8fd0e6', stroke: INK, 'stroke-width': 4 }), ...screen, svg('path', { d: 'M16 50v4M48 50v4', ...line }))
}

/** An old radio with everything on it. Each control shows what it does while it is being moved. */
export function settingsPage(s: Settings, act: SettingsActions, done: HTMLElement, controls: HTMLElement, more: HTMLElement): LivePage {
  let t = 0, tune = 0, loud = 0
  const says = h('output', { class: 'reading', 'aria-live': 'polite' }, 'On the air'), needle = h('i', { class: 'needle' }), box = h('section', { class: 'radio', 'aria-label': 'Settings' })
  const cone = svg('g', { class: 'cone' }, svg('circle', { cx: 32, cy: 32, r: 21, fill: '#5b6796', stroke: INK, 'stroke-width': 4 }), svg('circle', { cx: 32, cy: 32, r: 9, fill: INK }))
  const note = svg('g', {}, svg('path', { d: 'M24 46V18l24-6v28', ...line, 'stroke-width': 5 }), svg('ellipse', { cx: 18, cy: 47, rx: 8, ry: 6, fill: INK }), svg('ellipse', { cx: 42, cy: 41, rx: 8, ry: 6, fill: INK }))
  const pupils = [17, 47].map((x) => svg('circle', { cx: x, cy: 32, r: 6.5, fill: INK }))
  const flip = svg('g', { class: 'flip' }, ...face()), shaker = svg('g', { class: 'shaker' }, svg('rect', { x: 20, y: 10, width: 24, height: 44, rx: 6, fill: PAPER, stroke: INK, 'stroke-width': 4 }), svg('path', { d: 'M28 46h8', ...line }), svg('path', { class: 'buzz', d: 'M11 22q-5 10 0 20M53 22q5 10 0 20', ...line }))
  const show = (text: string, k: number): void => {
    says.textContent = text
    tune = k
  }
  const again = (): void => replay(box, 'rattle')
  const fader = (label: string, pic: SVGElement, get: number, max: number, set: (v: number) => string): HTMLElement => {
    const i = h('input', { type: 'range', min: 0, max, step: 0.05, value: get, 'aria-label': label })
    const fill = (): void => { i.style.setProperty('--at', `${(Number(i.value) / max) * 100}%`) }
    i.addEventListener('input', () => {
      show(`${label} ${set(Number(i.value))}`, Number(i.value) / max)
      fill()
      act.change()
    })
    fill()
    return h('label', { class: 'fader' }, pic, h('span', {}, label), i)
  }
  const lever = (label: string, pic: SVGElement, get: boolean, set: (on: boolean) => string): HTMLElement =>
    toggle(label, get, on => {
      show(set(on), on ? 0.9 : 0.1)
      act.try('click')
      act.change()
    }, pic)
  const percent = (v: number): string => `${Math.round(v * 100)}%`
  const names = { low: 'Fast', mid: 'Medium', high: 'Best' } as const, blurb = { low: 'Fast. Hides it well.', mid: 'Medium. Like the steak.', high: 'Best. Every bruise in detail.' }
  const sets = (['low', 'mid', 'high'] as const).map((q) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(q === s.quality), 'data-quality': q }, television(q), names[q])
    b.addEventListener('click', () => {
      s.quality = q
      for (const [i, x] of sets.entries()) x.setAttribute('aria-pressed', String((['low', 'mid', 'high'] as const)[i] === q))
      show(blurb[q], { low: 0.15, mid: 0.5, high: 0.95 }[q])
      act.try('click')
      act.change(true)
    })
    return b
  })
  flip.classList.toggle('over', s.invert)
  shaker.classList.toggle('on', s.rumble)
  box.append(
    h('div', { class: 'mast', 'aria-hidden': true }, h('i')),
    h('div', { class: 'face' },
      h('header', {}, h('h2', {}, 'Settings'), h('div', { class: 'dial' }, needle, says)),
      h('div', { class: 'faders' },
        fader('Sound', picture('speaker', cone), s.volume, 1, (v) => { s.volume = v; loud = 0.18; return percent(v) }),
        fader('Music', picture('music', note), s.music, 1, (v) => { s.music = v; return percent(v) }),
        fader('Look speed', picture('eyes', ...[17, 47].map((x) => svg('circle', { cx: x, cy: 32, r: 15, fill: '#fffaf0', stroke: INK, 'stroke-width': 4 })), ...pupils), s.sensitivity, 3, (v) => { s.sensitivity = Math.max(0.2, v); return percent(s.sensitivity) })),
      h('div', { class: 'levers' },
        lever('Look upside down', picture('upside', flip), s.invert, (on) => { s.invert = on; flip.classList.toggle('over', on); return on ? 'Up is down' : 'Up is up' }),
        lever('Vibration', picture('vibration', shaker), s.rumble, (on) => { s.rumble = on; shaker.classList.toggle('on', on); if (on) { again(); queueMicrotask(act.buzz) } return on ? 'Brrrrrr' : 'Perfectly still' })),
      h('div', { class: 'sets', role: 'group', 'aria-label': 'Graphics' }, h('span', {}, 'Graphics'), h('div', {}, ...sets)),
      h('footer', { class: 'row' }, done, controls, more)))
  let at = 0.5
  return {
    node: box,
    tick(dt) {
      t += dt
      // one test sound when the fader has stopped, not one for every step
      if (loud > 0 && (loud -= dt) <= 0) act.try('loud')
      at += (tune - at) * Math.min(1, dt * 7)
      needle.style.left = `${8 + (at + Math.sin(t * 2.3) * 0.012) * 84}%`
      const beat = Math.abs(Math.sin(t * 7.85))
      cone.style.scale = String(0.82 + s.volume * (0.12 + beat * 0.2))
      note.style.translate = `0 ${(-beat * s.music * 9).toFixed(1)}px`
      note.style.opacity = String(s.music ? 1 : 0.35)
      for (const p of pupils) p.style.translate = `${(Math.sin(t * (0.6 + s.sensitivity * 3.4)) * 7.5).toFixed(2)}px 0`
    },
  }
}
