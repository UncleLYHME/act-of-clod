import { makeRng, type Rng } from '../../core/math.ts'
import { baysOf, ROOM } from '../facade.ts'
import { HALL_END, rearBay, wellOf } from '../interiors.ts'
import { secretRoom } from '../secret-rooms.ts'
import type { BuildingSpec, Tenants } from '../specs.ts'
import { BACKS } from './backs.ts'
import { decorate, plain, STYLES, type Decor, type StyleKey } from './decor.ts'
import { FLATS } from './flats.ts'
import type { Tint } from './item.ts'
import { ITEMS, type ItemKey } from './items.ts'
import { arrange, type Put } from './layout.ts'
import { OFFICES } from './offices.ts'
import { BANK, COUNCIL, HOTEL } from './places.ts'
import { SHOPS } from './shops.ts'
import type { Theme } from './theme.ts'

export interface Room {
  name: string
  /** Paid once for turning up unannounced. */
  value: number
  decor: Decor
  tint: Tint
  put: readonly Put[]
  vacant?: boolean
  /** Not on any floor plan. */
  secret?: string
}
/** Where a room is: bay, front or back, storey. */
export interface Cell { c: number; r: number; f: number }

const FRONTS: Record<Tenants, readonly Theme[]> = { flats: FLATS, offices: OFFICES, hotel: HOTEL, bank: BANK, council: COUNCIL }

/** Every room of every building, in the order of its cells: along the front, along the back, then up a storey. */
export function deal(plans: readonly BuildingSpec[]): Room[][] {
  const dealer = new Dealer(), out: Room[][] = []
  // the biggest building is the hardest to please, so it goes first
  const jobs = plans.map((spec, i) => ({ spec, i, ...baysOf(spec) })).sort((a, b) => b.bays.length - a.bays.length)
  for (const { spec, i, cols, floors } of jobs) {
    const cells = Array.from({ length: cols * floors * 2 }, (_, n): Cell => ({ c: n % cols, r: Math.floor(n / cols) % 2, f: Math.floor(n / (cols * 2)) }))
    out[i] = dealer.building(spec, cells, spec.w / cols)
  }
  out.flat().forEach((r, i) => { r.decor.room = i + 1 })
  return out
}

const lot = (keys: readonly ItemKey[]): string => [...keys].sort().join()

/** Hands out every room in town, so that no two have the same title and no building has two of a kind. */
class Dealer {
  private readonly rng: Rng = makeRng(77)
  private readonly used = new Map<Theme, number>()
  private readonly styled = new Map<StyleKey, number>()

  building(spec: BuildingSpec, cells: readonly Cell[], w: number): Room[] {
    const kinds = new Set<Theme>(), stars = new Set<string>(), seen = new Set<string>(), shop = spec.shop ? SHOPS[spec.shop.name] : undefined, fittings = shop && this.decor(shop.style)[0]
    const { cols, floors, bays } = baysOf(spec), well = wellOf(spec, cols, floors), entrance = cols >> 1
    let lastArt: Decor['art'][number] | undefined
    return cells.map((at) => {
      const through = !spec.base && at.f === 0 && at.c === entrance
      const bay = bays[at.c]
      if (!bay) throw new Error('Room has no bay')
      const own = at.r ? rearBay(well, at.c, bay) : bay
      const space = { w: own.w, deep: at.r ? spec.d - HALL_END : ROOM, door: at.r ? 'front' as const : 'back' as const,
        aisle: through ? 0.6 : 0, centre: through ? bay.x - own.x : 0,
        gallery: at.r && at.c < 2 && well && well.end < spec.d ? { side: at.c ? -1 : 1, start: well.end - HALL_END } : undefined }
      const secret = secretRoom(spec.name, at.c, at.r, at.f)
      if (secret) return { name: secret.name, value: secret.value, secret: secret.secret, decor: { ...plain(secret.paper), pattern: 'stars', lamp: 'star', rug: 'target', second: secret.paper }, tint: [0xc9553f, 0xf2c23a], put: secret.put.map(([key, x, z, turn, lift = 0]) => ({ key, x: x * (w / 2 - 0.9), z, turn, lift })) }
      if (spec.shop && !fittings) throw new Error(`${spec.shop.name} has no stock`)
      if (shop && fittings && at.f === 0 && at.r === 0) {
        const b = shop.bays[at.c]
        if (!b) throw new Error(`${spec.shop?.name} has an empty bay`)
        // one big room, so one lot of wallpaper
        const [own, tint] = this.decor(shop.style)
        const art = [...own.art]
        if (lastArt === art[0]) art.reverse()
        lastArt = art[1]
        return { name: b.title, value: shop.value, decor: { ...fittings, art, rug: own.rug }, tint, put: arrange(b.put, { ...space, shop: true }, this.rng) }
      }
      const width = through ? own.w / 2 + Math.abs(space.centre) - 0.61 : Infinity
      const kind = this.pick(at.r ? BACKS : FRONTS[spec.tenants], kinds, stars, width), n = this.used.get(kind) ?? 0, title = kind.titles[n]
      const side = kind.side.map((_, i) => kind.side[(n + i) % kind.side.length]).find((k) => k && !seen.has(lot([...kind.hero, k])))
      if (title === undefined) throw new Error(`Ran out of rooms at ${spec.name}`)
      kinds.add(kind)
      stars.add(kind.hero[0])
      this.used.set(kind, n + 1)
      // a long room gets everything on the list
      const extras = space.deep > 9 ? kind.side : side ? [side] : [], [decor, tint] = this.decor(kind.style)
      seen.add(lot([...kind.hero, ...extras]))
      return { name: title, value: kind.value, decor, tint, vacant: kind.vacant?.includes(n) ?? false, put: arrange([...kind.hero, ...extras], space, this.rng, kind.hero.length) }
    })
  }

  private decor(style: StyleKey): [Decor, Tint] {
    const n = this.styled.get(style) ?? 0, own = decorate(style, n, this.rng), others = STYLES[style].papers
    this.styled.set(style, n + 1)
    return [own, [own.second, others[(n + 1) % others.length]?.[1] ?? 0xf2c23a]]
  }

  /** The kind with most rooms still to give away, and preferably nothing this building has seen already. */
  private pick(pool: readonly Theme[], kinds: ReadonlySet<Theme>, stars: ReadonlySet<string>, width: number): Theme {
    let best: Theme | undefined, most = -Infinity
    for (const kind of pool) {
      const left = kind.titles.length - (this.used.get(kind) ?? 0)
      if (left <= 0 || kinds.has(kind)) continue
      const score = left + this.rng() * 1.5 - (stars.has(kind.hero[0]) ? 4 : 0)
      if (kind.hero.some(k => Math.min(ITEMS[k].half[0], ITEMS[k].half[2]) * 2 > width)) continue
      if (score > most) [best, most] = [kind, score]
    }
    if (!best) throw new Error('Every kind of room is taken')
    return best
  }
}
