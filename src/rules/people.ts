import type { Gear } from './gear.ts'

/** Who can be thrown, what they cost to hire, and what they are good and bad at. Looks are in actor/outfits.ts. */
export interface Trait {
  /** Paid once, by whoever is in the chair. Gary comes with the building. */
  fee: number
  shop: string
  pro: string
  con: string
  gear: Partial<Gear>
}
export const PEOPLE = {
  gary: { fee: 0, shop: 'Lost Property', pro: 'Fills in forms well: paid 10% more', con: 'Out of shape: flops 15% weaker', gear: { tip: 0.1, spring: 0.85 } },
  nana: { fee: 30000, shop: 'Jumble Sale', pro: 'Light: falls 20% slower, steers 20% better', con: 'Brittle: injured 40% faster', gear: { glide: 0.2, steer: 1.2, soft: 1.4 } },
  dusty: { fee: 90000, shop: 'Props Department', pro: 'Professional: 8% faster, extra tantrum', con: 'Uninsured: paid 15% less', gear: { boost: 1.08, tantrums: 1, tip: -0.15 } },
  unit: { fee: 200000, shop: 'Spare Parts', pro: 'Solid: walls 25% easier, hurt 30% less', con: 'Heavy: steers 30% worse, falls faster', gear: { breach: 0.75, soft: 0.7, steer: 0.7, glide: -0.1 } },
} satisfies Record<string, Trait>

export type PersonId = keyof typeof PEOPLE
export const PERSON_IDS = Object.keys(PEOPLE).filter((k): k is PersonId => k in PEOPLE)
export const isPerson = (v: unknown): v is PersonId => typeof v === 'string' && Object.hasOwn(PEOPLE, v)
