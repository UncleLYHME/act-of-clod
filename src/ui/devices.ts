import { h, svg } from './dom.ts'

/** What a button is for, which is also its colour. */
export type Tone = 'move' | 'act' | 'bang' | 'menu'
/** Colour of each input that does something. */
export type Tones = ReadonlyMap<string, Tone>

const label = (x: number, y: number, text: string, size = 15): SVGElement => {
  const t = svg('text', { x, y, 'font-size': size })
  t.textContent = text
  return t
}
/** One thing that can be pressed. It finds out for itself whether it does anything. */
const part = (tones: Tones, id: string, ...shapes: SVGElement[]): SVGElement => svg('g', { class: `part ${tones.get(id) ?? 'dull'}`, 'data-in': id }, ...shapes)
const box = (x: number, y: number, width: number, height: number, rx = 7): SVGElement => svg('rect', { x, y, width, height, rx })

type Key = readonly [code: string, label: string, width?: number]
const letters = (row: string): Key[] => [...row].map((c) => [`Key${c}`, c])
const ROWS: readonly (readonly Key[])[] = [
  [['Escape', 'Esc', 1.3], ...[...'1234567890'].map((d): Key => [`Digit${d}`, d]), ['Minus', '-'], ['Equal', '='], ['Backspace', '⌫', 1.7]],
  [['Tab', 'Tab', 1.6], ...letters('QWERTYUIOP'), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.4]],
  [['CapsLock', 'Caps', 1.9], ...letters('ASDFGHJKL'), ['Semicolon', ';'], ['Quote', '\''], ['Enter', 'Enter', 2.1]],
  [['ShiftLeft', 'Shift', 2.4], ...letters('ZXCVBNM'), ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift', 2.6]],
  [['ControlLeft', 'Ctrl', 1.5], ['AltLeft', 'Alt', 1.4], ['Space', 'Space', 6], ['AltRight', 'Alt', 1.3], ['ControlRight', 'Ctrl', 1.3]],
]
const UNIT = 42, GAP = 4

/** A keyboard, and the mouse next to it. */
export function drawKeyboard(tones: Tones): SVGElement {
  const keys: SVGElement[] = []
  ROWS.forEach((row, r) => {
    let x = 14
    for (const [code, text, wide = 1] of row) {
      const w = wide * UNIT - GAP
      keys.push(part(tones, code, box(x, 14 + r * UNIT, w, UNIT - GAP), label(x + w / 2, 14 + r * UNIT + 25, text, text.length > 1 ? 13 : 17)))
      x += wide * UNIT
    }
  })
  const y = 14 + 4 * UNIT, small = (UNIT - GAP - 2) / 2
  for (const [code, text, x, dy, tall] of [['ArrowLeft', '←', 505, 0, 1], ['ArrowUp', '↑', 547, 0, 0], ['ArrowDown', '↓', 547, 1, 0], ['ArrowRight', '→', 589, 0, 1]] as const) keys.push(part(tones, code, box(x, y + dy * (small + 2), 38, tall ? UNIT - GAP : small, 5), label(x + 19, y + dy * (small + 2) + (tall ? 25 : 14), text, 15)))
  return svg('svg', { viewBox: '0 0 820 234', class: 'device', role: 'img', 'aria-label': 'Keyboard and mouse' },
    svg('rect', { class: 'case', x: 4, y: 4, width: 650, height: 226, rx: 14 }), ...keys,
    svg('path', { class: 'wire', d: 'M738 40c0-24 26-10 26-36' }),
    part(tones, 'MouseMove', svg('path', { d: 'M682 112h112v38c0 44-24 70-56 70s-56-26-56-70z' }), label(738, 172, 'Move', 16)),
    part(tones, 'MouseLeft', svg('path', { d: 'M682 108V92c0-34 22-52 53-52v68z' }), label(709, 86, 'Left', 13)),
    part(tones, 'MouseRight', svg('path', { d: 'M794 108V92c0-34-22-52-53-52v68z' }), label(770, 86, 'Right', 13)),
    svg('rect', { class: 'wheel', x: 731, y: 58, width: 14, height: 30, rx: 7 }))
}

const cross = (x: number, y: number, a: number, r: number): string => `M${x - a} ${y - r}h${a * 2}v${r - a}L${x} ${y}L${x - a} ${y - a}z`
/** A controller, with the letters or the shapes on it, whichever this one has. */
export function drawPad(tones: Tones, ps: boolean): SVGElement {
  const round = (id: string, x: number, y: number, r: number, text: string, size = 17): SVGElement => part(tones, id, svg('circle', { cx: x, cy: y, r }), label(x, y + size * 0.36, text, size))
  const stick = (id: string, x: number, y: number, text: string): SVGElement => svg('g', {}, svg('circle', { class: 'well', cx: x, cy: y, r: 37 }), round(id, x, y, 26, text, 14))
  // the left stick and the cross swap places between makers
  const [low, high] = [[218, 206], [146, 136]] as const, [sx, sy] = ps ? low : high, [dx, dy] = ps ? high : low
  const cap = ps ? { a: '✕', b: '○', x: '□', y: '△', lt: 'L2', rt: 'R2', lb: 'L1', rb: 'R1', start: 'Options' } : { a: 'A', b: 'B', x: 'X', y: 'Y', lt: 'LT', rt: 'RT', lb: 'LB', rb: 'RB', start: 'Menu' }
  const way = (i: number, turn: number): SVGElement => part(tones, `Pad${i}`, svg('path', { d: cross(dx, dy, 13, 38), transform: `rotate(${turn} ${dx} ${dy})` }))
  return svg('svg', { viewBox: '30 0 540 340', class: 'device pad', role: 'img', 'aria-label': 'Controller' },
    part(tones, 'Pad6', svg('path', { d: 'M108 44c0-28 20-42 48-42s44 12 44 42z' }), label(154, 31, cap.lt)), part(tones, 'Pad7', svg('path', { d: 'M400 44c0-30 16-42 44-42s48 14 48 42z' }), label(446, 31, cap.rt)),
    part(tones, 'Pad4', svg('path', { d: 'M84 92c2-36 30-48 70-48h56c10 0 14 6 14 16v32z' }), label(156, 65, cap.lb)), part(tones, 'Pad5', svg('path', { d: 'M516 92c-2-36-30-48-70-48h-56c-10 0-14 6-14 16v32z' }), label(444, 65, cap.rb)),
    svg('path', { class: 'case', d: 'M146 76c40-10 78 2 96 2h116c18 0 56-12 96-2 48 12 72 74 86 130 14 58 20 118-22 124-38 6-58-44-86-72-12-12-28-16-46-16H214c-18 0-34 4-46 16-28 28-48 78-86 72-42-6-36-66-22-124 14-56 38-118 86-130z' }),
    stick('StickL', sx, sy, 'L'), stick('StickR', 382, 206, 'R'),
    way(12, 0), way(15, 90), way(13, 180), way(14, 270),
    round('Pad3', 452, 108, 18, cap.y), round('Pad2', 419, 140, 18, cap.x), round('Pad1', 485, 140, 18, cap.b), round('Pad0', 452, 172, 18, cap.a),
    part(tones, 'Pad8', box(238, 112, 40, 20, 10)), part(tones, 'Pad9', box(312, 108, ps ? 76 : 62, 26, 13), label(ps ? 350 : 343, 126, cap.start, 14)))
}

/** The same positions as the touch controls with the phone on its side. */
export function drawPhones(tones: Tones): HTMLElement {
  const thumb = (id: string, x: number, y: number, r: number, text: string, size = 14): SVGElement => part(tones, id, svg('circle', { cx: x, cy: y, r }), ...text.split('|').map((t, i, all) => label(x, y + size * 0.36 + (i - (all.length - 1) / 2) * size, t, size)))
  const phone = (title: string, ...inside: SVGElement[]): SVGElement =>
    svg('svg', { viewBox: '0 0 392 240', class: 'device', role: 'img', 'aria-label': title + ' touch controls' },
      label(196, 18, title, 17), svg('rect', { class: 'case', x: 4, y: 28, width: 384, height: 208, rx: 24 }), svg('rect', { class: 'screen', x: 22, y: 40, width: 348, height: 184, rx: 10 }), ...inside)
  const swipe = (id: string, x: number, y: number, text: string): SVGElement => part(tones, id, svg('path', { class: 'swipe', d: `M${x - 34} ${y}h68M${x - 24} ${y - 10}l-12 10 12 10M${x + 24} ${y - 10}l12 10-12 10` }), label(x, y + 30, text, 14))
  const button = (id: string, text: string, x: number, y: number, w: number, height = 31): SVGElement =>
    part(tones, id, box(x, y, w, height), label(x + w / 2, y + height / 2 + 4, text, 12))
  const navigation = () => [
    button('Finish', 'Sling', 221, 50, 46), button('Pause', 'II', 272, 50, 31),
    part(tones, 'Map', box(309, 49, 50, 43, 9), label(334, 76, 'Map', 15)),
  ]
  return h('div', { class: 'phones' },
    phone('On the sling', swipe('Drag', 110, 120, 'Drag to aim'), thumb('Pull', 312, 168, 42, 'Pull', 21), thumb('Cancel', 234, 182, 26, 'Think|again', 12), thumb('Pause', 346, 64, 15, 'II', 12)),
    phone('On foot', ...navigation(), thumb('Stick', 84, 160, 36, 'Move'), swipe('Look', 157, 89, 'Drag to look'),
      thumb('Flop', 328, 193, 25, 'Jump', 14), thumb('Grab', 264, 191, 23, 'Open', 12), thumb('Pose', 212, 192, 22, 'Pick|up', 11),
      thumb('Wave', 328, 112, 16, 'Wave', 10), thumb('Kick', 212, 143, 21, 'Kick', 12),
      thumb('Hook', 264, 102, 18, 'Hook', 11),
      thumb('Rage', 264, 143, 21, 'Dive', 12), thumb('Smack', 328, 148, 16, 'Smack', 9)),
    phone('At the wheel', ...navigation(), thumb('Steer', 77, 147, 36, 'Steer'), label(77, 207, 'Speed', 14),
      button('Tow', 'Call a tow', 37, 50, 78), button('Pose', 'Rear', 122, 50, 42), button('Smack', 'View', 170, 50, 44),
      button('Exit', 'Exit', 218, 181, 44), button('Lights', 'Lights', 218, 134, 44),
      button('Rage', 'Horn', 268, 134, 44), button('Brake', 'Brake', 268, 171, 44, 41), button('Boost', 'Boost', 315, 106, 45, 34), button('Gas', 'Gas', 318, 148, 38, 64)))
}
