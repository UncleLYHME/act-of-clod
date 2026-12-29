import type { TimeId, WeatherId } from '../rules/conditions.ts'
import type { Cover } from '../rules/cover.ts'
import { svg } from './dom.ts'

export type IconName = Cover | TimeId | WeatherId | 'headlights'

const SUN = 'M11 0h2v4h-2zM11 20h2v4h-2zM0 11h4v2H0zM20 11h4v2h-4zM3 4.500 4.500 3 7.300 5.800 5.800 7.300zM19.500 3 21 4.500 18.200 7.300 16.700 5.800zM3 19.500 5.800 16.700 7.300 18.200 4.500 21zM21 19.500 19.500 21 16.700 18.200 18.200 16.700z', CLOUD = 'M7 14a4.500 4.500 0 0 1-.500-9A6 6 0 0 1 18 5.500 4.300 4.300 0 0 1 17.500 14z'
const PATHS: Record<IconName, string> = {
  headlights: 'M12 4h2a8 8 0 0 1 0 16h-2Q8 12 12 4zm1.6 2.3Q11 12 13.6 17.7h.4a5.7 5.7 0 0 0 0-11.4zM1 8l7-3 .8 2L1.8 10zm0 5 7-3 .8 2-7 3zm0 5 7-3 .8 2-7 3z',
  morning: 'M12 9a6 6 0 0 1 6 6H6a6 6 0 0 1 6-6zM1 17h22v2.500H1zM11 2l-4 4h3v2h4V6h3l-4-4zM1.500 9l3 1.500-1 2-3-1.500zM22.500 9l1 2-3 1.500-1-2z',
  day: `${SUN}M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12z`,
  sunset: 'M12 9a6 6 0 0 1 6 6H6a6 6 0 0 1 6-6zM1 17h22v2.500H1zM4 21h16v2H4zM12 8 8 4h3V1h2v3h3zM1.500 9l3 1.500-1 2-3-1.500zM22.500 9l1 2-3 1.500-1-2z',
  night: 'M14 2a10 10 0 1 0 8 14A9 9 0 0 1 14 2zM19 3l.800 2.200L22 6l-2.200.800L19 9l-.800-2.200L16 6l2.200-.800z',
  clear: 'M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14z',
  rain: `${CLOUD}M7 16h2l-2 6H5zM12 16h2l-2 6h-2zM17 16h2l-2 6h-2z`,
  snow: 'M11 1h2v22h-2zM2 6l1-1.700 19 11.400-1 1.700zM21 6.300 2.900 17.400 2 15.700 20 4.600zM8.500 3 12 6.500 15.500 3v2.800L12 9 8.500 5.800zM8.500 21 12 17.500l3.500 3.500v-2.800L12 15l-3.500 3.200z',
  fog: 'M2 5h14v2.500H2zM6 10h16v2.500H6zM1 15h15v2.500H1zM8 20h13v2.500H8zM18 5h4v2.500h-4z',
  storm: `${CLOUD}M11 13h4l-2 4h3l-6 7 1.500-5H9z`,
  motor: 'M2 15v-4l3-1 2-5h10l2 5 3 1v4h-2a3 3 0 0 1-6 0h-4a3 3 0 0 1-6 0zM8 7l-1 3h4V7zm5 0v3h4l-1-3z',
  glass: 'M3 2h18v20H3zm2 2v7l4-2 1 4 2-6 7 1V4zm0 10v6h6l-1-4zm14-4-6 0-1 5 3 5h4z',
  food: 'M12 2C6 2 2 6 2 12s4 10 10 10 10-4 10-10S18 2 12 2zm0 7a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  people: 'M12 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM3 9l5 3h8l5-3 1 2-6 4v7h-3v-5h-2v5H8v-7l-6-4z',
  street: 'M9 2h6l1 3h-1v14h3v3H6v-3h3V5H8z',
  building: 'M3 22V3h12v5h6v14h-7v-5h-3v5zM6 6v3h2V6zm4 0v3h2V6zm-4 5v3h2v-3zm4 0v3h2v-3zm7 0v3h2v-3z',
  contents: 'M3 9a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2a3 3 0 0 0-3 3H6a3 3 0 0 0-3-3zM1 13h3v3h16v-3h3v6h-2v2h-3v-2H6v2H3v-2H1z',
  hazard: 'M12 1l2.5 6L21 4l-3 6 6 2-6 3 3 6-6.500-3L12 23l-2.500-5L3 21l3-6-6-3 6-2-3-6 6.500 3z',
}

/** Small picture of what just got hit, or of what it is like outside. */
export const icon = (c: IconName): SVGElement => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: PATHS[c], 'fill-rule': 'evenodd' }))
