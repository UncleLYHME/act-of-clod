type Child = Node | string | null | false | undefined
type Props = Record<string, string | number | boolean | undefined>

/** Tiny element builder. Text always goes in as text. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue
    if (k === 'class') e.className = String(v)
    // an empty one means hidden or disabled in HTML, and nothing at all to a screen reader
    else e.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : String(v))
  }
  // as a node, not as a string: some browser extensions step in here and fall over anything else, and the game with them
  for (const c of children) if (c) e.append(typeof c === 'string' ? document.createTextNode(c) : c)
  return e
}
export function svg(tag: string, props: Record<string, string | number>, ...children: Node[]): SVGElement {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(props)) e.setAttribute(k, String(v))
  for (const c of children) e.append(c)
  return e
}

/** Plays the animation that comes with a class from the start, even if it has that class already. `instead` are the ones it takes the place of. */
export function replay(e: HTMLElement, name: string, ...instead: string[]): void {
  e.classList.remove(name, ...instead)
  void e.offsetWidth
  e.classList.add(name)
}

/** Where a place on the screen is for something inside `box`, which may start below a notch and be drawn larger than life. */
export function within(box: HTMLElement, x: number, y: number): { x: number; y: number } {
  const now = performance.now()
  let f = frames.get(box)
  if (!f || now > f.until) {
    // asking makes the browser lay the page out there and then, so not for every banknote
    const r = box.getBoundingClientRect()
    frames.set(box, f = { left: r.left, top: r.top, k: box.offsetWidth ? r.width / box.offsetWidth : 1, until: now + 300 })
  }
  return { x: (x - f.left) / f.k, y: (y - f.top) / f.k }
}
const frames = new WeakMap<HTMLElement, { left: number; top: number; k: number; until: number }>()

export const button = (text: string, act: () => void, o: { class?: string; key?: string; note?: string } = {}): HTMLButtonElement => {
  const b = h('button', { class: `btn ${o.class ?? ''}`, type: 'button' }, text, o.key ? h('kbd', {}, o.key) : null, o.note ? h('em', {}, o.note) : null)
  b.addEventListener('click', act)
  return b
}
