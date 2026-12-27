import type { ItemKey } from './rooms/items.ts'

interface SecretRoom {
  name: string
  secret: string
  value: number
  paper: number
  /** [item, across -1..1, distance from the front of the room, turn, height off the floor] */
  put: readonly (readonly [ItemKey, number, number, number, number?])[]
}

/** Rooms that are not picked at random. The glow of the wallpaper is the only hint from outside. */
const PLACES: Record<string, SecretRoom> = {
  '3 Excess Avenue|1|0|2': { name: 'Tuesday Night Fever', secret: 'disco', value: 900, paper: 0xb04fd0, put: [['disco', 0, 3.2, 0], ['speaker', -0.75, 4.18, 0], ['speaker', 0.75, 4.18, 0]] },
  'Hotel Precarious|2|0|2': { name: 'One cat too many', secret: 'cats', value: 900, paper: 0x7fd0a0, put: [['cat', -0.8, 1.58, 0.4], ['cat', -0.4, 2.32, 1], ['cat', 0, 1.57, -0.3], ['cat', 0.4, 2.32, 2], ['cat', 0.8, 1.62, 3],
    ['cat', -0.74, 3.15, 0], ['cat', 0, 3.03, 1.4], ['cat', 0.74, 3.23, -1], ['sofa', 0, 4.15, 0], ['cat', 0.1, 4.15, 0, 0.86]] },
  '4 Excess Avenue|2|0|2': { name: 'No pets clause', secret: 'shark', value: 900, paper: 0x3fa0d0, put: [['shark', 0, 3.4, 0]] },
  '1 Excess Avenue|2|0|3': { name: 'Cellar, wrong floor', secret: 'press', value: 1200, paper: 0x5fb060, put: [['press', 0, 3, 0], ['chest', -0.7, 4, 0.3]] },
  'Hotel Precarious|1|0|4': { name: 'Amateur Pyrotechnics Society', secret: 'tnt', value: 900, paper: 0xe07030, put: [['tnt', -0.62, 2.74, 0.2], ['tnt', 0.62, 3.49, -0.3], ['gas', -0.54, 3.92, 0]] },
  'Flatpack Court|2|0|3': { name: 'Church of the Great Quack', secret: 'ducks', value: 1000, paper: 0xf0c040, put: [['idol', 0, 3.97, 0], ['duckling', -0.6, 2.4, 0], ['duckling', -0.2, 2.4, 0], ['duckling', 0.2, 2.4, 0], ['duckling', 0.6, 2.4, 0], ['duckling', -0.4, 3.1, 0], ['duckling', 0, 3.1, 0], ['duckling', 0.4, 3.1, 0]] },
  '3 Backlash Lane|1|0|4': { name: 'Committee for Outer Space', secret: 'saucer', value: 1200, paper: 0x40d0a0, put: [['saucer', 0, 3.2, 0]] },
  '3 Backlash Lane|2|0|5': { name: 'The other claimant', secret: 'model', value: 900, paper: 0xf08060, put: [['model', 0, 3, 0], ['desk', 0.6, 4.1, 0]] },
  'Flatpack Court|1|0|2': { name: 'Goose Airbnb', secret: 'goose', value: 900, paper: 0xf0f0c0, put: [['bed', -0.74, 3.26, 0], ['tank', 0.91, 2.2, 0]] },
}

export const secretRoom = (building: string, c: number, r: number, f: number): SecretRoom | undefined => PLACES[`${building}|${c}|${r}|${f}`]
export const SECRET_ROOMS = PLACES
