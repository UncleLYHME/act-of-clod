import type { Rng } from '../core/math.ts'
import type { TimeId, WeatherId } from '../rules/conditions.ts'
import type { Site } from '../world/context.ts'
import { depots, original } from '../world/fuel/locations.ts'

type Lines = readonly string[]
interface Scene { time: TimeId; weather: WeatherId; flings: number; r: Rng }
type Say = (o: Scene) => Lines

const pick = <T>(r: Rng, list: readonly [T, ...T[]]): T => r.pick(list)
const WET = ['rain', 'storm'] as const satisfies readonly WeatherId[]
const isWet = (w: WeatherId): boolean => WET.some((x) => x === w)

const prices = (name: string): Say => ({ r, weather }) => [name.toUpperCase(), pick(r, [
  'NO SMOKING, NO FALLING', `UNLEADED ${r.int(140, 990)}.9`, 'YESTERDAY WAS CHEAPER',
  weather === 'snow' ? 'ANTIFREEZE, HALF FROZEN' : 'AIR: NOT FREE',
])]

/** What each board has to say for itself. The key is the name the board was put up with. */
const SAY: Record<string, Say> = {
  'Welcome banner': ({ r, time, weather, flings }) => ['LOWER PREMIUM', pick(r, [
    'WELCOMES CAREFUL VISITORS', 'TWINNED WITH A CAR PARK', 'PLEASE LAND QUIETLY', flings ? `VISITORS BY AIR TODAY: ${flings}` : 'NOW WITH PAVEMENT',
    ...(weather === 'clear' ? ['ENJOY THE WEATHER, IT IS PAINTED'] : []), ...(isWet(weather) ? ['WELCOMES WET VISITORS', 'MIND THE PUDDLES, THEY ARE DEEP'] : []), ...(weather === 'storm' ? ['HOLD ON TO SOMETHING', 'THIS SIGN IS NOT TIED ON'] : []),
    ...(weather === 'snow' ? ['WELCOMES SLIDING VISITORS', 'CLOSED DUE TO SNOW'] : []), ...(weather === 'fog' ? ['IS AROUND HERE SOMEWHERE', 'IF YOU CAN READ THIS, STOP'] : []),
    ...(time === 'morning' ? ['GOOD MORNING. SORRY'] : []), ...(time === 'sunset' ? ['PLEASE GO HOME'] : []), ...(time === 'night' ? ['IS ASLEEP. SCREAM QUIETLY', 'LOCK YOUR WINDOWS'] : []),
  ])],
  'Head office sign': ({ r, flings }) => ['CLOD MUTUAL', pick(r, ['REGIONAL HEAD OFFICE', 'DAYS WITHOUT A CLAIM: 0', `CLAIMS TODAY: ${flings * 37 + 4}`, 'YOUR CALL IS IMPORTANT TO SOMEBODY', 'WE HAVE MOVED (THE DESKS)', 'PLEASE STOP'])],
  'Hotel sign': ({ r, time, weather }) => ['PRECARIOUS', pick(r, ['VACANCIES: ALL', 'VACANCIES: SOME OF THE FLOOR', `VACANCIES: ${r.int(3, 40)}`, weather === 'clear' ? 'SEA VIEW (ASK)' : 'MOSTLY DRY INSIDE', time === 'night' ? 'SORRY, FULL OF BURGLARS' : 'BREAKFAST UNTIL IT RUNS OUT'])],
  'Flatpack Court sign': ({ r }) => ['FLATPACK COURT', pick(r, ['SOME PARTS LEFT OVER', 'DO NOT LEAN', 'STEP 4 WAS MISSING', 'LUXURY LIVING, ROUGHLY'])],
  'Doughnut sign': ({ r, time }) => [pick(r, ['GLAZED & CONFUSED', 'GLAZED & CONFUSED', time === 'morning' ? 'HOT AND NEARLY READY' : 'HOLES SOLD SEPARATELY', 'BUY 2, PAY FOR 3'])],
  'Petrol prices': prices(original.name),
  ...Object.fromEntries(depots.map(d => [d.name, prices(d.name)])),
  'Caravan park sign': ({ r, weather }) => ['DUNROAMIN', pick(r, ['CARAVAN PARK', weather === 'storm' ? 'HAS BLOWN AWAY BEFORE' : 'NO BALL GAMES', 'WHEELS BY REQUEST'])],
  'Strike notice': ({ r, weather, time }) => [weather === 'snow' ? 'TOO COLD TO STRIKE' : 'ON STRIKE', pick(r, ['WE WANT BETTER ODDS', 'WE FORGET WHY', time === 'night' ? 'NIGHT SHIFT' : 'BACK AFTER LUNCH', 'HONK IF YOU ARE A GOOSE'])],
  'Demolition notice': ({ r }) => [pick(r, ['CONDEMNED', 'CONDEMNED', 'COMING DOWN']), pick(r, ['MIND YOUR HEAD', 'ANY MINUTE NOW', 'BY YOU, PROBABLY'])],
}
/** Shops: mostly their name, now and then an opinion. */
const SHOP = (name: string): Say => ({ r, time, weather }) => [r.chance(0.5) ? name : pick(r, [
  time === 'night' ? 'CLOSED. GO TO BED' : 'OPEN, REGRETTABLY', time === 'morning' ? 'OPENING, SLOWLY' : 'EVERYTHING MUST GO', time === 'sunset' ? 'LAST ORDERS' : 'NOW WITH STOCK', 'MIND THE WINDOW',
  ...(isWet(weather) ? ['UMBRELLAS $90', 'COME IN, IT IS RAINING'] : []), ...(weather === 'snow' ? ['SHOVELS SOLD OUT', 'WARM INSIDE. ISH'] : []), ...(weather === 'fog' ? ['OVER HERE!'] : []), ...(weather === 'clear' ? ['SUMMER SALE'] : []),
])]
/** Seconds between one picture of a flipping board and the next, and how many. */
const FLIP = 0.07, FLIPS = 6

/** Somebody at the council has found out how to update the signs. */
export class Notices {
  private readonly site: Site
  private scene: Omit<Scene, 'r'> = { time: 'day', weather: 'clear', flings: 0 }
  private readonly now = new Map<string, Lines>()
  private flipping: { name: string; from: Lines; to: Lines; left: number; wait: number } | null = null
  private readonly queue: { name: string; to: Lines }[] = []
  private next = 3
  private flying = false
  /** Seconds before the banner goes back to being polite. */
  private headline = 0

  constructor(site: Site) {
    this.site = site
  }

  private say(name: string, r: Rng): Lines {
    return (SAY[name] ?? SHOP((this.site.boards.get(name)?.lines[0] ?? name)))({ ...this.scene, r })
  }
  private write(name: string, lines: Lines): void {
    this.site.boards.get(name)?.write(lines)
  }

  cast(r: Rng, time: TimeId, weather: WeatherId, wild: boolean): void {
    this.scene = { ...this.scene, time, weather }
    this.queue.length = 0
    // half way through is nobody's idea of a sign
    const torn = this.flipping?.name
    this.flipping = null
    this.headline = 0
    this.next = r.range(1, 4)
    // a new day, a new set of signs. Only the ones that changed are painted again
    for (const [name, b] of this.site.boards) {
      const to = wild && r.chance(0.6) ? this.say(name, r) : b.lines
      if (name === torn || (this.now.get(name) ?? b.lines).join() !== to.join()) this.write(name, to)
      this.now.set(name, to)
    }
  }

  /** Breaking. Goes up over the road for everybody to see. */
  news(text: string): void {
    this.headline = 9
    this.queue.unshift({ name: 'Welcome banner', to: ['BREAKING NEWS', text.toUpperCase()] })
  }

  step(h: number, wild: boolean): void {
    const { rng, events, sound } = this.site, flying = events.claimant() !== null
    if (flying && !this.flying) this.scene.flings++
    this.flying = flying
    if (this.headline > 0 && (this.headline -= h) <= 0) this.queue.push({ name: 'Welcome banner', to: this.say('Welcome banner', rng) })
    if (wild && (this.next -= h) < 0) {
      this.next = rng.range(2, 6)
      const names = [...this.site.boards.keys()], name = names[rng.int(0, names.length - 1)]
      if (name && !(name === 'Welcome banner' && this.headline > 0)) this.queue.push({ name, to: this.say(name, rng) })
    }
    const f = this.flipping
    if (!f) {
      const q = this.queue.shift()
      if (!q || (this.now.get(q.name) ?? []).join() === q.to.join()) return
      const from = this.now.get(q.name) ?? this.site.boards.get(q.name)?.lines ?? []
      this.flipping = { ...q, from, left: FLIPS, wait: 0 }
      this.now.set(q.name, q.to)
      const at = this.site.boards.get(q.name)?.at
      if (at) sound.play('typewriter', { k: 0.5, at })
      return
    }
    if ((f.wait -= h) > 0) return
    f.wait = FLIP
    f.left--
    if (f.left > 0) {
      this.site.boards.get(f.name)?.write(f.from, { next: f.to, progress: 1 - f.left / FLIPS })
    } else {
      this.write(f.name, f.to)
      this.flipping = null
    }
  }
  tally(): string[] {
    return [...this.now].map(([name, lines]) => `${name}: ${lines.join(' / ')}`)
  }
}
