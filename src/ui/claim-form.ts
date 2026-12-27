import type { Replay } from '../game/replay.ts'
import { clamp, money } from '../core/math.ts'
import type { Claim, Part, Verdict } from '../rules/claim.ts'
import { h, svg } from './dom.ts'

export interface FormData {
  replay?: Replay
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

/** Form 27-B: the whole fling on one sheet of paper. */
export function claimForm(d: FormData, buttons: readonly HTMLElement[], replay?: HTMLElement): HTMLElement {
  const { claim } = d
  const lines = [...claim.lines].sort((a, b) => b.amount - a.amount), room = Math.max(3, 6 - Math.min(5, d.extras.length)), top = lines.slice(0, room), rest = lines.slice(room)
  const rows = top.map((l) => h('tr', {}, h('td', {}, l.text), h('td', {}, l.chain > 1 && l.kind !== 'feat' ? `event ${l.chain}` : ''), h('td', {}, money(l.amount))))
  if (rest.length) rows.push(h('tr', { class: 'rest' }, h('td', {}, `and ${count(rest.length, 'further item')}`), h('td'), h('td', {}, money(rest.reduce((a, l) => a + l.amount, 0)))))
  if (!rows.length) rows.push(h('tr', {}, h('td', {}, 'Nothing was hit. Please attach evidence.'), h('td'), h('td', {}, '$0')))
  // dares and secrets first: they are what somebody was trying to do
  const extras = [...d.extras].sort((a, b) => Number(b[0].startsWith('Dare')) - Number(a[0].startsWith('Dare'))), shown = extras.length > 5 ? 4 : 5, more = extras.slice(shown)
  const list: (readonly [string, number])[] = more.length ? [...extras.slice(0, shown), [`and ${more.length} more bonuses`, more.reduce((a, [, n]) => a + n, 0)]] : extras
  for (const [text, amount] of list) rows.push(h('tr', { class: 'extra' }, h('td', {}, text), h('td'), h('td', {}, money(amount))))
  return h('section', { class: 'form', 'aria-label': 'Claim form' },
    h('header', {}, h('div', {}, h('strong', {}, 'Clod Mutual'), h('span', {}, 'Form 27-B, Accidental Everything')), replay ?? null, h('span', { class: 'round' }, d.round)),
    h('div', { class: 'form-body' },
      h('div', { class: 'items' },
        h('dl', {}, h('dt', {}, 'Claimant'), h('dd', {}, d.claimant), h('dt', {}, 'Longest chain'), h('dd', {}, count(claim.bestChain, 'event')), h('dt', {}, 'Worst knock'), h('dd', {}, `${Math.round(claim.hardest * 3.6)} km/h`)),
        h('table', {}, h('tbody', {}, ...rows)),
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
    ...d.news.map((n) => h('p', { class: 'unlocked' }, n)),
    h('footer', {}, ...buttons),
  )
}
