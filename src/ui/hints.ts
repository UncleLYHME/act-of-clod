import { isPlayStation, type Device } from '../core/input.ts'

export type Hint = readonly [string, string]
/** What is going on, as far as the buttons are concerned. */
export type Moment = { kind: 'aim' } | { kind: 'pulling' } | { kind: 'flight' | 'down'; tantrum: boolean; again: string }

/** Which button does what, in the words of whatever is being held. Touch screens have the buttons themselves. */
export function hints(device: Device, m: Moment): readonly Hint[] {
  if (device === 'touch') return []
  const pad = device === 'pad', ps = pad && isPlayStation(), key = (keys: string, xbox: string, sony = xbox): string => (ps ? sony : pad ? xbox : keys)
  if (m.kind === 'pulling') return [['Let go', 'Fling'], [key('Right mouse', 'B', '○'), 'Think again']]
  if (m.kind === 'aim') return [[key('Mouse', 'Stick'), 'Aim'], [key('Hold left mouse', 'Hold RT', 'Hold R2'), 'Pull back'], [key('Esc', 'Menu', 'Options'), 'Pause']]
  const rage: Hint[] = m.tantrum ? [[key('F', 'RB', 'R1'), 'Tantrum']] : [], flop = key('Space', 'A', '✕'), done = key('Enter', 'X', '□'), retry: Hint = [key('R', 'Y', '△'), m.again]
  if (m.kind === 'down') return [[done, 'Finish'], [flop, 'One more flop'], ...rage, retry]
  return [[key('W A S D', 'Left stick'), 'Steer'], [flop, 'Flop'], ...rage, [key('Shift', 'RT', 'R2'), 'Grab'], [key('1 2 3 4', 'D-pad'), 'Pose'], [done, 'Finish'], retry]
}
