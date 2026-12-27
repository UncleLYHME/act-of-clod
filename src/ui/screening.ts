import type { Replay } from '../game/replay.ts'
import { h } from './dom.ts'
import type { LivePage } from './hold.ts'

/** Scrubbing stops the film on an exact picture, including with keyboard arrows. */
export function screening(film: Replay, back: HTMLElement): LivePage {
  const last = film.frames.length - 1
  const window = h('div', { class: 'film', role: 'img', 'aria-label': 'Replay of the hardest knock' })
  const first = film.frames[0]
  if (first) window.style.setProperty('--aspect', String(first.w / first.h))
  const scrub = h('input', { type: 'range', 'aria-label': 'Replay frame', min: 0, max: last, step: 1, value: 0 })
  const toggle = h('button', { class: 'btn', type: 'button' }, 'Pause')
  const speed = h('button', { class: 'btn', type: 'button', 'aria-label': 'Slow motion', 'aria-pressed': 'false' }, '½ speed')
  let playing = true, slow = false, time = 0
  film.index = 0
  film.screen = window
  const play = (on: boolean): void => {
    playing = on
    toggle.textContent = on ? 'Pause' : 'Play'
  }
  toggle.onclick = () => play(!playing)
  speed.onclick = () => { slow = !slow; speed.setAttribute('aria-pressed', String(slow)) }
  scrub.oninput = () => {
    play(false)
    film.index = time = Number(scrub.value)
  }
  return {
    node: h('section', { class: 'projection', 'aria-label': 'Replay' }, window, scrub, h('div', { class: 'row' }, toggle, speed, back)),
    tick(dt) {
      if (!playing) return
      time = (time + dt * film.fps * (slow ? 0.5 : 1)) % (last + 1)
      const next = Math.floor(time + 1e-8) % (last + 1)
      if (next !== film.index) scrub.value = String(film.index = next)
    },
    gone() { film.screen = null },
  }
}
