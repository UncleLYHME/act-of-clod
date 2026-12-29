/** A place keeps its map symbol even if it moves or changes its name.
 * Completion comes from the activity itself, never the navigation pin. */
export const OUTINGS = {
  clock: 'peal', castle: 'castle', ball: 'goal', apple: 'orchard', garden: 'glasshouse', trampoline: 'trampoline',
  mower: 'mown', ramp: 'stunt', wash: 'wash', train: 'shortline', duck: 'duckshot', spin: 'whirl',
  wheel: 'skywheel', hammer: 'striker', tins: 'tins', ferry: 'ferry', light: 'foghorn', fish: 'packed',
  mill: 'grist', press: 'pressed', post: 'airmail', launch: 'launch', ices: 'served', taxi: 'shift',
} as const

export type Outing = keyof typeof OUTINGS
export const isOuting = (value: unknown): value is Outing => typeof value === 'string' && Object.hasOwn(OUTINGS, value)
const places = Object.keys(OUTINGS).filter(isOuting)
export const PRIZES = [{ at: 6, fee: 2500 }, { at: 12, fee: 5000 }, { at: places.length, fee: 10000 }]

/** A few things can finish on the same frame. Keep every new stamp
 * and pay for crossing a threshold even if we pass it by two. */
export function collect(done: readonly Outing[], marks: ReadonlySet<string>): { stamps: Outing[]; fee: number } | null {
  const fresh = places.filter(id => marks.has(OUTINGS[id]) && !done.includes(id))
  if (!fresh.length) return null
  const stamps = [...done, ...fresh]
  let fee = 0
  for (const prize of PRIZES) if (done.length < prize.at && stamps.length >= prize.at) fee += prize.fee
  return { stamps, fee }
}
