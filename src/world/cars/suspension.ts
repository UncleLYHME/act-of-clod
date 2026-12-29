/** Distances in metres, measured from the height of an intact wheel. */
export const hubRadius = (truck: boolean): number => truck ? .173 : .146

/** Tyres are ordered left rear, left front, right rear, right front.
 * A missing wheel drops its corner and loads both adjacent springs.
 * Opposite corners have to sum to the same drop on level ground, even
 * for two diagonal losses. Keep the floor pan above the road. */
function drop(wheels: readonly number[], i: number, travel: number): number {
  const lost = wheels[i] === 1, opposite = wheels[i ^ 3] === 1
  return lost === opposite ? travel : lost ? 2 * travel : 0
}

/** Only for a car with at least one wheel missing. The rounded physics
 * contacts are inset to clear kerbs. Continue the body slope out to
 * the wheel face so both the tyre and exposed disc meet the ground. */
export function suspension(wheels: readonly number[], i: number, truck: boolean, radius: number, inset: number, face: number) {
  const stroke = truck ? .084 : .056
  const fall = drop(wheels, i, stroke)
  const roll = (fall - drop(wheels, i ^ 2, stroke)) / (2 * inset)
  const contact = fall - (wheels[i] === 1 ? radius - hubRadius(truck) : 0)
  return { contact, wheel: contact + roll * (face - inset) }
}
