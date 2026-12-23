export type ModeId = 'single' | 'annual' | 'strike'

export interface Mode {
  id: ModeId
  name: string
  pitch: string
  flings: number
  /** Does the town stay broken between flings? */
  keepsDamage: boolean
}

export const MODES: Record<ModeId, Mode> = {
  single: { id: 'single', name: 'One fling', pitch: 'Get thrown once. Break as much as you can.', flings: 1, keepsDamage: false },
  annual: { id: 'annual', name: 'Five flings', pitch: 'Five goes at the same town. Nothing gets mended in between.', flings: 5, keepsDamage: true },
  strike: { id: 'strike', name: 'Bowling', pitch: 'Knock over the ten protesters in the plaza. You get three flings.', flings: 3, keepsDamage: true },
}
export const isMode = (v: unknown): v is ModeId => Object.keys(MODES).some((m) => m === v)
export const SKITTLE_BONUS = 2500
