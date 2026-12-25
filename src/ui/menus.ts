import { money } from '../core/math.ts'
import { sitter, type Save, type Settings, type Setup } from '../core/save.ts'
import type { ModeId } from '../game/modes.ts'
import type { Photos } from '../game/photos.ts'
import { rankName, rankOf, toNext, UNLOCKS } from '../rules/career.ts'
import { CLAUSES } from '../rules/clauses.ts'
import { darePay, dareText } from '../rules/dares.ts'
import { GNOMES, gnomesFound, SECRETS } from '../rules/secrets.ts'
import type { PersonId } from '../rules/people.ts'
import { REDEAL, type Worn } from '../rules/shop.ts'
import { bar, claimForm, type FormData } from './claim-form.ts'
import type { Device, Input } from '../core/input.ts'
import { controlsPage } from './controls.ts'
import { h } from './dom.ts'
import { holdPage, type Limbo, type LivePage } from './hold.ts'
import { newsPage } from './news.ts'
import { version, versionButton } from './version.ts'
import { RELEASES, unread } from '../rules/releases.ts'
import { settingsPage } from './settings.ts'
import { setupPage } from './setup.ts'
import { shopPage, type Tab } from './shop.ts'

export interface MenuActions {
  play(mode: ModeId): void
  setting(s: Setup): void
  seat(id: PersonId): void
  /** False when they cost more than there is. */
  hire(id: PersonId): boolean
  settings(s: Settings): void
  discharge(): void
  redeal(): void
  /** Into the shop, or out of it. */
  browse(department: Tab | null): void
  /** Move the picture over, so the page does not cover the claimant. */
  aside(on: boolean): void
  tryOn(worn: Worn): void
  sound(kind: 'pick' | 'stamp' | 'denied' | 'dial' | 'adviser' | 'cash' | 'boing', step?: number): void
  /** What they are playing with. */
  device(): Device
  photos(): Photos
  /** Shake whatever is being held, if it can. */
  buzz(): void
}

const button = (text: string, act: () => void, o: { class?: string; key?: string; note?: string } = {}): HTMLButtonElement => {
  const b = h('button', { class: `btn ${o.class ?? ''}`, type: 'button' }, text, o.key ? h('kbd', {}, o.key) : null, o.note ? h('em', {}, o.note) : null)
  b.addEventListener('click', act)
  return b
}

/** Share of the screen behind a page from which the town may take its time. On an upright phone the Play page hides three quarters, but whoever is in the chair looks out over the top. */
const MOST = 0.8

/** All the paperwork that stops the game: title, Play, store, claim form, pause. */
export class Menus {
  readonly root = h('div', { class: 'menus' })
  private readonly act: MenuActions
  /** The page that is open, if it does anything by itself. */
  private live: LivePage | null = null
  /** Nobody can see what they are trying on before there is a town to stand in. */
  private stocked = false
  private measured: { page: Element | null; size: string; covered: boolean } = { page: null, size: '', covered: false }

  constructor(parent: HTMLElement, act: MenuActions) {
    this.act = act
    parent.append(this.root)
    addEventListener('keydown', (e) => { if (!e.repeat && /^\d$/.test(e.key)) this.root.querySelector<HTMLElement>(`[data-digit='${e.key}']`)?.click() })
  }

  /** Once a frame, running or not. */
  tick(dt: number, input: Input): void {
    this.live?.tick(dt, input)
  }
  /** Whether the page leaves next to nothing of the town to look at. Only pages that cannot be seen through. Measured once for every page and size of screen, because asking makes the browser lay it out. */
  get covered(): boolean {
    const page = this.root.querySelector(':scope > .setup > *, :scope > .manual > *'), size = `${innerWidth} ${innerHeight}`
    if (!page) return false
    if (this.measured.page !== page || this.measured.size !== size) {
      const r = page.getBoundingClientRect(), w = Math.min(innerWidth, r.right) - Math.max(0, r.left), h = Math.min(innerHeight, r.bottom) - Math.max(0, r.top)
      this.measured = { page, size, covered: w > 0 && h > 0 && w * h > innerWidth * innerHeight * MOST }
    }
    return this.measured.covered
  }
  /** On the line to the insurers, rather than reading something. */
  get holding(): boolean {
    return this.root.querySelector('.phone') !== null
  }

  close(): void {
    this.leave()
    this.root.replaceChildren()
  }
  private leave(): void {
    this.live?.gone?.()
    this.live = null
  }
  /** Whatever the way out of this page is. */
  goBack(): void {
    this.root.querySelector<HTMLElement>('[data-back]')?.click()
  }
  private open(kind: string, ...nodes: (Node | false)[]): void {
    this.leave()
    const box = h('div', { class: `sheet ${kind}` })
    for (const n of nodes) if (n) box.append(n)
    this.root.replaceChildren(box)
    box.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true })
  }

  main(save: Save): void {
    // on a tall screen the name of the game would be in front of whoever is in the chair
    this.act.aside(innerHeight > innerWidth)
    this.open('title',
      h('h1', { class: 'logo', 'aria-label': 'Act of Clod' }, h('span', {}, 'Act of'), h('b', {}, 'Clod')),
      h('p', { class: 'tagline' }, 'Get thrown at a town. Bill it.'),
      h('nav', { class: 'doors', 'aria-label': 'Main menu' },
        this.focused(button('Play', () => { this.act.sound('pick'); this.setup(save) }, { class: 'main' })),
        this.store(save),
        button('Settings', () => this.settings(save, () => this.main(save)))),
      versionButton(unread(save.read, save.flings), () => this.news(save)))
  }

  private store(save: Save): HTMLElement {
    const b = button('Store', () => this.shop(save), { note: this.stocked ? money(sitter(save).cash) : 'Opening soon' })
    b.disabled = !this.stocked
    b.dataset.door = 'store'
    return b
  }
  /** The town is up. Whoever is on the front page finds the door open, and stays where they are. */
  openStore(save: Save): void {
    this.stocked = true
    this.root.querySelector('[data-door=store]')?.replaceWith(this.store(save))
  }

  /** The release notes. Opening them is reading them. */
  private news(save: Save): void {
    this.act.sound('pick')
    this.act.aside(true)
    if (save.read !== RELEASES[0].version) {
      save.read = RELEASES[0].version
      this.act.settings(save.settings)
    }
    this.open('panel', h('h2', {}, 'What\'s new'), newsPage(), h('div', { class: 'row' }, this.back(this.focused(button('Done', () => this.main(save), { class: 'main' })))))
  }

  /** What, who, when and in what weather. */
  setup(save: Save): void {
    this.act.aside(true)
    this.open('setup', setupPage(save, {
      start: () => this.act.play(save.setup.mode), back: () => this.main(save), goals: () => this.goals(save), seat: (id) => { this.act.sound('stamp'); this.act.seat(id) }, change: (s) => { this.act.sound('pick'); this.act.setting(s) },
    }, this.focused(button('Start', () => this.act.play(save.setup.mode), { class: 'main' }))))
  }

  shop(save: Save, tab?: Tab, hired = false): void {
    if (!tab) this.act.sound('pick')
    // the next one sends for its pictures straight away
    this.leave()
    const page = shopPage(save, {
      open: (tab) => this.act.browse(tab), tryOn: (w) => this.act.tryOn(w), sound: (k) => this.act.sound(k), changed: () => this.act.settings(save.settings), hire: (id) => this.act.hire(id), seat: (id) => { this.act.seat(id); this.shop(save, 'people', true) }, discharge: () => this.act.discharge(), photos: () => this.act.photos(),
      leave: () => { this.act.browse(null); this.main(save) },
    }, tab, hired)
    this.open('shop', page.node)
    this.live = page
  }

  /** Everything there is to aim for, on three pages. */
  goals(save: Save, page: 'dares' | 'secrets' | 'firsts' = 'dares'): void {
    const found = SECRETS.filter((s) => save.secrets.includes(s.id)).length, done = new Set(save.clauses), rank = rankOf(save.lifetime), next = UNLOCKS.find((u) => u.rank > rank)
    const tabs = ([['dares', 'Dares'], ['secrets', `Secrets ${found}/${SECRETS.length}`], ['firsts', `Firsts ${save.clauses.length}/${CLAUSES.length}`]] as const).map(([id, name]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(id === page), 'data-focus': id === page }, name)
      b.addEventListener('click', () => { this.act.sound('pick'); this.goals(save, id) })
      return b
    })
    const row = (name: string, text: string, met = false): HTMLElement => h('li', { class: met ? 'done' : '' }, h('strong', {}, name), h('span', {}, text))
    const others = button(`Three others, ${money(REDEAL)}`, () => { this.act.redeal(); this.goals(save) }, { class: 'quiet' })
    others.disabled = sitter(save).cash < REDEAL
    const note = { dares: `Do one in a single fling and it pays, then a new one turns up. Done so far: ${save.daresDone}.`, secrets: `Hidden in the town. Gnomes: ${gnomesFound(save.secrets)} of ${GNOMES}.`, firsts: 'Each one pays a bonus, once.' }[page]
    const list = page === 'dares' ? save.dares.map((d) => row(dareText(d), `Pays ${money(darePay(d))}`)) : page === 'secrets' ? SECRETS.map((s) => save.secrets.includes(s.id) ? row(s.title, s.note, true) : row('???', s.hint)) : CLAUSES.map((c) => row(c.title, c.hint, done.has(c.id)))
    this.open('panel', h('h2', {}, 'Goals'),
      h('div', { class: 'rank' }, h('span', {}, `Rank ${rank}, ${rankName(rank)}`), bar(toNext(save.lifetime)), h('span', {}, next ? `Rank ${next.rank}: ${next.name}` : '')),
      h('div', { class: 'shop-tabs', role: 'group', 'aria-label': 'Goals' }, ...tabs), h('p', {}, note), h('ul', { class: 'clause-list' }, ...list),
      h('div', { class: 'row' }, this.back(button('Back', () => this.setup(save))), page === 'dares' && others))
  }

  form(d: FormData, o: { next: string; onNext: () => void; onSetup: (() => void) | null; onWalk: (() => void) | null; onMenu: () => void }): void {
    this.open('claim', claimForm(d, [this.focused(button(o.next, o.onNext, { class: 'main', key: 'R' })), ...(o.onWalk ? [button('Walk it off', o.onWalk)] : []), ...(o.onSetup ? [button('Change game', o.onSetup)] : []), button('Menu', o.onMenu, { class: 'quiet' })]))
  }

  pause(save: Save, limbo: Limbo, o: { resume: () => void; restart: () => void; menu: () => void }): void {
    const again = (): void => this.pause(save, limbo, o)
    const page = holdPage(limbo, { ...o, controls: () => this.controls(again), settings: () => this.settings(save, again), dial: (n) => this.act.sound('dial', n - 1), talk: () => this.act.sound('adviser') }, (b) => this.back(this.focused(b)))
    this.open('hold', page.node, version())
    this.live = page
  }

  private controls(back: () => void): void {
    const page = controlsPage(this.act.device(), this.back(button('Back', back)), () => this.act.sound('pick'))
    this.open('manual', page.node)
    this.live = page
  }

  private settings(save: Save, back: () => void): void {
    this.act.aside(true)
    const page = settingsPage(save.settings, { change: () => this.act.settings(save.settings), try: (what) => this.act.sound(what === 'loud' ? 'boing' : 'pick'), buzz: () => this.act.buzz() },
      this.back(this.focused(button('Done', back, { class: 'main' }))), button('Controls', () => this.controls(() => this.settings(save, back))))
    this.open('tuning', page.node)
    this.live = page
  }

  /** What Escape, or B on a controller, does here. */
  private back(b: HTMLButtonElement): HTMLButtonElement {
    b.setAttribute('data-back', '')
    return b
  }
  private focused(b: HTMLButtonElement): HTMLButtonElement {
    b.setAttribute('data-focus', '')
    return b
  }
}
