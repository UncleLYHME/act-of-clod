import type { PersonId } from '../rules/people.ts'

export interface Outfit {
  id: PersonId
  name: string
  job: string
  skin: number
  shirt: number
  sleeve: 'short' | 'long'
  trousers: number
  shoes: number
  hair: number
  accent: number
  belly: number
  head: 'combover' | 'bun' | 'helmet' | 'dummy'
  torso: 'office' | 'cardigan' | 'jumpsuit' | 'dummy'
  gloves?: number
}

export const OUTFITS: readonly [Outfit, ...Outfit[]] = [
  { id: 'gary', name: 'Gary Clod', job: 'Claims, 19 years', skin: 0xe3a27c, shirt: 0xd9e2e0, sleeve: 'short', trousers: 0x3a4a78, shoes: 0x6b3a22, hair: 0x6e3b1e, accent: 0xd63a2f, belly: 1.12, head: 'combover', torso: 'office' },
  { id: 'nana', name: 'Nana Clod', job: 'Pensions, against advice', skin: 0xd99a80, shirt: 0x9d6bb5, sleeve: 'long', trousers: 0x5c6f52, shoes: 0xd9617f, hair: 0xc9c6cf, accent: 0xefe3cc, belly: 1.05, head: 'bun', torso: 'cardigan' },
  { id: 'dusty', name: 'Dusty Clod', job: 'Stunt Department, uninsured', skin: 0x8a5638, shirt: 0xdfe0da, sleeve: 'long', trousers: 0xdfe0da, shoes: 0xc93434, hair: 0x231a1c, accent: 0x2b59b8, belly: 0.95, head: 'helmet', torso: 'jumpsuit', gloves: 0xc93434 },
  { id: 'unit', name: 'Unit 4', job: 'Testing. Has seen things', skin: 0xe3b23a, shirt: 0xe3b23a, sleeve: 'long', trousers: 0xe3b23a, shoes: 0x33353f, hair: 0x33353f, accent: 0x2a2c36, belly: 0.96, head: 'dummy', torso: 'dummy' },
]

export const outfitOf = (id: PersonId): Outfit => OUTFITS.find((o) => o.id === id) ?? OUTFITS[0]
