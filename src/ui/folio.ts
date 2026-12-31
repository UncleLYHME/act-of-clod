import type { Page } from '../game/reading.ts'
import { h } from './dom.ts'

/** Only the legible text of the page in the player's hands. The game
 * keeps running and the same action buttons turn or close the book. */
export class Folio {
  readonly node = h('article', { class: 'folio', 'aria-live': 'polite', hidden: true })
  private last?: Page
  show(page?: Page) {
    if (page === this.last) return
    this.last = page
    this.node.hidden = !page
    if (!page) return
    this.node.style.setProperty('--cloth', '#' + page.color.toString(16).padStart(6, '0'))
    this.node.replaceChildren(
      h('h2', {}, page.title),
      h('div', {}, h('em', {}, page.by), h('span', {}, page.number + ' / ' + page.count)),
      h('p', {}, page.text),
    )
  }
}
