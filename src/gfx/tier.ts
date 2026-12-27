export type Quality = 'high' | 'mid' | 'low'

export interface Tier {
  /** Drawing pixels per screen pixel: the most, and the least when the machine cannot keep up. */
  pixels: readonly [most: number, least: number]
  /** Millions of dots, at most. A tablet has four times as many as a phone, and nobody holds it four times as close. */
  dots: number
  /** Samples per pixel, and what is left of that on a screen with very many of them. */
  smoothing: readonly [usual: number, huge: number]
  /** The soft shade in corners: how dark, how many places to look, and how many times smaller than the picture it is worked out. */
  shade: { strength: number; taps: number; share: number }
  glow: number
  /** Shadow map: pixels across, and frames between one and the next. */
  shadow: { size: number; every: number }
  /** Things reflect the sky. */
  shiny: boolean
  /** Furniture casts shadows too. */
  fussy: boolean
  /** Metres from which you can still see what somebody keeps in their room, and who is in it. */
  nosy: number
  /** Something one metre across is drawn up to this many metres away. */
  sharp: number
  /** Metres within which everything has all its corners. Further off, nothing smaller than a pixel. */
  fine: number
  /** Share of the usual rubble, walls and furniture that comes out of a building in lumps you can trip over. */
  mess: number
}

/** What each graphics setting buys. */
export const TIERS: Record<Quality, Tier> = {
  high: { pixels: [2, 1], dots: 3.4, smoothing: [4, 4], shade: { strength: 1.6, taps: 14, share: 2 }, glow: 0.26, shadow: { size: 4096, every: 2 }, fussy: true, shiny: true, nosy: 130, sharp: 210, fine: 68, mess: 1 },
  mid: { pixels: [1.4, 0.9], dots: 1.8, smoothing: [4, 4], shade: { strength: 1.6, taps: 12, share: 2 }, glow: 0.24, shadow: { size: 2048, every: 2 }, fussy: false, shiny: false, nosy: 80, sharp: 130, fine: 60, mess: 1 },
  low: { pixels: [1.35, 0.75], dots: 1.2, smoothing: [2, 2], shade: { strength: 1.6, taps: 8, share: 4 }, glow: 0.24, shadow: { size: 2048, every: 3 }, fussy: false, shiny: false, nosy: 42, sharp: 70, fine: 24, mess: 0.5 },
}

/** While drawing fewer pixels, keep nearby details and use simpler distant
 * silhouettes. Keep the lighting and shader sample counts already in use. */
export const SCALED: Record<Quality, Tier> = {
  high: { ...TIERS.high, shade: { ...TIERS.high.shade, share: 3 }, smoothing: [2, 2], shadow: TIERS.mid.shadow, fussy: false, nosy: 48, sharp: 110, fine: 26 },
  mid: { ...TIERS.mid, shade: { ...TIERS.mid.shade, share: 3 }, smoothing: [2, 2], shadow: TIERS.low.shadow, nosy: 44, sharp: 90, fine: 24 },
  low: TIERS.low,
}

/** Settled before anything is built, and then for good: shapes are only worked out once.
 * `coarse` leaves out the edges and curves that nobody can see on a phone. `keep` holds on to every corner, for tests that look along a ray. */
export const build = { coarse: false, keep: false }
