/** What sort of day it is. Chosen before a game, kept for the next one. */
export const TIMES = {
  morning: { name: 'Morning', text: 'The town is getting up. Joggers have been up for hours.' },
  day: { name: 'Day', text: 'Everybody is out. Good light for bad ideas.' },
  sunset: { name: 'Sunset', text: 'Everybody is on the way home, and so are you.' },
  night: { name: 'Night', text: 'Quiet streets, night owls and burglars.' },
} as const
export type TimeId = keyof typeof TIMES

export interface Weather {
  name: string
  text: string
  /** Share of the usual friction on the ground and on whoever is sliding along it. */
  grip: number
  /** Sideways push, in metres per second every second. */
  wind: number
  /** Seconds between strikes, or 0. */
  lightning: number
}
export const WEATHER = {
  clear: { name: 'Clear', text: 'Nothing in the way but the town.', grip: 1, wind: 0, lightning: 0 },
  rain: { name: 'Rain', text: 'Slippery. Whoever is out has an umbrella.', grip: 0.35, wind: 0, lightning: 0 },
  snow: { name: 'Snow', text: 'Ice everywhere. Most people stay in and watch.', grip: 0.12, wind: 0, lightning: 0 },
  fog: { name: 'Fog', text: 'You will not see it coming.', grip: 1, wind: 0, lightning: 0 },
  storm: { name: 'Storm', text: 'Empty streets. Wind pushes you about and lightning blows things up.', grip: 0.45, wind: 3.4, lightning: 4.5 },
} as const satisfies Record<string, Weather>
export type WeatherId = keyof typeof WEATHER

export const TIME_IDS = Object.keys(TIMES) as TimeId[]
export const WEATHER_IDS = Object.keys(WEATHER) as WeatherId[]
export const isTime = (v: unknown): v is TimeId => TIME_IDS.some((t) => t === v)
export const isWeather = (v: unknown): v is WeatherId => WEATHER_IDS.some((w) => w === v)
