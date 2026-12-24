export interface Note { kind: 'new' | 'better' | 'fixed'; text: string }
export interface Release {
  /** As on screen: the one in package.json, without a trailing `.0`. */
  version: string
  /** Year, month, day. */
  date: string
  title: string
  notes: readonly Note[]
}

/** What players are told about each version, newest first. The newest has to be the one in package.json; test/releases.test.ts checks. */
export const RELEASES: readonly [Release, ...Release[]] = [
  {
    version: '0.2', date: '2026-12-24', title: 'That sounded expensive',
    notes: [
      { kind: 'better', text: 'The sling creaks as you pull. Everyone has a fresh way of screaming on the way out.' },
      { kind: 'better', text: 'You can hear the hinges rattle after you hit a door and the little bits of glass land after a window goes.' },
      { kind: 'better', text: 'Less wind in your ears and more room for the sound of money coming in, even when a whole street comes down.' },
    ],
  },
  {
    version: '0.1', date: '2026-12-23', title: 'You can get off now',
    notes: [
      { kind: 'new', text: 'Get off the sling and walk. Run, jump, barge through doors, throw yourself at things, ride on the tram. Everybody walks in their own way.' },
      { kind: 'new', text: 'Walk it off: after a fling, get up and carry on from where you landed.' },
      { kind: 'new', text: 'This page. A red dot by the version number means there is something on it you have not read.' },
      { kind: 'better', text: 'Damage pays about a quarter more.' },
      { kind: 'better', text: 'Secrets pay the moment you find them.' },
      { kind: 'better', text: 'Trampolines, the duck, the bouncy castle and clouds throw you up properly every time.' },
      { kind: 'fixed', text: 'You are no longer paid, or blamed, for accidents you had nothing to do with.' },
      { kind: 'fixed', text: 'Playing in two tabs no longer loses the progress of one of them.' },
    ],
  },
]
/** Whether there is anything to tell somebody who last read about version `read`. Not on the first day: then all of it is new. */
export const unread = (read: string, flings: number): boolean => flings > 0 && read !== RELEASES[0].version
