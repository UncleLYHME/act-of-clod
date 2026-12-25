import { h, svg } from './dom.ts'

const KEY = 'act-of-clod.upright'
const upright = matchMedia('(orientation: portrait) and (max-width: 599px)')
const known = (): boolean => { try { return localStorage.getItem(KEY) !== null } catch { return false } }
const remember = (): void => { try { localStorage.setItem(KEY, '1') } catch { /* then it asks again next time */ } }

/**
 * There is more town on a phone that lies on its side. Says so once, on the way into the first game, and gets
 * out of the way as soon as the phone is turned or its owner would rather not.
 */
export function turnFirst(parent: HTMLElement, go: () => void): void {
  if (!upright.matches || known()) return go()
  const INK = '#1c2444', stay = h('button', { type: 'button', class: 'btn' }, 'Stay upright')
  const box = h('div', { class: 'turn', role: 'dialog', 'aria-label': 'Turn your phone sideways' },
    svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, svg('g', { class: 'set' },
      svg('rect', { x: 27, y: 6, width: 46, height: 88, rx: 9, fill: '#f6ecd2', stroke: INK, 'stroke-width': 4 }), svg('rect', { x: 33, y: 14, width: 34, height: 72, rx: 3, fill: '#8fd0e6', stroke: INK, 'stroke-width': 3 }),
      svg('circle', { cx: 50, cy: 42, r: 8, fill: '#e3a27c', stroke: INK, 'stroke-width': 3 }), svg('path', { d: 'M50 50v15M50 54l-11 -6M50 54l11 -7M50 65l-7 11M50 65l8 10', fill: 'none', stroke: INK, 'stroke-width': 4, 'stroke-linecap': 'round' }))),
    h('strong', {}, 'Turn your phone sideways'), h('p', {}, 'You see more of the town, and of what you did to it.'), stay)
  const done = (): void => {
    // either way they have been told
    remember()
    upright.removeEventListener('change', done)
    box.remove()
    go()
  }
  stay.addEventListener('click', done)
  upright.addEventListener('change', done)
  parent.append(box)
  stay.focus({ preventScroll: true })
}
/** Some phones can be told. An iPhone cannot, so it is asked. */
export function layDown(): void {
  const o: { lock?: (how: 'landscape') => Promise<void> } = screen.orientation ?? {}
  o.lock?.('landscape').catch(() => undefined)
}
