import type { TimeId, WeatherId } from '../rules/conditions.ts'

const HEADLINE: Record<WeatherId, string> = {
  clear: 'FINE FOR FLYING', snow: 'SNOW DAY', rain: 'DUCK WEATHER', fog: 'THICK FOG', storm: 'HOLD ON TIGHT',
}

/** Channel 6, Lower Premium. One little weather bulletin for all the
 * televisions, redrawn only while somebody can see a working set. */
export function forecast(g: CanvasRenderingContext2D, time: TimeId, weather: WeatherId, t: number): void {
  const night = time === 'night', snow = weather === 'snow'
  const fill = (color: string, x: number, y: number, w: number, h: number): void => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  const oval = (color: string, x: number, y: number, w: number, h: number): void => {
    g.fillStyle = color
    g.beginPath()
    g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI)
    g.fill()
  }
  const text = (word: string, size: number, x: number, y: number, max: number): void => {
    g.font = size + 'px "Bowlby One", sans-serif'
    g.fillStyle = '#fff8de'
    g.fillText(word, x, y, max)
  }
  const ink = '#152440', gold = '#ffce36'
  fill(night ? '#20345c' : weather !== 'clear' ? '#65899f' : time === 'sunset' ? '#ef8363' : '#47aec5', 0, 0, 384, 216)
  oval(night ? '#fff6cf' : gold, 282, 68, 42, 42)
  for (let i = 0; i < 3; i++) {
    const x = ((t * 11 + 170 * i + 72) % 570) - 90, y = 28 + (i % 2) * 47
    const cloud = weather === 'storm' ? '#404a69' : night ? '#476088' : '#e6f3ee'
    oval(cloud, x, y, 54, 12)
    oval(cloud, x + 6, y - 10, 27, 19)
    oval(cloud, x - 17, y - 7, 19, 13)
  }
  for (let i = 0; i < 14; i++) {
    const x = i * 28, y = 84 + (i * 61) % 49
    fill(i % 3 ? '#344268' : ink, x, y, 31, 100)
    for (let k = 0; k < 3; k++) fill('#e7b276', x + 6 + 6 * k, y + 9, 4, 7)
  }
  if (weather === 'fog') for (let i = 0; i < 5; i++) {
    oval('#e1e7ed99', 185 + 65 * Math.sin(t * 0.55 + i), 65 + i * 20, 229, 15)
  }
  if (snow || weather === 'rain' || weather === 'storm') for (let i = 0; i < 35; i++) {
    const x = (i * 137 + t * 26) % 384, y = (i * 73 + t * (snow ? 48 : 146)) % 190
    if (snow) oval('#fff', x, y, 3, 3)
    else fill('#cbe8ff', x, y, 2, 13)
  }
  // The duck from the fountain, in a borrowed dinner jacket.
  const bob = Math.sin(t * 3) * 3
  oval(ink, 134, 165, 83, 44)
  oval('#ffbc2c', 136, 81 + bob, 60, 60)
  oval(gold, 141, 77 + bob, 53, 55)
  oval('#ff8129', 191, 99 + bob, 41, 14)
  oval('#ff9742', 193, 92 + bob, 44, 10)
  oval(ink, 158, 71 + bob, 7, 10)
  oval('#fff', 160, 68 + bob, 2, 3)
  for (const e of [-1, 1]) oval('#cf3c3f', 144 + e * 15, 139 + bob, 16, 11)
  oval('#90283e', 144, 139 + bob, 8, 8)
  fill('#cb363d', 12, 11, 51, 46)
  text('6', 39, 22, 48, 35)
  fill(ink, 0, 161, 384, 55)
  fill(gold, 0, 161, 384, 6)
  text(HEADLINE[weather], 34, 14, 205, 355)
}
