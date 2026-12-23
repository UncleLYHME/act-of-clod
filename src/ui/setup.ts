import { outfitOf } from '../actor/outfits.ts'
import { money } from '../core/math.ts'
import type { Save, Setup } from '../core/save.ts'
import { MODES } from '../game/modes.ts'
import { TIME_IDS, TIMES, WEATHER, WEATHER_IDS } from '../rules/conditions.ts'
import type { PersonId } from '../rules/people.ts'
import { h } from './dom.ts'
import { icon, type IconName } from './icons.ts'

export interface SetupActions {
  start(): void
  back(): void
  goals(): void
  seat(id: PersonId): void
  /** Shown on the town behind at once. */
  change(s: Setup): void
}

interface Choice<T extends string> { id: T; name: string; note?: string; icon?: IconName }

/** The Play screen: what, who, when and in what weather. Everything starts as it was last time, so Start is one press away. */
export function setupPage(save: Save, act: SetupActions, start: HTMLElement): HTMLElement {
  const group = <T extends string>(title: string, kind: string, list: readonly Choice<T>[], now: () => T, pick: (id: T) => void, hint?: (id: T) => string): HTMLElement => {
    const note = h('p', { class: 'hint' }, hint?.(now()) ?? null)
    const buttons = list.map((c) => {
      const b = h('button', { type: 'button', class: 'choice', 'data-choice': c.id }, c.icon ? icon(c.icon) : null, h('strong', {}, c.name), c.note ? h('span', {}, c.note) : null)
      b.addEventListener('click', () => {
        pick(c.id)
        mark()
      })
      return b
    })
    const mark = (): void => {
      list.forEach((c, i) => buttons[i]?.setAttribute('aria-pressed', String(c.id === now())))
      if (hint) note.textContent = hint(now())
    }
    mark()
    return h('section', { class: `choices ${kind}`, role: 'group', 'aria-label': title }, h('h3', {}, title), h('div', {}, ...buttons), hint ? note : null)
  }
  const set = (s: Partial<Setup>): void => act.change({ ...save.setup, ...s })
  const goals = h('button', { type: 'button', class: 'btn quiet' }, 'Goals'), back = h('button', { type: 'button', class: 'btn quiet', 'data-back': true }, 'Back')
  goals.addEventListener('click', act.goals)
  back.addEventListener('click', act.back)
  return h('div', { class: 'setup-page' },
    h('h2', {}, 'Play'),
    group('Game', 'games', Object.values(MODES).map((m) => ({ id: m.id, name: m.name, note: `${m.pitch}${save.best[m.id] ? ` Best ${money(save.best[m.id] ?? 0)}.` : ''}` })), () => save.setup.mode, (mode) => set({ mode })),
    // with one person on the books there is nothing to ask
    save.hired.length > 1 && group('Who', 'who', save.hired.map((id) => ({ id, name: outfitOf(id).name })), () => save.outfit, act.seat),
    group('Time of day', 'icons', TIME_IDS.map((id) => ({ id, name: TIMES[id].name, icon: id })), () => save.setup.time, (time) => set({ time }), (id) => TIMES[id].text),
    group('Weather', 'icons', WEATHER_IDS.map((id) => ({ id, name: WEATHER[id].name, icon: id })), () => save.setup.weather, (weather) => set({ weather }), (id) => WEATHER[id].text),
    h('footer', { class: 'row' }, start, goals, back))
}
