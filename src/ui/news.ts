import { RELEASES, type Note } from '../rules/releases.ts'
import { h } from './dom.ts'

const TAGS: Record<Note['kind'], string> = { new: 'New', better: 'Better', fixed: 'Fixed' }
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** Every version there has been, and what changed in it. */
export const newsPage = (): HTMLElement => h('div', { class: 'news' }, ...RELEASES.map((r) => h('section', {},
  h('header', {}, h('b', {}, `v${r.version}`), h('h3', {}, r.title), h('time', { datetime: r.date }, DAY.format(new Date(r.date)))),
  h('ul', {}, ...r.notes.map((n) => h('li', {}, h('b', { class: n.kind }, TAGS[n.kind]), h('span', {}, n.text)))))))
