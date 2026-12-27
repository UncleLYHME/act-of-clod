/** Cameras and the sun only look at the first. AWAY: too far off to bother with. POOLED: drawn by a `Pool`, together with everybody else. */
export const LAYER = { shown: 0, away: 1, pooled: 2, portrait: 3, foreground: 4 } as const
