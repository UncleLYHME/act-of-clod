import { garages, highlights, platforms, stations, type CityStop } from '../game/city-stops.ts'
import type { Guide } from '../game/guide.ts'
import { EAST, NORTH, SOUTH } from '../world/city/terrain.ts'
import { blocksInk } from './blocks-ink.ts'
import { ink, mark } from './pictograms.ts'
import { watershed } from './watershed.ts'

const LEFT = 80, SKY = '#1c2444', PAPER = '#fff4d7', GOLD = '#ffd447'
const POCKET = [...platforms, ...stations, ...garages, ...highlights]
const density = 1.5
let map: HTMLCanvasElement | undefined

/** Both atlases use the same ink. Cache only the unchanging paper.
 * Traffic, the player, opening hours and pins are drawn on top. */
export function cityBase(c: CanvasRenderingContext2D) {
  const width = EAST - LEFT, height = SOUTH - NORTH
  if (!map) {
    const sheet = document.createElement('canvas')
    sheet.width = width * density
    sheet.height = height * density
    const brush = sheet.getContext('2d')
    if (!brush) return
    brush.scale(density, density)
    brush.translate(-LEFT, -NORTH)
    watershed(brush)
    blocksInk(brush)
    map = sheet
  }
  c.drawImage(map, LEFT, NORTH, width, height)
}

export const colour = (a: CityStop) => a.platform
  ? '#' + a.platform.line.colour.toString(16).padStart(6, '0') : ink(a.icon)

export function localStops(c: CanvasRenderingContext2D, g: Guide) {
  const { x, z } = g.at
  const pin = g.target && 'icon' in g.target ? g.target : undefined
  for (const a of POCKET) {
    if (a === pin || Math.abs(a.front.x - x) > 48 || Math.abs(a.front.z - z) > 48) continue
    if (a.icon === 'repairs' && !g.gear || !g.available(a)) continue
    stop(a)
  }
  if (pin && g.metres(pin) < 48) stop(pin)
  function stop(p: CityStop) {
    const chosen = p === pin, r = chosen ? 3.65 : 3.04
    c.save()
    c.translate(p.front.x, p.front.z)
    c.rotate(g.heading)
    c.strokeStyle = chosen ? SKY : PAPER
    c.fillStyle = chosen ? GOLD : colour(p)
    c.lineWidth = .43
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    mark(c, p.icon, 0, 0, r * .788, chosen ? SKY : PAPER)
    c.restore()
  }
}
