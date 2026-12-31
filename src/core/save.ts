import { clamp } from './math.ts'
import type { Quality } from '../gfx/tier.ts'
import { isMode, type ModeId } from '../game/modes.ts'
import { isTime, isWeather, type TimeId, type WeatherId } from '../rules/conditions.ts'
import { PARTS } from '../rules/claim.ts'
import { isDare, type Dare } from '../rules/dares.ts'
import { ITEMS, shelf } from '../rules/catalogue.ts'
import { isPerson, PERSON_IDS, type PersonId } from '../rules/people.ts'
import { isOuting, type Outing } from '../rules/outings.ts'
import { ROUTES, type Times } from '../rules/routes.ts'
import { emptyWallet, EXTRAS, UPGRADES, type Wallet } from '../rules/shop.ts'
import { mergeOrders, readOrders, type Tuning } from '../rules/tuning.ts'
import type { Wear } from '../rules/wear.ts'

export interface Settings {
  volume: number
  music: number
  sensitivity: number
  /** Up is down. */
  invert: boolean
  rumble: boolean
  /** Follow the device until the player chooses. */
  calm: boolean | null
  hints: boolean
  replay: boolean
  quality: Quality
  /** Older files predate this switch and adapt by default. */
  adaptive?: boolean
  /** Missing on older backups, which use km/h. */
  mph?: boolean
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
  /** Ground-floor addresses inspected on foot. */
  visits: string[]
  /** Activities completed while exploring on foot or behind the wheel. */
  outings?: Outing[]
  /** Permanent room visits, independent of a particular fling. */
  inspections?: string[]
  /** A career exported before routes were introduced has no clock. */
  times?: Times
  /** Fitted and spare parts stay with their own car. */
  tuning?: Tuning
  dares: Dare[]
  daresDone: number
  /** The last version whose release notes were opened. */
  read: string
  setup: Setup
  settings: Settings
}

const KEY = 'act-of-clod.v1'
const newcomer = (): Person => ({ ...emptyWallet(), wear: {} })
const fresh = (): Save => ({ lifetime: 0, flings: 0, best: {}, clauses: [], outfit: 'gary', hired: ['gary'], people: { gary: newcomer(), nana: newcomer(), dusty: newcomer(), unit: newcomer() }, secrets: [], visits: [], dares: [], daresDone: 0, read: '', setup: { mode: 'single', time: 'day', weather: 'clear' }, settings: { volume: 0.8, music: 0.35, sensitivity: 1, invert: false, rumble: true, calm: null, hints: true, replay: true, quality: 'high' } })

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
  if (Array.isArray(v.visits)) s.visits = [...new Set(v.visits.filter((c): c is string => typeof c === 'string' && c.length > 0 && c.length < 80))]
  if (Array.isArray(v.outings)) s.outings = [...new Set(v.outings.filter(isOuting))]
  if (Array.isArray(v.inspections)) s.inspections = [...new Set(v.inspections.filter((key): key is string =>
    typeof key === 'string' && /^[^#]{1,80}#[1-9]\d{0,2}$/.test(key)))]
  const orders = readOrders(v.tuning)
  if (orders) s.tuning = orders
  if (isRecord(v.times) && !Array.isArray(v.times)) {
    s.times = {}
    for (const { id } of ROUTES) {
      const time = v.times[id]
      if (typeof time === 'number' && Number.isSafeInteger(time) && time > 0) s.times[id] = time
    }
  }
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
    for (const key of ['rumble', 'calm', 'hints', 'replay', 'adaptive', 'mph'] as const) if (typeof o[key] === 'boolean') d[key] = o[key]
    if (o.quality === 'high' || o.quality === 'mid' || o.quality === 'low') d.quality = o.quality
  }
  return s
}

/** Whoever is in the chair. */
export const sitter = (s: Save): Person => s.people[s.outfit]

const both = <T extends string>(a: readonly T[], b: readonly T[]): T[] => [...new Set([...a, ...b])]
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
  s.visits = both(theirs.visits, s.visits)
  if (theirs.tuning) mergeOrders(s.tuning ??= {}, was.tuning, theirs.tuning)
  if (theirs.outings) s.outings = both(theirs.outings, s.outings ?? [])
  if (theirs.inspections) s.inspections = both(theirs.inspections, s.inspections ?? [])
  for (const { id } of ROUTES) {
    const time = theirs.times?.[id]
    if (time) (s.times ??= {})[id] = Math.min(s.times?.[id] ?? Infinity, time)
  }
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
type StorageState = 'ready' | 'temporary' | 'replaced'
let writing: StorageState = 'ready'
let status: ((state: StorageState) => void) | undefined
export function saveStatus(listener: (state: StorageState) => void): void {
  status = listener
  listener(writing)
}
export const canSave = (): boolean => writing === 'ready'
export const replacedSave = (): boolean => writing === 'replaced'
const report = (state: StorageState): void => {
  if (state === writing) return
  writing = state
  status?.(state)
}

// Only a deliberate replacement changes the generation. Ordinary simultaneous
// play still adds the two tabs' earnings. Never export this browser-local number.
let generation = 0
function generationOf(raw: string | null): number {
  try {
    const n: unknown = raw && JSON.parse(raw)?.generation
    if (typeof n === 'number' && n > 0 && Number.isSafeInteger(n)) return n
  } catch { /* A damaged local save can still be recovered by parseSave. */ }
  return 0
}

/** Catch up with what another tab has written. Before anything is bought, used up or found, or it happens twice. */
export function refreshSave(s: Save): void {
  if (replacedSave()) return
  try {
    const now = localStorage.getItem(KEY)
    if (now === seen) return
    if (generationOf(now) !== generation) return report('replaced')
    if (now === null) return
    mergeSave(s, parseSave(seen), parseSave(now))
    seen = now
  } catch {
    report('temporary')
  }
}

export function loadSave(): Save {
  try {
    seen = localStorage.getItem(KEY)
    generation = generationOf(seen)
    report('ready')
    return parseSave(seen)
  } catch {
    seen = null
    generation = 0
    report('temporary')
    return fresh()
  }
}
/** Nothing has ever been stored here. */
export const firstVisit = (): boolean => seen === null

export function storeSave(s: Save): void {
  refreshSave(s)
  if (replacedSave()) return
  try {
    const text = JSON.stringify(generation ? { ...s, generation } : s)
    localStorage.setItem(KEY, text)
    // not before: a full disk may have said no
    seen = text
    report('ready')
  } catch {
    // A temporary game can still be carried away in a file.
    report('temporary')
  }
}

/** Keep the last career displaced by an import, even if the tab is closed immediately. */
const PREVIOUS = KEY + '.previous'
export function backup(s: Save): string {
  return JSON.stringify({ game: 'Act of Clod', version: 1, career: s })
}

/** The tolerant local reader must not have to repair anything in an exported
 * career. Purchases and hires can arrive in a different order from the shop. */
function intact(raw: unknown, parsed: unknown): boolean {
  if (raw === parsed) return true
  if (Array.isArray(parsed)) {
    if (!Array.isArray(raw) || raw.length !== parsed.length) return false
    if (parsed.every(v => typeof v === 'string')) {
      const items = new Set(raw)
      return items.size === parsed.length && parsed.every(v => items.has(v))
    }
    return parsed.every((v, i) => intact(raw[i], v))
  }
  if (!isRecord(raw) || Array.isArray(raw) || !isRecord(parsed)) return false
  const keys = Object.keys(parsed)
  return keys.length === Object.keys(raw).length && keys.every(k => Object.hasOwn(raw, k) && intact(raw[k], parsed[k]))
}

/** A bad or incomplete file must never be offered as a new, empty career. */
export function readBackup(text: string): Save | null {
  try {
    const file: unknown = JSON.parse(text)
    if (!isRecord(file) || file.game !== 'Act of Clod' || file.version !== 1) return null
    const s = parseSave(JSON.stringify(file.career))
    if (!intact(file.career, s)) return null
    const counts = [s.lifetime, s.flings, s.daresDone, ...Object.values(s.best), ...s.dares.map(d => d.n), ...PERSON_IDS.map(id => s.people[id].cash)]
    return counts.every(Number.isSafeInteger) ? s : null
  } catch { return null }
}

export function previousSave(): Save | null {
  try { return readBackup(localStorage.getItem(PREVIOUS) ?? '') } catch { return null }
}

/** Only after confirmation. Keep the old career if storage filled up or another tab got there first. */
export function replaceSave(current: Save, incoming: Save, previewed: string): 'ok' | 'changed' | 'full' {
  try {
    if (replacedSave() || localStorage.getItem(KEY) !== seen || backup(current) !== previewed) return 'changed'
    const text = JSON.stringify({ ...incoming, generation: generation + 1 })
    const previous = localStorage.getItem(PREVIOUS)
    localStorage.setItem(PREVIOUS, previewed)
    try { localStorage.setItem(KEY, text) } catch {
      if (previous) localStorage.setItem(PREVIOUS, previous)
      else localStorage.removeItem(PREVIOUS)
      return 'full'
    }
    // Until reload this page still owns the old in-memory career.
    return 'ok'
  } catch { return 'full' }
}
