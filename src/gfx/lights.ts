import * as THREE from 'three'
import { PUBLIC_LIGHT, surfaceUniforms } from './surface.ts'

const WIDE = 64, ROWS = 48
/** Rooms are numbered from 1; 0 is outdoors. */
export const MOST_ROOMS = PUBLIC_LIGHT - 1

/** Which lights are on in every room in town: a small picture the wall shader looks things up in. */
export class RoomLights {
  private next = PUBLIC_LIGHT
  private readonly data = new Float32Array(WIDE * ROWS * 4).fill(1)
  private readonly texture = new THREE.DataTexture(this.data, WIDE, ROWS, THREE.RGBAFormat, THREE.FloatType)

  constructor() {
    for (let i = 0; i <= MOST_ROOMS; i++) this.pool(i, 0, 0, 0, 0)
    surfaceUniforms.uRooms.value = this.texture
    this.texture.needsUpdate = true
  }
  private at(room: number, row: 0 | 1): number {
    return (Math.floor(room / WIDE) * 2 + row) * WIDE * 4 + (room % WIDE) * 4
  }
  /** One light at a landing, or a row across the building at the bay spacing. */
  fitting(at: readonly [number, number, number], yaw = 0, height = 0, spacing = 0): number {
    const i = this.next++
    if (i >= WIDE * ROWS / 2) throw new Error('Too many light fittings')
    this.set(i, Math.cos(yaw), -Math.sin(yaw), height, 1)
    this.pool(i, ...at, spacing)
    return i
  }
  /** Colour of the light, 1 being the usual, and how bright the lamp on the ceiling is. */
  set(room: number, r: number, g: number, b: number, lamp: number): void {
    const i = this.at(room, 0), d = this.data
    if (d[i] === r && d[i + 1] === g && d[i + 2] === b && d[i + 3] === lamp) return
    d[i] = r
    d[i + 1] = g
    d[i + 2] = b
    d[i + 3] = lamp
    this.texture.needsUpdate = true
  }
  /** Positive radii are local sources. Negative values mark a ceiling light with the width of the room. */
  pool(room: number, x: number, y: number, z: number, radius: number): void {
    this.data.set([x, y, z, radius], this.at(room, 1))
    this.texture.needsUpdate = true
  }
}

/** Every way a room can be lit. */
export type Mood = 'on' | 'cool' | 'off' | 'lamp' | 'telly' | 'dodgy' | 'candle' | 'party' | 'fire' | 'torch'
const { sin, floor, max } = Math
const noise = (n: number): number => { const x = sin(n * 127.1) * 43758.5; return x - floor(x) }
const HUES = [[1.5, 0.3, 0.9], [0.3, 0.9, 1.6], [1.5, 1.1, 0.2], [0.5, 1.5, 0.4], [1.1, 0.4, 1.6]] as const
/** Moods whose light comes from one spot. */
export const POOLED: ReadonlySet<Mood> = new Set<Mood>(['lamp', 'telly', 'candle', 'fire', 'torch'])

export interface Light { r: number; g: number; b: number; lamp: number }
/** The light in a room at a moment. `seed` keeps two bad bulbs from flickering together. */
export function shine(mood: Mood, t: number, seed: number, out: Light): Light {
  const put = (r: number, g: number, b: number, lamp: number): Light => { out.r = r; out.g = g; out.b = b; out.lamp = lamp; return out }
  switch (mood) {
    case 'on': return put(1, 1, 1, 1)
    case 'cool': return put(0.86, 0.98, 1.16, 1)
    case 'off': return put(0, 0, 0, 0)
    case 'lamp': return put(1.75, 1.3, 0.75, 0)
    case 'telly': { const k = 0.75 + 0.55 * noise(floor(t * 5 + seed * 7) + seed), h = noise(floor(t * 0.7 + seed * 3)); return put((0.45 + h * 0.5) * k, 0.8 * k, (1.7 - h * 0.6) * k, 0) }
    // A slow brownout, with long stretches at full strength. This light can
    // fill the screen once the player walks through the door.
    case 'dodgy': {
      const dip = max(0, sin(t * 0.94 + seed * 3)) ** 4
      const k = 1 - 0.36 * dip * (0.5 + 0.5 * sin(t * 9.4 + seed))
      return put(0.9 * k, k, 1.1 * k, k)
    }
    case 'candle': { const k = 0.8 + 0.2 * sin(t * 9 + seed) * sin(t * 13.7 + seed * 2); return put(1.7 * k, 0.95 * k, 0.4 * k, 0) }
    case 'party': { const i = floor(t * 2.1 + seed), c = HUES[i % HUES.length] ?? HUES[0], k = 0.55 + 0.6 * (1 - ((t * 2.1 + seed) % 1)); return put(c[0] * k, c[1] * k, c[2] * k, k) }
    case 'fire': { const k = 0.9 + 0.5 * noise(floor(t * 14 + seed)); return put(2.1 * k, 0.85 * k, 0.2 * k, 0) }
    case 'torch': { const k = max(0, sin(t * 1.1 + seed)); return put(0.5 + k, 0.55 + k, 0.5 + k * 0.9, 0) }
    default: { const never: never = mood; throw new Error(String(never)) }
  }
}
/** Bulbs take a moment. True while there is anything to see. */
export function warm(from: Light, to: Light, dt: number): boolean {
  const r = to.r - from.r, g = to.g - from.g, b = to.b - from.b, lamp = to.lamp - from.lamp, k = 1 - Math.exp(-22 * dt)
  if (Math.abs(r) + Math.abs(g) + Math.abs(b) + Math.abs(lamp) < 0.004) {
    if (r || g || b || lamp) Object.assign(from, to)
    return false
  }
  from.r += r * k
  from.g += g * k
  from.b += b * k
  from.lamp += lamp * k
  return true
}
