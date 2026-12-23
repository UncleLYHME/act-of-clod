/** What people and clothes change. 1 is normal for everything except `glide`, `tip` and `tantrums`, which start at 0. */
export interface Gear {
  /** Launch speed. */
  boost: number
  /** Speed needed to go through a wall. Lower is better. */
  breach: number
  /** Control in the air. */
  steer: number
  /** Strength of a flop. */
  spring: number
  /** How quickly injuries add up. Lower is better. */
  soft: number
  /** Share of gravity that no longer applies. Below zero for the heavy. */
  glide: number
  /** Extra share of every payout. Below zero for the uninsured. */
  tip: number
  tantrums: number
}
export const plainGear = (): Gear => ({ boost: 1, breach: 1, steer: 1, spring: 1, soft: 1, glide: 0, tip: 0, tantrums: 0 })

export function addGear(g: Gear, d: Partial<Gear>): void {
  g.boost *= d.boost ?? 1
  g.breach *= d.breach ?? 1
  g.steer *= d.steer ?? 1
  g.spring *= d.spring ?? 1
  g.soft *= d.soft ?? 1
  g.glide += d.glide ?? 0
  g.tip += d.tip ?? 0
  g.tantrums += d.tantrums ?? 0
}
