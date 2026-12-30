import type { Ride } from '../game/ride.ts'
import { isPlayStation, type Device } from '../core/input.ts'

export type Hint = readonly [key: string, label: string, keep?: boolean]
/** What is going on, as far as the buttons are concerned. */
export type Moment = { kind: 'boarding' } | { kind: 'aim'; off: boolean } | { kind: 'foot'; ride?: Ride; headlights?: boolean; car?: 'Get in' | 'Exit' | 'Open' | 'Close' | 'Mow' | 'Let go' | null; inside?: boolean; highDive?: boolean } | { kind: 'pulling' } | { kind: 'flight' | 'down'; tantrum: boolean; again: string; recover?: boolean }

/** Which button does what, in the words of whatever is being held. Touch screens have the buttons themselves. */
export function hints(device: Device, m: Moment, phase: 'first' | 'moving' | 'rest' = 'first'): readonly Hint[] {
  if (device === 'touch' || m.kind === 'boarding') return []
  const pad = device === 'pad', ps = pad && isPlayStation(), key = (keys: string, xbox: string, sony = xbox): string => (ps ? sony : pad ? xbox : keys)
  const smack: Hint = [key('Q', 'LB', 'L1'), 'Smack', true]
  if (m.kind === 'pulling') return [['Let go', 'Fling'], [key('Right mouse', 'B', '○'), 'Think again']]
  if (m.kind === 'aim') return [[key('Mouse', 'Stick'), 'Aim'], [key('Hold left mouse', 'Hold RT', 'Hold R2'), 'Pull back'], ...(m.off ? [[key('E', 'X', '□'), 'Get off and walk'] as const] : []), [key('Esc', 'Menu', 'Options'), 'Pause']]
  if (m.kind === 'foot') {
    const act = (label: string): Hint => [key('E', 'B', '○'), label, true]
    const handle = (label: string): Hint => [key('Hold E', 'Hold B', 'Hold ○'), label, true]
    const map: Hint = [key('M', 'View', 'Share'), m.inside ? 'Floor plan' : 'Street map', true]
    const jump: Hint = [key('Space', 'A', '✕'), 'Jump', true]
    const help: Hint = pad ? [key('', 'Menu', 'Options'), 'Pause', true] : ['?', 'Controls', true]
    const steer: Hint = [key('A D', 'Stick ↔'), 'Steer', true]
    if (m.highDive) return [[key('F', 'RB', 'R1'), 'High dive', true], smack, map]
    if (m.car === 'Open' || m.car === 'Close') return [act(m.car), smack, map]
    if (m.car === 'Let go') return [act(m.car), [key('W S', 'Stick ↕'), 'Push / pull', true], steer]
    if (m.car === 'Exit') {
      const view: Hint = [key('V', 'Click RS', 'R3'), 'View', true]
      if (phase === 'moving') return [[key('Space', 'A', '✕'), 'Brake', true], view, map]
      if (phase === 'rest') return [handle('Get out'), map, help]
      return [[key('W S', 'RT LT', 'R2 L2'), 'Drive / reverse', true], steer, view, handle('Get out'), help]
    }
    if (m.ride) {
      const { exit, action } = m.ride
      const look: Hint = [key('Mouse', 'Right stick'), 'Look around', true]
      const move: Hint = [key(exit ?? 'W A S D', 'Left stick'), exit ? 'Walk out' : 'Move', true]
      return [action ? [key('Q', 'LB', 'L1'), action, true] : look, move, jump]
    }
    const use = m.car === 'Get in' ? handle(m.car) : m.car ? act(m.car) : jump
    if (phase === 'first') return [[key('W A S D', 'Left stick'), 'Walk', true], [key('Shift', 'RT', 'R2'), 'Run'], use, smack, help]
    return [use, smack, map]
  }
  const rage: Hint[] = m.tantrum ? [[key('F', 'RB', 'R1'), 'Tantrum']] : [], flop = key('Space', 'A', '✕'), done = key('Enter', 'X', '□'), retry: Hint = [key('R', 'Y', '△'), m.again]
  if (m.recover) return [[key('W / ↑ / Space', 'Left stick / A', 'Left stick / ✕'), 'Get up', true], ...rage]
  if (m.kind === 'down') return [[done, 'Finish'], [flop, 'One more flop'], ...rage, retry]
  return [[key('W A S D', 'Left stick'), 'Steer'], [flop, 'Flop'], ...rage, [key('Shift', 'RT', 'R2'), 'Grab'], [key('1 2 3 4', 'D-pad'), 'Pose'], [done, 'Finish'], retry]
}
