import { pay, type Wallet } from './shop.ts'
import { BOTTLE, refillPrice, type Supply } from './nitrous.ts'
import { MOTORS, type Motor } from '../world/cars/motors.ts'

export const DEPARTMENTS = { paint: 'Paint', rims: 'Rims', wing: 'Spoiler', engine: 'Engine', boost: 'Boost' }
export type Slot = keyof typeof DEPARTMENTS
export const SLOTS = Object.keys(DEPARTMENTS) as Slot[]
export interface Part { slot: Slot; id: string; name: string; price: number; colour?: number }
export interface TypeOfCar { motor: Motor; truck: boolean; laden: boolean }
export type Fit = Partial<Record<Slot, string>>
export interface Order extends Supply { owned: string[]; fitted: Fit }
export type Tuning = Record<string, Order>
interface Ledger { tuning?: Tuning }

const PARTS: Part[] = [
  { slot: 'paint', id: 'custard', name: 'Custard', price: 0, colour: 0xffbc32 },
  { slot: 'paint', id: 'lagoon', name: 'Lagoon', price: 175, colour: 0x15b9a7 },
  { slot: 'paint', id: 'plum', name: 'Damson', price: 175, colour: 0x9449b2 },
  { slot: 'paint', id: 'soda', name: 'Cherry pop', price: 225, colour: 0xe62847 },
  { slot: 'paint', id: 'midnight', name: 'Midnight', price: 250, colour: 0x213350 },
  { slot: 'rims', id: 'spokes', name: 'Gold wires', price: 400 },
  { slot: 'rims', id: 'steel', name: 'Steelies', price: 275 },
  { slot: 'rims', id: 'turbine', name: 'Turbines', price: 650 },
  { slot: 'wing', id: 'lip', name: 'Low lip', price: 325 },
  { slot: 'wing', id: 'foil', name: 'Track wing', price: 725 },
  { slot: 'engine', id: 'sport', name: 'Street tune', price: 1200 },
  { slot: 'engine', id: 'race', name: 'Race tune', price: 2600 },
  { slot: 'boost', id: 'nitrous', name: 'Nitrous kit', price: 900 },
]

function catalogue(ids: string[]): string[] {
  return PARTS.filter(p => ids.includes(p.id)).map(p => p.id)
}

export function optionsFor(car: TypeOfCar): Part[] {
  return PARTS.filter(p => {
    if (p.slot === 'wing') return !car.truck && !car.laden
    if (p.slot === 'boost') return car.motor === MOTORS.sport || car.motor === MOTORS.stunt
    return p.slot !== 'engine' || !car.motor.electric
  })
}

export function fitMotor(motor: Motor, fit: Fit): Motor {
  const race = fit.engine === 'race'
  if (motor.electric || !race && fit.engine !== 'sport') return motor
  return { ...motor, top: motor.top * (race ? 1.24 : 1.12), pull: motor.pull * (race ? 1.4 : 1.18),
    pitch: motor.pitch * (race ? 1.14 : 1.06) }
}

const plain = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/** Stable parking spots in millimetres, or an individual car in the traffic pool. */
export function readOrders(raw: unknown): Tuning | undefined {
  if (!plain(raw)) return
  const result: Tuning = {}
  for (const [id, order] of Object.entries(raw)) {
    if (!/^(?:lot\.-?\d{1,6}\.-?\d{1,6}|road\.\d{1,3})$/.test(id) ||
        !plain(order) || !Array.isArray(order.owned) || !plain(order.fitted)) continue
    const { owned, fitted } = order
    const known = PARTS.filter(p => owned.includes(p.id))
    const fit: Fit = {}
    for (const p of known) if (fitted[p.slot] === p.id) fit[p.slot] = p.id
    const clean: Order = { owned: known.map(p => p.id), fitted: fit }
    if (clean.owned.includes('nitrous')) {
      const n = order.charge
      clean.charge = typeof n === 'number' && n >= 0 && n <= BOTTLE ? n : 0
    }
    result[id] = clean
  }
  return result
}

/** Preserve other tabs' purchases, even if each changed a different
 * part on the same car. Only a local change overrides their choice. */
export function mergeOrders(mine: Tuning, was: Tuning | undefined, theirs: Tuning): void {
  for (const [id, order] of Object.entries(theirs)) {
    const local = mine[id]
    if (!local) { mine[id] = structuredClone(order); continue }
    for (const slot of SLOTS) {
      if (local.fitted[slot] !== was?.[id]?.fitted[slot]) continue
      if (order.fitted[slot]) local.fitted[slot] = order.fitted[slot]
      else delete local.fitted[slot]
    }
    // Two drives can draw from the same bottle. Merge the *change* in
    // seconds, including any paid fill, and never invent a second bottle.
    if (order.charge !== undefined) {
      const before = was?.[id]?.charge ?? BOTTLE
      const delta = (local.charge ?? before) - before
      local.charge = Math.max(0, Math.min(BOTTLE, order.charge + delta))
    }
    local.owned = catalogue([...order.owned, ...local.owned])
  }
}

const empty = (): Order => ({ owned: [], fitted: {} })

/** The mechanic only quotes for the final choice in each department.
 * Everything shown before confirmation is independent of the career. */
export class Bill {
  readonly id: string
  readonly parts: Part[]
  private original: Order
  private topUp = false
  readonly fit: Fit = {}

  constructor(id: string, car: TypeOfCar, orders?: Tuning) {
    this.id = id
    this.parts = optionsFor(car)
    this.original = structuredClone(orders?.[id] ?? empty())
    for (const part of this.parts) if (this.fitted[part.slot] === part.id) this.fit[part.slot] = part.id
  }

  get fitted(): Readonly<Fit> { return this.original.fitted }
  owns(part: Part): boolean { return this.original.owned.includes(part.id) }
  cost(part: Part): number { return this.owns(part) ? 0 : part.price }
  get filling(): boolean { return this.topUp }
  get remaining(): number | undefined { return this.original.charge }
  get refillCost(): number { return refillPrice(this.remaining ?? BOTTLE) }
  get charge(): number { return this.topUp ? BOTTLE : this.remaining ?? BOTTLE }
  modified(slot: Slot): boolean { return this.fit[slot] !== this.fitted[slot] || slot === 'boost' && this.topUp }
  get changed(): boolean { return SLOTS.some(slot => this.modified(slot)) }
  private get selected(): Part[] { return this.parts.filter(p => this.fit[p.slot] === p.id) }
  get price(): number { return this.selected.reduce((cash, p) => cash + this.cost(p), this.topUp ? this.refillCost : 0) }

  refill(): void {
    if (!this.refillCost || !this.parts.some(p => p.slot === 'boost' && this.owns(p))) return
    this.choose('boost', 'nitrous')
    this.topUp = true
  }

  choose(slot: Slot, id?: string): void {
    if (slot === 'boost') this.topUp = false
    if (id === undefined) delete this.fit[slot]
    else if (this.parts.some(p => p.slot === slot && p.id === id)) this.fit[slot] = id
  }

  confirm(save: Ledger, cash: Wallet): 'same' | 'changed' | 'short' | 'fitted' {
    if (!this.changed) return 'same'
    const current = save.tuning?.[this.id] ?? empty()
    if (current.charge !== this.remaining || SLOTS.some(slot => current.fitted[slot] !== this.fitted[slot]) ||
        this.parts.some(p => current.owned.includes(p.id) !== this.owns(p))) return 'changed'
    if (!pay(cash, this.price)) return 'short'
    const owned = catalogue([...current.owned, ...this.selected.map(p => p.id)])
    const order: Order = { owned, fitted: { ...this.fit } }
    if (owned.includes('nitrous')) order.charge = this.charge
    const book = save.tuning ??= {}
    book[this.id] = order
    this.original = structuredClone(order)
    this.topUp = false
    return 'fitted'
  }
}
