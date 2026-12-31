import type { Site } from '../context.ts'
import type { Grist } from '../mill/grist.ts'
import type { Rounds } from './rounds.ts'

const E = Math.PI / 2, W = -E, N = Math.PI

export function millHands(s: Site, r: Rounds, grist: Grist): void {
  r.add(s, { name: 'Miller', dress: { hat: 'cap', coat: 0x9acaca, legs: 0x51453c, garment: 'apron', build: 3 },
    stops: [[-51.115, -131.476, -1.05, 'lookout']], welcome: 'present',
    working: () => grist.load > .4 ? 'gawp' : undefined })
  r.add(s, { name: 'Grain porter', dress: { hat: 'bobble', coat: 0xc24837, legs: 0x143949, garment: 'dungarees', build: 4 },
    stops: [[-65.42, -133.99, N, 'peer', 2.49, 'sack'], [-65.28, -129.23], [-58.072, -129.21],
      [-56.4, -129.04], [-55.574, -128.149, 0, 'peer', 2.26, 'none'], [-56.7, -128.93],
      [-65.19, -128.886], [-65.42, -132.87]], speed: 1.465 })
  r.add(s, { name: 'Weigh clerk', dress: { hat: 'glasses', coat: 0xf1ca52, garment: 'tie', prop: 'paper', build: 1 },
    stops: [[-63.751, -135.782, -1.717, 'read', 7.31], [-63.73, -137.51, N, 'lookout', 3.96],
      [-63.711, -133.431, W, 'point', 3.08]] })
  r.add(s, { name: 'Field hand', dress: { hat: 'sun', coat: 0x437b68, garment: 'dungarees', build: 5 },
    stops: [[-60.12, -119, W, 'peer', 3.12], [-60.19, -125.04, W, 'scratch', 2.79],
      [-60.26, -121.55, W, 'lookout', 1.762]], welcome: 'wave' })
  r.add(s, { name: 'Sightseer', dress: { hat: 'cap', coat: 0xf89448, garment: 'rucksack', prop: 'phone' },
    stops: [[-43.18, -141.239, -.96, 'film', 4.88], [-55.46, -141.622, .21, 'text', 5.43],
      [-63.95, -141.39, .43, 'film', 5.35], [-51.07, -141.291, E, 'text', 2.08]] })
}

/** Keep each activity on its own side of the tram and the car wash.
 * On the return leg, runners use the other side of the gravel path. */
export function avenues(s: Site, r: Rounds): void {
  for (const side of [-1, 1]) {
    const walk = 94.57 * side, face = side * E, inward = -face
    const jog = (a: number, b: number, shade: number) => r.add(s, {
      name: 'Parkway runner', dress: { hat: 'headphones', coat: shade, shorts: true, garment: 'bib', build: 1 },
      stops: [[walk - .421, a, 0, 'stretch', 3.68], [walk - .421, b, N, 'puff', 4.71],
        [walk + .421, b - .742], [walk + .421, a + .53]], speed: side > 0 ? 3.21 : 3.52,
    })
    jog(-121, side > 0 ? -74 : -61, 0xd0414b)
    jog(33, 87, 0x159aaf)
    r.add(s, { name: side < 0 ? 'Stunt photographer' : 'Valet', dress: side < 0 ?
      { hat: 'glasses', coat: 0x168488, prop: 'phone' } : { hat: 'cap', garment: 'hivis', coat: 0xe76e2f },
      stops: [[walk, -44.71, face, side < 0 ? 'film' : 'hail', 4.91], [walk + .18, -53.8, face, 'lookout', 3.1],
        [walk + .41, -26.1, inward, side < 0 ? 'text' : 'wave', 4.71]] })
    r.add(s, { name: 'Street sweeper', dress: { hat: 'cap', coat: 0x356e59, garment: 'hivis', prop: 'broom', build: 0 },
      stops: [[walk, side > 0 ? 19.23 : 12.91, inward, 'sweep', 6.472], [walk, 24.833, inward, 'sweep', 4.863],
        [walk, side > 0 ? 21.56 : 17.941, face, 'scratch', 2.337], [walk, side > 0 ? 27.88 : 3.7, face, 'sweep', 4.92]] })
    r.add(s, { name: 'Harbour visitor', dress: { hat: 'sun', coat: 0xc75280, garment: 'dress', prop: 'bags', build: 5 },
      stops: [[side * 74.77, -97, N, 'lookout', 2.4], [side * 74.86, -128, inward, 'gawp', 3.76],
        [side * 74.992, -108.4, inward, 'scratch', 2.98], [side * 74.44, -83.44, inward, 'present', 3.26]] })
    r.add(s, { name: 'Allotment holder', dress: { hat: 'cap', coat: 0x486c97, garment: 'dungarees', prop: 'sack', build: 3 },
      stops: [[side * 74.71, 33.48, inward, 'lookout', 2.1], [side * 74.89, 6.3, face, 'scratch', 1.78],
        [side * 74.82, 49.84, inward, 'peer', 5.62]] })
  }
}
