import { money } from '../core/math.ts'
import { speedUnit } from '../core/speed.ts'
import { backup, canSave, previousSave, readBackup, refreshSave, replacedSave, replaceSave, saveStatus, type Save } from '../core/save.ts'
import { rankOf } from '../rules/career.ts'
import { button, h } from './dom.ts'
import { toggle } from './settings.ts'

const replaced = 'Save replaced in another tab. Download this copy before reloading.'
const temporary = 'Progress is temporary. Download a copy in Settings → More.'

/** Visible on the title screen even if the very first read was refused. */
export function storageWarning(parent: HTMLElement): void {
  const box = h('p', { class: 'storage-warning', role: 'alert', hidden: true })
  parent.append(box)
  saveStatus(state => {
    box.hidden = state === 'ready'
    box.textContent = state === 'replaced' ? replaced : temporary
    if (state === 'replaced') {
      // Another tab can import a career while this confirmation is open.
      const here = parent.querySelector<HTMLElement>('.saves [role="status"]')
      if (here) here.textContent = replaced
      for (const el of parent.querySelectorAll<HTMLElement>('.saves .confirm, .saves .import')) el.hidden = true
    }
  })
}

function download(save: Save): void {
  refreshSave(save)
  const blob = new Blob([backup(save)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = h('a', { href: url, download: `act-of-clod-rank-${rankOf(save.lifetime)}.json` })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

const summary = (s: Save): string => `Rank ${rankOf(s.lifetime)} · ${money(s.lifetime)} earned · ${s.flings} ${s.flings === 1 ? 'fling' : 'flings'}`

/** Backups are local files. Never swap out the career underneath an active game. */
function files(save: Save, atTitle: boolean): HTMLElement {
  const notice = h('p', { role: 'status' }, canSave() ? 'Progress saves in this browser.' : replacedSave() ? replaced : 'This browser can’t save your progress. Download a copy before leaving.')
  const ask = h('div', { class: 'confirm', hidden: true })
  const load = h('input', { type: 'file', hidden: true, accept: '.json,application/json' })
  const copy = button('Download save', () => download(save))
  const pick = button('Load save', () => { load.value = ''; load.click() }, { class: 'import' })
  const error = (text: string): void => {
    ask.hidden = true
    notice.className = 'problem'
    notice.textContent = text
  }
  const preview = (next: Save | null, undo = false): void => {
    if (!next) return error('That file isn’t an Act of Clod save. Your progress is unchanged.')
    refreshSave(save)
    if (replacedSave()) return error(replaced)
    const before = backup(save)
    const accept = button('Replace and reload', () => {
      const result = replaceSave(save, next, before)
      if (result === 'ok') location.reload()
      else if (result === 'changed') error('This career changed in another tab. Check your progress and try again.')
      else error('No room for both saves. Your current progress is unchanged.')
    })
    const cancel = button('Cancel', () => {
      ask.hidden = true
      notice.textContent = 'Progress saves in this browser.'
      pick.focus()
    })
    notice.className = ''
    notice.textContent = 'Replace your current career? You can undo the last import here.'
    ask.replaceChildren(h('p', {}, 'Current · ' + summary(save)), h('p', {}, (undo ? 'Previous · ' : 'From file · ') + summary(next)), h('div', { class: 'actions' }, cancel, accept))
    ask.hidden = false
    cancel.focus()
  }
  load.addEventListener('change', async () => {
    const file = load.files?.[0]
    if (!file) return
    ask.hidden = true
    notice.className = ''
    notice.textContent = 'Checking file…'
    if (file.size > 524288) return error('That file is too large to be a save.')
    try {
      const data = await file.text()
      if (file === load.files?.[0]) preview(readBackup(data))
    } catch { error('Couldn’t read that file. Choose another save.') }
  })
  const allow = atTitle && canSave()
  const undo = allow && previousSave() ? button('Undo import', () => preview(previousSave(), true), { class: 'quiet import' }) : null
  if (canSave() && !atTitle) notice.textContent = 'Progress saves here. Load a file from the main menu after the town is ready.'
  return h('div', { class: 'saves' }, h('h3', {}, 'Career'), notice, load, ask,
    h('div', { class: 'actions' }, copy, allow && pick, undo))
}

export function preferences(save: Save, atTitle: boolean, changed: () => void, back: HTMLElement): HTMLElement[] {
  const settings = save.settings
  const calm = settings.calm ?? matchMedia('(prefers-reduced-motion: reduce)').matches
  const units = [false, true].map(mph => {
    const choice = h('button', { type: 'button', 'aria-pressed': String(!!settings.mph === mph) }, speedUnit(mph))
    choice.addEventListener('click', () => {
      settings.mph = mph
      for (const unit of units) unit.setAttribute('aria-pressed', String(unit === choice))
      changed()
    })
    return choice
  })
  const switches = h('div', { class: 'levers' },
    toggle('Calm camera', calm, on => { settings.calm = on; changed() }),
    toggle('Control hints', settings.hints, on => { settings.hints = on; changed() }),
    toggle('Record replays', settings.replay, on => { settings.replay = on; changed() }),
    toggle('Adaptive graphics', settings.adaptive ?? true, on => { settings.adaptive = on; changed() }))
  const row = h('div', { class: 'row' }, back)
  if (document.fullscreenEnabled) {
    const full = button('', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      } catch { full.textContent = 'Full screen unavailable' }
    })
    full.append(h('span', { class: 'expand' }, 'Full screen'), h('span', { class: 'shrink' }, 'Exit full screen'))
    row.append(full)
  }
  return [h('h2', {}, 'More settings'),
    h('div', { class: 'sets', role: 'group', 'aria-label': 'Speed' }, h('span', {}, 'Speed'), h('div', {}, ...units)),
    switches,
    h('p', {}, 'Calm camera reduces shake, blur and flashes. Adaptive graphics lowers detail if play slows down.'),
    files(save, atTitle), row]
}
