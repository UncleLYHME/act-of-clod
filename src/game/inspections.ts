import type { Save } from '../core/save.ts'
import type { Suite } from '../world/shell.ts'
import type { Address, Storey } from './guide.ts'

interface Entry { key: string; address: Address; floor: Storey }
export interface Stamp { mark: string; fee: number }
interface Award extends Stamp { name: string }

/** Career stamps are separate from the damage claim. The name on the deed
 * and the number on the door outlive a rebuild, a move on the map or a new tenant. */
export class Inspections {
  private readonly index = new Map<Suite, Entry>()
  private readonly checked = new Set<Suite>()
  private readonly tally = new Map<Address, number>()
  private readonly capacity = new Map<Address, number>()

  indexTown(addresses: readonly Address[]): void {
    for (const address of addresses) {
      let n = 0
      for (const floor of address.floors) for (const room of floor.rooms) {
        const key = address.building.spec.name + '#' + room.number
        this.index.set(room, { key, address, floor })
        n++
      }
      this.capacity.set(address, n)
    }
  }

  recall(save: Save): void {
    this.checked.clear()
    this.tally.clear()
    if (!save.inspections?.length) return
    const found = new Set(save.inspections)
    for (const [room, slot] of this.index) if (found.has(slot.key)) this.add(room, slot.address)
  }

  get count(): number { return this.checked.size }
  get total(): number { return this.index.size }
  has(room: Suite): boolean { return this.checked.has(room) }
  progress(a: Address): string {
    const n = this.tally.get(a) ?? 0, all = this.capacity.get(a) ?? 0
    return n ? n === all ? '✓' : n + '/' + all : ''
  }
  private add(room: Suite, address: Address): void {
    this.checked.add(room)
    this.tally.set(address, (this.tally.get(address) ?? 0) + 1)
  }

  /** Use the original plan. Knocking out the last room on a floor is not an inspection. */
  enter(room: Suite, save: Save): Award | null {
    const slot = this.index.get(room)
    if (!slot || this.has(room)) return null
    const { key, floor, address } = slot
    const records = save.inspections ??= []
    records.push(key)
    this.add(room, address)
    if (!floor.rooms.every(r => this.has(r))) return null
    if (this.count === this.total) return { name: 'Town fully insured', mark: 'Town', fee: 10000 }
    if (this.tally.get(address) === this.capacity.get(address)) return { name: 'Every room · ' + address.name, mark: 'Building', fee: 2500 }
    const mark = floor.level ? 'Floor ' + floor.level : 'Ground'
    return { name: floor.level ? mark + ' complete' : 'Ground floor complete', mark, fee: 500 }
  }
}
