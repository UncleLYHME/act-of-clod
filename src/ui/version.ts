import { h } from './dom.ts'

/** From package.json. See vite.config.ts. */
declare const __VERSION__: string

/** Which one this is, tucked into the bottom right corner. */
export const version = (): HTMLElement => h('small', { class: 'version' }, `v${__VERSION__}`)

/** The same, but it opens the release notes. `fresh` when there are some nobody has read. */
export function versionButton(fresh: boolean, open: () => void): HTMLButtonElement {
  const b = h('button', { type: 'button', class: 'version', title: 'What\'s new', 'aria-label': `Version ${__VERSION__}. What's new${fresh ? ', not read yet' : ''}` }, fresh && h('i'), `${fresh ? 'What\'s new in ' : ''}v${__VERSION__}`)
  b.addEventListener('click', open)
  return b
}
