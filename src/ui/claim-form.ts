import type { Replay } from '../game/replay.ts'
import { clamp, money } from '../core/math.ts'
import { speedText } from '../core/speed.ts'
import type { Claim, Line, Part, Verdict } from '../rules/claim.ts'
import { button, h, svg } from './dom.ts'

export interface FormData {
  replay?: Replay
  mph?: boolean
  claimant: string
  claim: Claim
  verdict: Verdict
  /** Paid on top of the claim: clauses, skittles. */
  extras: readonly (readonly [string, number])[]
  payout: number
  /** Null when there is no such thing as a best one. */
  best: number | null
  record: boolean
  round: string
  news: readonly string[]
  rank: string
  /** Share of the way to the next rank. */
  toNext: number
  condition: string
  /** Left to spend in the shop. */
  cash: number
}

const BODY: Record<Part, readonly [number, number, number, number]> = {
  head: [60, 26, 20, 21], chest: [60, 72, 22, 22], pelvis: [60, 106, 19, 13], armL: [88, 68, 8, 17], armR: [32, 68, 8, 17], foreL: [94, 100, 7, 17], foreR: [26, 100, 7, 17],
  thighL: [71, 137, 10, 20], thighR: [49, 137, 10, 20], shinL: [72, 178, 8, 21], shinR: [48, 178, 8, 21],
}

/** Front view of the claimant. The redder, the dearer. */
function diagram(hurt: ReadonlyMap<Part, number>): SVGElement {
  const parts = (Object.keys(BODY) as Part[]).flatMap((p) => {
    const [cx, cy, rx, ry] = BODY[p], pain = Math.min(1, (hurt.get(p) ?? 0) / 45), out: Node[] = []
    out.push(svg('ellipse', { cx, cy, rx, ry, fill: pain ? `color-mix(in oklab, #f3c14b, #d6332a ${Math.round(pain * 100)}%)` : '#fff8e6', stroke: '#24345c', 'stroke-width': 2.5 }))
    if (pain > 0.45) out.push(svg('path', { d: `M${cx - 6} ${cy - 2}l12 4M${cx - 2} ${cy + 6}l4 -12`, stroke: '#fff8e6', 'stroke-width': 5, 'stroke-linecap': 'round' }))
    return out
  })
  return svg('svg', { viewBox: '10 0 100 206', class: 'diagram', role: 'img', 'aria-label': `${hurt.size} of 11 body parts hurt` }, ...parts)
}

/** Progress as a strip. The number is in the text next to it. */
export function bar(share: number): HTMLElement {
  const i = h('i')
  i.style.transform = `scaleX(${clamp(share)})`
  return h('div', { class: 'bar' }, i)
}

const count = (n: number, what: string): string => `${n} ${what}${n === 1 ? '' : 's'}`

/** Keep the amount on the fold only while the underlying charges are hidden. */
function fold<T>(table: HTMLTableElement, name: 'items' | 'bonuses', hidden: readonly T[], cost: (charge: T) => number, row: (charge: T) => HTMLTableRowElement, pick: () => void): void {
  if (!hidden.length) return
  const detail = h('tbody', { id: 'claim-' + name, hidden: true, class: 'detail' })
  const sum = h('b', {}, money(hidden.reduce((n, entry) => n + cost(entry), 0)))
  const what = name === 'items' && hidden.length === 1 ? 'item' : name
  const caption = (open: boolean) => open ? `Hide ${hidden.length} ${what}` : `Show ${hidden.length} more ${what}`
  const text = h('span', {}, caption(false))
  const toggle = button('', () => {
    pick()
    const open = !!detail.hidden
    if (open && !detail.rows.length) for (const entry of hidden) detail.append(row(entry))
    toggle.setAttribute('aria-expanded', String(open))
    text.textContent = caption(open)
    sum.hidden = open
    detail.hidden = !open
    toggle.scrollIntoView({ block: open ? 'start' : 'nearest' })
  }, { class: 'quiet breakdown' })
  toggle.setAttribute('aria-expanded', 'false')
  toggle.setAttribute('aria-controls', detail.id)
  toggle.append(text, sum)
  table.append(h('tbody', {}, h('tr', { class: 'folded' }, h('td', { colspan: 3 }, toggle))), detail)
}

function statement({ claim, extras }: FormData, pick: () => void): HTMLTableElement {
  const lines = [...claim.lines].sort((a, b) => b.amount - a.amount), room = Math.max(3, 6 - extras.length)
  const charge = (l: Line) => h('tr', {}, h('td', {}, l.text), h('td', {}, l.chain > 1 && l.kind !== 'feat' ? `event ${l.chain}` : ''), h('td', {}, money(l.amount)))
  const rows = lines.slice(0, room).map(charge)
  if (!rows.length) rows.push(h('tr', {}, h('td', {}, 'Nothing was hit. Please attach evidence.'), h('td'), h('td', {}, '$0')))
  const table = h('table', { 'aria-label': 'Itemised claim' }, h('tbody', {}, ...rows))
  fold(table, 'items', lines.slice(room), l => l.amount, charge, pick)
  // Dares first. They are what somebody was trying to do.
  const sorted = [...extras].sort((a, b) => Number(b[0].startsWith('Dare')) - Number(a[0].startsWith('Dare'))), shown = sorted.length > 5 ? 4 : 5
  const bonus = ([text, amount]: FormData['extras'][number]) => h('tr', { class: 'extra' }, h('td', {}, text), h('td'), h('td', {}, money(amount)))
  if (sorted.length) table.append(h('tbody', {}, ...sorted.slice(0, shown).map(bonus)))
  fold(table, 'bonuses', sorted.slice(shown), entry => entry[1], bonus, pick)
  return table
}

/** Form 27-B: the whole fling on one sheet of paper. */
export function claimForm(d: FormData, buttons: readonly HTMLElement[], pick: () => void, replay?: HTMLElement): HTMLElement {
  const { claim } = d
  return h('section', { class: 'form', 'aria-label': 'Claim form' },
    h('header', {}, h('div', {}, h('strong', {}, 'Clod Mutual'), h('span', {}, 'Form 27-B, Accidental Everything')), replay ?? null, h('span', { class: 'round' }, d.round)),
    h('div', { class: 'form-body' },
      h('div', { class: 'items' },
        h('dl', {}, h('dt', {}, 'Claimant'), h('dd', {}, d.claimant), h('dt', {}, 'Longest chain'), h('dd', {}, count(claim.bestChain, 'event')), h('dt', {}, 'Worst knock'), h('dd', {}, speedText(claim.hardest, d.mph))),
        statement(d, pick),
      ),
      h('aside', {}, diagram(claim.hurt), h('span', {}, `${claim.hurt.size} of 11 parts`), h('span', {}, d.condition), h('span', { class: 'cash' }, 'Wallet ', h('b', {}, money(d.cash)))),
    ),
    h('div', { class: 'sum' },
      h('div', {}, h('small', {}, 'Total payout'), h('output', {}, money(d.payout)),
        d.best === null ? null : h('div', { class: 'best' }, d.record ? 'New personal worst' : `Best so far ${money(d.best)}`)),
      h('div', { class: `stamp tier-${d.verdict.tier}` }, d.verdict.stamp),
    ),
    h('p', { class: 'verdict' }, d.verdict.note),
    h('div', { class: 'rank' }, h('span', {}, d.rank), bar(d.toNext)),
    d.news.length ? h('ul', { class: 'unlocked', 'aria-label': 'Rewards' }, ...d.news.map(n => h('li', {}, n))) : null,
    h('footer', {}, ...buttons),
  )
}
