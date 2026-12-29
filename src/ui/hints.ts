import type { Ride } from '../game/ride.ts'
import { isPlayStation, type Device } from '../core/input.ts'

export type Hint = readonly [key: string, label: string, keep?: boolean]
/** What is going on, as far as the buttons are concerned. */
export type Moment = { kind: 'boarding' } | { kind: 'aim'; off: boolean } | { kind: 'foot'; ride?: Ride; headlights?: boolean; car?: 'Get in' | 'Exit' | 'Open' | 'Close' | 'Mow' | 'Let go' | null; inside?: boolean; highDive?: boolean } | { kind: 'pulling' } | { kind: 'flight' | 'down'; tantrum: boolean; again: string }

/** Which button does what, in the words of whatever is being held. Touch screens have the buttons themselves. */
export function hints(device: Device, m: Moment): readonly Hint[] {
  if (device === 'touch' || m.kind === 'boarding') return []
  const pad = device === 'pad', ps = pad && isPlayStation(), key = (keys: string, xbox: string, sony = xbox): string => (ps ? sony : pad ? xbox : keys)
  const smack: Hint = [key('Q', 'LB', 'L1'), 'Smack', true]
  if (m.kind === 'pulling') return [['Let go', 'Fling'], [key('Right mouse', 'B', '○'), 'Think again']]
  if (m.kind === 'aim') return [[key('Mouse', 'Stick'), 'Aim'], [key('Hold left mouse', 'Hold RT', 'Hold R2'), 'Pull back'], ...(m.off ? [[key('E', 'X', '□'), 'Get off and walk'] as const] : []), [key('Esc', 'Menu', 'Options'), 'Pause']]
  if (m.kind === 'foot' && m.highDive) return [[key('F', 'RB', 'R1'), 'High dive', true], smack, [key('W A S D', 'Left stick'), 'Walk'], [key('E', 'X', '□'), 'Back to the sling']]
  if (m.kind === 'foot' && (m.car === 'Open' || m.car === 'Close')) return [[key('C', 'B', '○'), m.car, true], smack, [key('W A S D', 'Left stick'), 'Walk']]
  if (m.kind === 'foot' && m.car === 'Let go') return [[key('C', 'B', '○'), m.car, true], [key('W S', 'Stick ↕'), 'Push / pull', true], [key('A D', 'Stick ↔'), 'Steer', true], [key('Space', 'A', '✕'), 'Jump']]
  if (m.kind === 'foot' && m.car === 'Exit') return [[key('W S', 'RT LT', 'R2 L2'), 'Drive / reverse'], [key('A D', 'Stick ↔'), 'Steer'], [key('Space', 'A', '✕'), 'Brake', true], [key('V', 'Click RS', 'R3'), 'View', true], [key('Shift', 'LB', 'L1'), 'Look back'], [key('F', 'RB', 'R1'), 'Horn'], [key('H', 'Click LS', 'L3'), 'Lights'], [key('C', 'B', '○'), 'Get out', true], [key('M', 'View', 'Share'), 'Street map', true], [key('E', 'X', '□'), 'Back to the sling']]
  if (m.kind === 'foot' && m.ride) {
    const { exit, action } = m.ride
    const list: Hint[] = [[key('Mouse', 'Right stick'), 'Look around', true], [key(exit ?? 'W A S D', 'Left stick'), exit ? 'Walk out' : 'Move', !!exit]]
    if (action) list.push([key('Q', 'LB', 'L1'), action, true])
    return [...list, [key('Space', 'A', '✕'), 'Jump'], [key('F', 'RB', 'R1'), 'Dive'], [key('M', 'View', 'Share'), 'Street map']]
  }
  if (m.kind === 'foot') return [...(m.car ? [[key('C', 'B', '○'), m.car, true] as const] : []), [key('W A S D', 'Left stick'), 'Walk'], [key('Shift', 'RT', 'R2'), 'Run'], [key('Space', 'A', '✕'), 'Jump', true], smack, [key('F', 'RB', 'R1'), 'Throw yourself', true], [key('1 2 3 4', 'D-pad'), 'Pose'], [key('M', 'View', 'Share'), m.inside ? 'Floor plan' : 'Street map', true], [key('E', 'X', '□'), 'Back to the sling']]
  const rage: Hint[] = m.tantrum ? [[key('F', 'RB', 'R1'), 'Tantrum']] : [], flop = key('Space', 'A', '✕'), done = key('Enter', 'X', '□'), retry: Hint = [key('R', 'Y', '△'), m.again]
  if (m.kind === 'down') return [[done, 'Finish'], [flop, 'One more flop'], ...rage, retry]
  return [[key('W A S D', 'Left stick'), 'Steer'], [flop, 'Flop'], ...rage, [key('Shift', 'RT', 'R2'), 'Grab'], [key('1 2 3 4', 'D-pad'), 'Pose'], [done, 'Finish'], retry]
}
