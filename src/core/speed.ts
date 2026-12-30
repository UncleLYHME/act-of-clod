/** The simulation uses metres per second. The dash and dare targets use km/h.
 * Only change units at the point where a player reads a speed. */
export const speedIn = (kph: number, mph = false): number => mph ? kph / 1.609344 : kph
export const speedUnit = (mph = false): string => mph ? 'mph' : 'km/h'
export const speedText = (mps: number, mph = false): string =>
  Math.round(speedIn(mps * 3.6, mph)) + '\u00a0' + speedUnit(mph)
