import { currentPad, isPlayStation, type Device } from '../core/input.ts'
import { drawKeyboard, drawPad, drawPhones, type Tone } from './devices.ts'
import { h } from './dom.ts'
import type { LivePage } from './hold.ts'

/** What it does, what to press for it, and which parts of the drawing that is. */
type Row = readonly [does: string, press: string, ids: readonly string[], tone: Tone]
interface Sheet { sling: readonly Row[]; air: readonly Row[]; foot: readonly Row[]; hook: readonly Row[]; always: readonly Row[] }

const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], WASD = ['KeyW', 'KeyA', 'KeyS', 'KeyD', ...ARROWS], CROSS = ['Pad12', 'Pad13', 'Pad14', 'Pad15']
const LOOK = ['MouseMove', 'KeyI', 'KeyJ', 'KeyK', 'KeyL']
const PANEL = 'Car doors, hood or trunk'
const CAR = 'Enter, exit or steal'
const USE = 'Doors, mower, fuel, push'
const POUR = 'Start or stop pouring'
const LIGHT = 'Light a fuel trail'
const KEYS: Sheet = {
  hook: [['Equip or stow', 'Z', ['KeyZ'], 'act'], ['Pull or release', 'Q / Left click', ['KeyQ', 'MouseLeft'], 'act'],
    ['Pin, then link', 'E / Right click', ['KeyE', 'KeyC', 'MouseRight'], 'act'], ['Swing or reel', 'E while attached', ['KeyE', 'KeyC', 'MouseRight'], 'move'],
    ['Jump off', 'Space', ['Space'], 'move'], ['Cut last tether', 'X', ['KeyX'], 'bang']],
  sling: [['Aim', 'Mouse / WASD', [...LOOK, ...WASD], 'move'], ['Hold to fling', 'Left click / Space', ['MouseLeft', 'Space'], 'act'], ['Think again', 'Right click / C', ['MouseRight', 'KeyC'], 'menu'], ['Get off and walk', 'E', ['KeyE'], 'act']],
  air: [['Steer', 'W A S D', WASD, 'move'], ['Look round', 'Mouse / IJKL', LOOK, 'move'], ['Flop', 'Space', ['Space'], 'act'], ['Hold to grab', 'Shift / Left click', ['ShiftLeft', 'ShiftRight', 'MouseLeft'], 'act'], ['Strike a pose', '1 2 3 4', ['Digit1', 'Digit2', 'Digit3', 'Digit4'], 'act'], ['Tantrum', 'F', ['KeyF'], 'bang'], ['Finish now', 'Enter', ['Enter'], 'menu']],
  foot: [[USE, 'E / C / Right click', ['KeyE', 'KeyC', 'MouseRight'], 'act'],
    [POUR, 'Q / Left click', ['KeyQ', 'MouseLeft'], 'act'], [LIGHT, 'X', ['KeyX'], 'bang'],
    [PANEL, 'B', ['KeyB'], 'act'],
    ['Tune at Clod Customs', 'Q', ['KeyQ'], 'act'], ['Nitrous boost', 'Hold N', ['KeyN'], 'bang'],
    ['Change seat when stopped', 'B or 1 2 3 4', ['KeyB', 'Digit1', 'Digit2', 'Digit3', 'Digit4'], 'act'],
    [CAR, 'Hold E or tap twice', ['KeyE', 'KeyC', 'MouseRight'], 'act'], ['Smack or throw', 'Q / Left click', ['KeyQ', 'MouseLeft'], 'bang'],
    ['Pick up or set down', 'G', ['KeyG'], 'act'],
    ['Wave', 'H', ['KeyH'], 'act'], ['Kick', 'X', ['KeyX'], 'bang'], ['Walk or drive', 'W A S D', WASD, 'move'], ['Look round', 'Mouse / IJKL', LOOK, 'move'], ['Run or look back', 'Hold Shift', ['ShiftLeft', 'ShiftRight'], 'act'], ['Jump or brake', 'Space', ['Space'], 'act'],
    ['Flip in midair', 'Space again', ['Space'], 'act'], ['Backflip', 'S + Space in air', ['Space'], 'act'],
    ['Strike a pose', '1 2 3 4', ['Digit1', 'Digit2', 'Digit3', 'Digit4'], 'act'], ['Dive or sound horn', 'F', ['KeyF'], 'bang'], ['Switch driving view', 'V', ['KeyV'], 'move'], ['Headlights', 'H', ['KeyH'], 'act'], ['Street map', 'M', ['KeyM'], 'menu'], ['Call a tow', 'T', ['KeyT'], 'act'], ['Back to the sling', 'Enter', ['Enter'], 'menu']],
  always: [['Start again or end fling', 'R', ['KeyR'], 'menu'], ['Pause', 'Esc or P', ['Escape', 'KeyP'], 'menu'], ['Show controls', '? or /', ['Slash'], 'menu']],
}
const padSheet = (ps: boolean): Sheet => {
  const n = (xbox: string, sony: string): string => (ps ? sony : xbox)
  return {
    hook: [['Equip or stow', 'Tap D-pad ↑', ['Pad12'], 'act'], ['Pull or release', n('LB', 'L1'), ['Pad4'], 'act'],
      ['Pin, then link', n('B', '○'), ['Pad1'], 'act'], ['Swing or reel', n('B on line', '○ on line'), ['Pad1'], 'move'],
      ['Jump off', n('A', '✕'), ['Pad0'], 'move'], ['Cut last tether', n('Click RS', 'R3'), ['Pad11'], 'bang']],
    sling: [['Aim', 'Either stick', ['StickL', 'StickR'], 'move'], ['Pull back, let go to fling', `Hold ${n('RT or A', 'R2 or ✕')}`, ['Pad7', 'Pad0'], 'act'], ['Think again', n('B', '○'), ['Pad1'], 'menu'], ['Get off and walk', n('X', '□'), ['Pad2'], 'menu']],
    air: [['Steer', 'Left stick', ['StickL'], 'move'], ['Look round', 'Right stick', ['StickR'], 'move'], ['Flop', n('A', '✕'), ['Pad0'], 'act'], ['Grab and hang on', `Hold ${n('RT or LT', 'R2 or L2')}`, ['Pad7', 'Pad6'], 'act'], ['Strike a pose', 'D-pad', CROSS, 'act'], ['Tantrum', n('RB or LB', 'R1 or L1'), ['Pad5', 'Pad4'], 'bang'], ['Finish now', n('X', '□'), ['Pad2'], 'menu']],
    foot: [[USE, n('B', '○'), ['Pad1'], 'act'],
      [POUR, n('LB', 'L1'), ['Pad4'], 'act'], [LIGHT, n('Click RS', 'R3'), ['Pad11'], 'bang'],
      ['Tune at Clod Customs', 'D-pad ↑', ['Pad12'], 'act'], ['Nitrous boost', 'Hold D-pad ←', ['Pad14'], 'bang'],
      [PANEL, 'Tap D-pad →', ['Pad15'], 'act'], ['Change seat when stopped', 'Tap D-pad →', ['Pad15'], 'act'],
      [CAR, `Hold ${n('B', '○')} or tap twice`, ['Pad1'], 'act'], ['Walk or steer', 'Left stick', ['StickL'], 'move'], ['Look round', 'Right stick', ['StickR'], 'move'], ['Run or drive', n('RT', 'R2'), ['Pad7'], 'act'],
      ['Pick up or set down', n('LT', 'L2'), ['Pad6'], 'act'], ['Reverse', n('LT', 'L2'), ['Pad6'], 'move'],
      ['Smack or throw', n('LB', 'L1'), ['Pad4'], 'bang'], ['Look back', n('LB', 'L1'), ['Pad4'], 'move'],
      ['Wave', n('Click LS', 'L3'), ['Pad10'], 'act'], ['Kick', n('Click RS', 'R3'), ['Pad11'], 'bang'], ['Jump or brake', n('A', '✕'), ['Pad0'], 'act'],
      ['Flip in midair', `${n('A', '✕')} again`, ['Pad0'], 'act'], ['Backflip', `Stick ↓ + ${n('A', '✕')}`, ['Pad0'], 'act'],
      ['Strike a pose', 'D-pad', CROSS, 'act'], ['Dive or sound horn', n('RB', 'R1'), ['Pad5'], 'bang'], ['Switch driving view', n('Click RS', 'R3'), ['Pad11'], 'move'], ['Headlights', n('Click LS', 'L3'), ['Pad10'], 'act'], ['Street map', n('View', 'Share'), ['Pad8'], 'menu'], ['Back to the sling', n('X', '□'), ['Pad2'], 'menu']],
    always: [['Start again or end fling', n('Y', '△'), ['Pad3'], 'menu'], ['Pause', n('Menu', 'Options'), ['Pad9'], 'menu']],
  }
}
const TOUCH: Sheet = {
  hook: [['Equip or stow', 'Hook / Stow', ['Hook'], 'act'], ['Pull or release', 'Pull / Release', ['Smack'], 'act'],
    ['Join two things', 'Pin, then Link', ['Grab'], 'act'], ['On the line', 'Swing / Reel', ['Grab'], 'move'],
    ['Jump off', 'Jump', ['Flop'], 'move'], ['Cut last tether', 'Cut', ['Kick'], 'bang']],
  sling: [['Aim', 'Drag anywhere', ['Drag'], 'move'], ['Pull back, let go to fling', 'Hold Pull', ['Pull'], 'act'], ['Change your mind', 'Think again', ['Cancel'], 'menu'], ['Get off and walk', 'Get off', ['Finish'], 'menu']],
  air: [['Steer', 'Left thumb', ['Stick'], 'move'], ['Look round', 'Right thumb', ['Look'], 'move'], ['Flop', 'Flop', ['Flop'], 'act'], ['Grab and hang on', 'Hold Grab', ['Grab'], 'act'], ['Strike a pose', 'Pose', ['Pose'], 'act'], ['Tantrum', 'Tantrum', ['Rage'], 'bang'], ['Finish now', 'Finish', ['Finish'], 'menu']],
  foot: [[USE, 'Tap the action', ['Grab'], 'act'], [CAR, 'Hold or tap twice', ['Exit'], 'act'], ['Smack or switch view', 'Smack / View', ['Smack'], 'bang'],
    ['Tune at Clod Customs', 'Tune', ['Tow'], 'act'], ['Nitrous boost', 'Hold Boost', ['Boost'], 'bang'],
    [PANEL, 'Open / Close', ['Pose'], 'act'], ['Change seat when stopped', 'Seat', ['Pose'], 'act'],
    [POUR, 'Pour / Stop', ['Smack'], 'act'], [LIGHT, 'Light', ['Kick'], 'bang'],
    ['Pick up or set down', 'Pick up / Set down', ['Pose'], 'act'], ['Throw while carrying', 'Throw', ['Smack'], 'bang'],
    ['Wave to someone', 'Wave', ['Wave'], 'act'], ['Kick', 'Kick', ['Kick'], 'bang'], ['Walk. Push further to run', 'Left thumb', ['Stick'], 'move'],
    ['Steer or reverse', 'Drag sideways or down', ['Steer'], 'move'], ['Accelerate', 'Hold Gas', ['Gas'], 'act'], ['Look round', 'Right thumb', ['Look'], 'move'], ['Jump or brake', 'Jump / Brake', ['Flop', 'Brake'], 'act'],
    ['Flip in midair', 'Tap Flip after Jump', ['Flop'], 'act'], ['Backflip', 'Stick ↓ + Flip', ['Flop'], 'act'],
    ['Pose or look back', 'Pose / Rear', ['Pose'], 'act'], ['Dive or sound horn', 'Dive / Horn', ['Rage'], 'bang'], ['Headlights', 'Lights', ['Lights'], 'act'], ['Recover a wreck', 'Call a tow', ['Tow'], 'menu'], ['Street or floor map', 'Tap the map', ['Map'], 'menu'], ['Back to the sling', 'Sling', ['Finish'], 'menu']],
  always: [['Pause, or start again', 'II', ['Pause'], 'menu']],
}
const DEVICES: readonly (readonly [Device, string])[] = [['keys', 'Keyboard and mouse'], ['pad', 'Controller'], ['touch', 'Touch']]
const WHEN = { sling: 'On the sling', air: 'In the air', foot: 'On foot and driving', hook: 'Grappling hook', always: 'Any time' } as const
type When = keyof typeof WHEN
const ORDER = ['sling', 'air', 'foot', 'hook', 'always'] as const satisfies readonly When[]
interface Use { row: Row; when: When; li: HTMLElement }
const TRY: Record<Device, string> = { keys: 'Press any key. It lights up and says what it does.', pad: 'Press anything on your controller. It lights up and says what it does. B goes back.', touch: 'Tap a button in the picture to see what it does.' }

/** Whatever is in your hands, drawn, with the buttons that matter in colour. They light up when pressed. */
export function controlsPage(device: Device, back: HTMLButtonElement, pick: () => void): LivePage {
  let shown = device, holding = device, sony = isPlayStation(), quiet = 0, was = '', picture: Element | null = null, rows: Use[] = []
  /** What the mouse is resting on: a line of the list, or a button in the picture. */
  let over: { ids: ReadonlySet<string>; use: Use | null } | null = null
  const says = h('p', { class: 'says', 'aria-live': 'polite' }), stage = h('div', { class: 'stage' }), lists = h('div', { class: 'uses' })
  const tabs = DEVICES.map(([id, name]) => {
    const b = h('button', { type: 'button' }, name)
    b.addEventListener('click', () => { if (id !== shown) { pick(); show(id) } })
    return b
  })
  /** Light these in the picture, and every line that uses them, or only the one. */
  const light = (ids: ReadonlySet<string>, only: Use | null = null): void => {
    for (const p of picture?.querySelectorAll('[data-in]') ?? []) {
      const key = p.getAttribute('data-in') ?? ''
      p.classList.toggle('lit', ids.has(key) || (key === 'StickR' && ids.has('Pad11')) || (key === 'StickL' && ids.has('Pad10')))
    }
    for (const r of rows) r.li.classList.toggle('lit', only ? r === only : r.row[2].some((id) => id !== 'MouseMove' && ids.has(id)))
  }
  const action = (row: Row): string => row[0] === CAR
    ? 'hold to enter, exit or steal a car' : row[0] === 'Flip in midair' ? 'tap again to flip in midair'
    : row[0] === 'Backflip' ? 'hold back for a backflip' : row[0].toLowerCase()
  /** What these do, in words. */
  const explain = (ids: ReadonlySet<string>): string => {
    const found = rows.filter((r) => r.row[2].some((id) => ids.has(id)))
    if (found.length) return ORDER.map((w) => [w, found.filter((r) => r.when === w).map((r) => action(r.row)).join(' and ')] as const).filter(([, does]) => does).map(([w, does]) => `${WHEN[w]}: ${does}.`).join(' ')
    const name = [...ids][0]?.replace(/^(Key|Digit|Pad)/, '') ?? ''
    return shown === 'keys' && name ? `${name} does nothing. It never has.` : 'That one does nothing. It never has.'
  }
  /** Nothing pressed: back to whatever is being pointed at. */
  const rest = (): void => {
    light(over?.ids ?? new Set(), over?.use)
    if (over) says.textContent = over.use ? `${WHEN[over.use.when]}: ${action(over.use.row)}.` : explain(over.ids)
  }
  const point = (at: typeof over): void => {
    over = at
    rest()
    if (!at) says.textContent = hint()
  }
  const hint = (): string => (shown === 'pad' && sony ? TRY.pad.replace('B goes', '○ goes') : TRY[shown])
  const show = (d: Device): void => {
    shown = d
    over = null
    const sheet = d === 'keys' ? KEYS : d === 'pad' ? padSheet(sony) : TOUCH
    // the first use of a button decides its colour
    const tones = new Map<string, Tone>()
    for (const [, , ids, tone] of ORDER.flatMap((w) => sheet[w])) for (const id of ids) if (!tones.has(id)) tones.set(id, tone)
    picture = d === 'keys' ? drawKeyboard(tones) : d === 'pad' ? drawPad(tones, sony) : drawPhones(tones)
    stage.replaceChildren(picture)
    rows = []
    lists.replaceChildren(...ORDER.map((when) => h('section', { class: when }, h('h3', {}, WHEN[when]), h('ul', {}, ...sheet[when].map((row) => {
      const li = h('li', { class: row[3] }, h('span', {}, row[0]), h('b', {}, row[1]))
      const use: Use = { row, when, li }
      rows.push(use)
      li.addEventListener('pointerenter', () => point({ ids: new Set(row[2]), use }))
      li.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'touch') return point(null)
        // a finger has gone as soon as it has tapped; leave time to look
        over = null
        quiet = 1.2
      })
      return li
    })))))
    tabs.forEach((t, i) => t.setAttribute('aria-pressed', String(DEVICES[i]?.[0] === d)))
    says.textContent = hint()
    was = ''
    const tab = tabs[DEVICES.findIndex(([id]) => id === d)]
    tab?.setAttribute('data-focus', '')
    tab?.focus({ preventScroll: true })
  }
  stage.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return
    const id = e.target instanceof Element ? e.target.closest('[data-in]')?.getAttribute('data-in') : null
    if (id && rows.some((r) => r.row[2].includes(id))) point({ ids: new Set([id]), use: null })
    else if (over) point(null)
  })
  stage.addEventListener('pointerleave', () => { if (over) point(null) })
  // a finger, or a mouse, on the picture itself
  stage.addEventListener('pointerdown', (e) => {
    const id = e.target instanceof Element ? e.target.closest('[data-in]')?.getAttribute('data-in') : null
    if (!id) return
    light(new Set([id]))
    says.textContent = explain(new Set([id]))
    quiet = 1.2
  })
  show(device)
  const header = h('header', {}, back, h('h2', {}, 'Controls'), h('div', { class: 'device-tabs', role: 'group', 'aria-label': 'Show the controls for' }, ...tabs))
  return {
    node: h('div', { class: 'controls' }, h('div', { class: 'manual-pages' }, header, stage, lists), says),
    tick(dt, input) {
      // picked up something else: show that instead
      const ps = isPlayStation()
      if (input.device !== holding || (ps !== sony && shown === 'pad')) {
        holding = input.device
        sony = ps
        show(holding)
      }
      const ids = input.lit()
      // a mouse that is pointing at something here is not being tried out
      if (over) for (const id of ['MouseMove', 'MouseLeft', 'MouseRight']) ids.delete(id)
      const key = [...ids].join(' ')
      if (shown === 'pad') {
        const { axes = [] } = currentPad() ?? {}
        for (const [id, i] of [['StickL', 0], ['StickR', 2]] as const) picture?.querySelector(`[data-in=${id}]`)?.setAttribute('transform', `translate(${((axes[i] ?? 0) * 12).toFixed(1)} ${((axes[i + 1] ?? 0) * 12).toFixed(1)})`)
      }
      if (shown !== holding || shown === 'touch') {
        if (quiet > 0 && (quiet -= dt) <= 0) rest()
        return
      }
      if (key !== was && (key || quiet <= 0)) {
        if (key) light(ids)
        else rest()
        // moving the mouse to read the page is not a question
        if (ids.size && key !== 'MouseMove') {
          says.textContent = explain(ids)
          quiet = 0.25
        }
        was = key
      }
      quiet = Math.max(0, quiet - dt)
    },
  }
}
