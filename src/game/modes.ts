export type ModeId = 'single' | 'annual' | 'strike' | 'roam'

export interface Mode {
  id: ModeId
  name: string
  pitch: string
  flings: number
  /** Does the town stay broken between flings? */
  keepsDamage: boolean
}

export const MODES: Record<ModeId, Mode> = {
  single: { id: 'single', name: 'One fling', pitch: 'One shot. Break as much as you can.', flings: 1, keepsDamage: false },
  annual: { id: 'annual', name: 'Five flings', pitch: 'Five goes. The damage stays.', flings: 5, keepsDamage: true },
  strike: { id: 'strike', name: 'Bowling', pitch: 'Three flings to topple ten protesters.', flings: 3, keepsDamage: true },
  roam: { id: 'roam', name: 'Free roam', pitch: 'Drive, visit 24 addresses or race a route.', flings: 1, keepsDamage: false },
}
export const isMode = (v: unknown): v is ModeId => Object.keys(MODES).some((m) => m === v)
export const SKITTLE_BONUS = 2500
