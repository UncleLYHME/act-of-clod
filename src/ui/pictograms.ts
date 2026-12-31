import type { Symbol } from '../game/places.ts'
import { cityPaths } from './city-symbols.ts'
import { svg } from './dom.ts'

/** One set of printing plates for the fold-out and its key. */
type Plate = Symbol | keyof typeof cityPaths
const paths: Record<Plate, string> = {
  ...cityPaths,
  customs: 'M2 18a10 10 0 0 1 20 0H2Zm10 0 5-9M5 12l2 1m1-4 1 2m3-4v3m7 2-1 1',
  fuel: 'M2 21h14M4 21V3h10v18M4 10h10m0 3h2q2 0 2 2v2a2 2 0 0 0 4 0V9l-4-5m1 2v3l3 2',
  taxi: 'M9 5V2h6v3M2 17v-5l2-2 2-5h12l2 5 2 2v5H2ZM4 10h16M5 17v4h2v-4m10 0v4h2v-4M5 13.5h2m10 0h2',
  ices: 'M6 12h12l-6 10-6-10Zm0 0a3 3 0 0 1 0-6 6 6 0 0 1 12 0 3 3 0 0 1 0 6M9 6h3',
  launch: 'M2 3h20M4 3v18M20 3v18M9 3v10m6-10v10M7 13h10l-2 4H9l-2-4ZM7 21q2 1.5 5 0 3 1.5 5 0',
  post: 'M2 5h20v14H2V5Zm0 1 10 8L22 6M3 18l6-6m6 0 6 6',
  mill: 'M8 22l2-9h4l2 9H8Zm4-12L6 2 3 5l9 5 8-6-3-3-5 9 8 5 2-3-10-2-8 5-2-3 10-2Z',
  press: 'M4 21h16M6 20V6h12v14M3 6h18M12 2v9M9 2h6M8 11h8M8 15h8l-1 6H9l-1-6Z',
  repairs: 'M20 3a6 6 0 0 0-8 7l-9 8a2.6 2.6 0 0 0 3.6 3.6l8-9A6 6 0 0 0 22 5l-4 4-3-3 4-4Z',
  mower: 'M2 4h4l5 10m-3 3v-3h13v3M12 14v-4h6v4M8 21a2.5 2.5 0 1 1 0-5 2.5 2.5 0 1 1 0 5M19 21a2.5 2.5 0 1 1 0-5 2.5 2.5 0 1 1 0 5M10.5 18h6',
  duck: 'M2 10q4 3 10 1a5 5 0 1 1 8-5l2 2-3 2q-.4 9-8 9-9 0-9-9ZM7 14q3 2 6 0M16 6h.1M5 22h12',
  spin: 'M4 7a9.5 9.5 0 0 1 17 5M4 3v5h5M20 17a9.5 9.5 0 0 1-17-5M20 21v-5h-5M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  train: 'M3 16V5h7v5h8l2 6H3ZM2 5h9m4 5V6h3M6 9v2m2 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m9 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0m3-2 2 4',
  wash: 'M3 18v-5l2-2 2-4h10l2 4 2 2v5H3ZM5 11h14M6 18v3m12-3v3M6 14.5h2m8 0h2M12 1v3M6 2l1 2m11-2-1 2',
  ramp: 'M2 19h13v-5L2 19ZM4 12l-1-3 6-4 4 1 4-1 4 3m-10 2 5-2M6 12a2 2 0 1 1 4-1 2 2 0 1 1-4 1M17 8a2 2 0 1 1 4-1 2 2 0 1 1-4 1',
  clock: 'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 6v6l4 2M9 1h6',
  trampoline: 'M2 17q10 5 20 0M4 18v4m16-4v4M4 11l4-3 4 4 4-6 5-2M7 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M12 12l6 1m-6-1-3 3',
  castle: 'M3 21V8l3-5 3 5v4h6V8l3-5 3 5v13H3M9 21v-3a3 3 0 1 1 6 0v3M3 8h6M15 8h6',
  ball: 'M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 1 1 0-19M12 7l5 4-2 5H9l-2-5 5-4v-4M7 11l-4-1m14 1 4-1M9 16l-2 4m8-4 2 4',
  wheel: 'M12 2a8.6 8.6 0 1 1 0 17.2A8.6 8.6 0 1 1 12 2M6 22l6-11 6 11M12 3v8M5 7l14 8M5 15l14-8M4 22h16',
  hammer: 'M4 10l9-8 6 7-9 8-6-7zm9 5 6 7 3-3-6-7M3 16l2 2m-3 3h4',
  tins: 'M8 3h8v7H8zM3 13h7v8H3zM14 13h7v8h-7zM8 6.5h8M3 17h7m4 0h7',
  light: 'M5 22h14M8 21l2-11h4l2 11M7 10h10M8 10V5l4-3 4 3v5M1 8l4-1m14 0 4 1M9 18l6-3',
  ferry: 'M12 18V11l-9 2 3 5m6-7 9 2-3 5M6 12V6h12v6M10 6V3h4v3M2 20q2 2 5 0 2 2 5 0 2 2 5 0 2 2 5 0',
  fish: 'M2 12q7-10 15-2l5-3-1 5 1 5-5-3Q9 22 2 12zm7-5q3 5 0 10M6 12h.3',
  apple: 'M12 8C3 3 1 13 6 20q2 3 6 1 4 2 6-1C23 13 21 3 12 8zM12 8Q12 4 8 2m5 4q1-5 6-4-2 4-6 4M7 12l1-1',
  garden: 'M12 21V9m0 9Q3 18 3 10q9 0 9 8m0-3q0-9 9-9 0 9-9 9M8 22h8M12 9q-5-1-5-7 6 1 5 7',
}
const relief = new Map<Plate, Path2D>()
export const ink = (symbol: Plate): string => {
  switch (symbol) {
    case 'peak': case 'tree': case 'park': case 'market': return '#176449'
    case 'precinct': case 'book': case 'council': return '#383e7e'
    case 'house': case 'four': return '#b7381d'
    case 'office': return '#095f61'
    case 'school': case 'keys': case 'shop': return '#995014'
    case 'rose': case 'art': return '#b61555'
    case 'shed': return '#774d36'
    case 'spray': case 'quay':
    case 'fish': case 'light': case 'ferry': case 'launch': return '#116380'
    case 'garden': case 'apple': case 'ball': case 'mower': case 'mill': case 'press': return '#176449'
    case 'taxi': return '#a95c07'
    case 'customs': return '#095f61'
    case 'fuel': return '#b7381d'
    case 'post': return '#b22b24'
    case 'ices': return '#b61555'
    case 'duck': case 'spin': case 'train': case 'hammer': case 'tins': case 'wheel': return '#a93739'
    default: return '#383e7e'
  }
}

export function key(symbol: keyof typeof paths): SVGElement {
  return svg('svg', { viewBox: '0 0 24 24', width: 19, height: 19, 'aria-hidden': 'true',
    fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    svg('path', { d: paths[symbol] }))
}

export function mark(c: CanvasRenderingContext2D, symbol: Plate, x: number, z: number, r: number, colour: string): void {
  let block = relief.get(symbol)
  if (!block) { block = new Path2D(paths[symbol]); relief.set(symbol, block) }
  c.save()
  c.translate(x - r, z - r)
  c.scale(r / 12, r / 12)
  c.strokeStyle = colour
  c.lineWidth = 2.5
  c.stroke(block)
  c.restore()
}
