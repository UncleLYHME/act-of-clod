import { clamp } from './math.ts'
import type { Quality } from '../gfx/tier.ts'
import { isMode, type ModeId } from '../game/modes.ts'
import { isTime, isWeather, type TimeId, type WeatherId } from '../rules/conditions.ts'
import { PARTS } from '../rules/claim.ts'
import { isDare, type Dare } from '../rules/dares.ts'
import { ITEMS, shelf } from '../rules/catalogue.ts'
import { isPerson, PERSON_IDS, type PersonId } from '../rules/people.ts'
import { emptyWallet, EXTRAS, UPGRADES, type Wallet } from '../rules/shop.ts'
import type { Wear } from '../rules/wear.ts'

export interface Settings {
  volume: number
  music: number
  sensitivity: number
  /** Up is down. */
  invert: boolean
  rumble: boolean
  quality: Quality
}
/** What was picked on the Play screen, for next time. */
export interface Setup {
  mode: ModeId
  time: TimeId
  weather: WeatherId
}
/** Everything that belongs to one person: money, clothes and injuries. */
export interface Person extends Wallet {
  wear: Wear
}
export interface Save {
  lifetime: number
  flings: number
  best: Partial<Record<ModeId, number>>
  clauses: string[]
  /** Who is in the chair. */
  outfit: PersonId
  hired: PersonId[]
  people: Record<PersonId, Person>
  /** Secrets and gnomes. */
  secrets: string[]
  dares: Dare[]
  daresDone: number
  /** The last version whose release notes were opened. */
  read: string
  setup: Setup
  settings: Settings
}

const KEY = 'act-of-clod.v1'
const newcomer = (): Person => ({ ...emptyWallet(), wear: {} })
const fresh = (): Save => ({ lifetime: 0, flings: 0, best: {}, clauses: [], outfit: 'gary', hired: ['gary'], people: { gary: newcomer(), nana: newcomer(), dusty: newcomer(), unit: newcomer() }, secrets: [], dares: [], daresDone: 0, read: '', setup: { mode: 'single', time: 'day', weather: 'clear' }, settings: { volume: 0.8, music: 0.35, sensitivity: 1, invert: false, rumble: true, quality: 'high' } })

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const num = (v: unknown, or: number, lo = 0, hi = Number.MAX_SAFE_INTEGER): number => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : or)

function parsePerson(id: PersonId, v: unknown): Person {
  const p = newcomer()
  if (!isRecord(v)) return p
  p.cash = num(v.cash, 0)
  if (Array.isArray(v.owned)) p.owned = shelf(id).filter((i) => Array.isArray(v.owned) && v.owned.includes(i.id)).map((i) => i.id)
  if (isRecord(v.worn)) for (const i of shelf(id)) if (v.worn[i.slot] === i.id && p.owned.includes(i.id)) p.worn[i.slot] = i.id
  if (isRecord(v.upgrades)) for (const u of UPGRADES) if (u.id in v.upgrades) p.upgrades[u.id] = Math.floor(num(v.upgrades[u.id], 0, 0, Math.min(u.most, 99)))
  if (isRecord(v.stock)) for (const e of EXTRAS) if (e.id in v.stock) p.stock[e.id] = Math.floor(num(v.stock[e.id], 0, 0, 9))
  if (isRecord(v.wear)) for (const part of PARTS) if (part in v.wear) p.wear[part] = num(v.wear[part], 0, 0, 4)
  return p
}
/** Saves from when everybody shared one wallet, and people turned up by themselves once enough had been paid out. */
function adopt(s: Save, v: Record<string, unknown>): void {
  const came: Record<PersonId, number> = { gary: 0, nana: 20000, dusty: 75000, unit: 200000 }
  s.hired = PERSON_IDS.filter((id) => s.lifetime >= came[id])
  if (isPerson(v.outfit) && s.hired.includes(v.outfit)) s.outfit = v.outfit
  // whoever is in the chair keeps the lot, and gets money back for what their own shop does not sell
  const wards = isRecord(v.wards) ? v.wards : {}, me = parsePerson(s.outfit, { wear: wards[s.outfit], ...v, cash: num(v.cash, s.lifetime) })
  if (Array.isArray(v.owned)) for (const i of ITEMS) if (i.who !== s.outfit && v.owned.includes(i.id)) me.cash += i.price
  s.people[s.outfit] = me
}

/** Whatever is in storage, a usable save comes out. */
export function parseSave(raw: string | null): Save {
  const s = fresh()
  if (!raw) return s
  let v: unknown
  try {
    v = JSON.parse(raw)
  } catch {
    return s
  }
  if (!isRecord(v)) return s
  s.lifetime = num(v.lifetime, 0)
  s.flings = num(v.flings, 0)
  if (isRecord(v.best)) for (const m of ['single', 'annual', 'strike'] as const) if (m in v.best) s.best[m] = num(v.best[m], 0)
  if (Array.isArray(v.clauses)) s.clauses = v.clauses.filter((c): c is string => typeof c === 'string')
  if (Array.isArray(v.secrets)) s.secrets = [...new Set(v.secrets.filter((c): c is string => typeof c === 'string'))]
  if (Array.isArray(v.dares)) s.dares = v.dares.filter(isDare).slice(0, 3)
  s.daresDone = num(v.daresDone, 0)
  if (typeof v.read === 'string') s.read = v.read
  if (isRecord(v.people)) {
    if (Array.isArray(v.hired)) s.hired = PERSON_IDS.filter((id) => id === 'gary' || (Array.isArray(v.hired) && v.hired.includes(id)))
    if (isPerson(v.outfit) && s.hired.includes(v.outfit)) s.outfit = v.outfit
    for (const id of PERSON_IDS) s.people[id] = parsePerson(id, v.people[id])
  } else adopt(s, v)
  if (isRecord(v.setup)) {
    const { mode, time, weather } = v.setup
    if (isMode(mode)) s.setup.mode = mode
    if (isTime(time)) s.setup.time = time
    if (isWeather(weather)) s.setup.weather = weather
  }
  if (isRecord(v.settings)) {
    const o = v.settings, d = s.settings
    d.volume = num(o.volume, d.volume, 0, 1)
    d.music = num(o.music, d.music, 0, 1)
    d.sensitivity = num(o.sensitivity, d.sensitivity, 0.2, 3)
    if (typeof o.invert === 'boolean') d.invert = o.invert
    if (typeof o.rumble === 'boolean') d.rumble = o.rumble
    if (o.quality === 'high' || o.quality === 'mid' || o.quality === 'low') d.quality = o.quality
  }
  return s
}

/** Whoever is in the chair. */
export const sitter = (s: Save): Person => s.people[s.outfit]

const both = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])]
/** What somebody else has, and whatever was earned or spent here since `was`. */
const since = (was: number, mine: number, theirs: number): number => Math.max(0, theirs + mine - was)
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Two tabs have been playing from the same save. Puts what the other one did into `s` without losing what happened here. */
export function mergeSave(s: Save, was: Save, theirs: Save): void {
  s.lifetime = since(was.lifetime, s.lifetime, theirs.lifetime)
  s.flings = since(was.flings, s.flings, theirs.flings)
  s.daresDone = since(was.daresDone, s.daresDone, theirs.daresDone)
  for (const m of ['single', 'annual', 'strike'] as const) {
    const best = Math.max(s.best[m] ?? 0, theirs.best[m] ?? 0)
    if (best) s.best[m] = best
  }
  s.clauses = both(theirs.clauses, s.clauses)
  s.secrets = both(theirs.secrets, s.secrets)
  s.hired = PERSON_IDS.filter((id) => s.hired.includes(id) || theirs.hired.includes(id))
  if (same(s.dares, was.dares)) s.dares = theirs.dares
  if (s.read === was.read) s.read = theirs.read
  if (same(s.setup, was.setup)) s.setup = theirs.setup
  if (same(s.settings, was.settings)) Object.assign(s.settings, theirs.settings)
  for (const id of PERSON_IDS) {
    const p = s.people[id], old = was.people[id], other = theirs.people[id]
    p.cash = since(old.cash, p.cash, other.cash)
    p.owned = shelf(id).filter((i) => p.owned.includes(i.id) || other.owned.includes(i.id)).map((i) => i.id)
    for (const u of UPGRADES) {
      const n = Math.min(u.most, since(old.upgrades[u.id] ?? 0, p.upgrades[u.id] ?? 0, other.upgrades[u.id] ?? 0))
      if (n) p.upgrades[u.id] = n
    }
    for (const e of EXTRAS) p.stock[e.id] = Math.min(9, since(old.stock[e.id] ?? 0, p.stock[e.id] ?? 0, other.stock[e.id] ?? 0))
    if (same(p.worn, old.worn)) p.worn = other.worn
    if (same(p.wear, old.wear)) p.wear = other.wear
  }
}

/** What was in storage when this tab last looked. */
let seen: string | null = null

/** Catch up with what another tab has written. Before anything is bought, used up or found, or it happens twice. */
export function refreshSave(s: Save): void {
  try {
    const now = localStorage.getItem(KEY)
    if (now === null || now === seen) return
    mergeSave(s, parseSave(seen), parseSave(now))
    seen = now
  } catch {
    // nothing to catch up with
  }
}

export function loadSave(): Save {
  try {
    seen = localStorage.getItem(KEY)
    return parseSave(seen)
  } catch {
    return fresh()
  }
}
/** Nothing has ever been stored here. */
export const firstVisit = (): boolean => seen === null

export function storeSave(s: Save): void {
  refreshSave(s)
  try {
    const text = JSON.stringify(s)
    localStorage.setItem(KEY, text)
    // not before: a full disk may have said no
    seen = text
  } catch {
    // private windows may refuse storage; the game still works, it just forgets
  }
}
