import type { Page } from '../game/reading.ts'
import type { Ride } from '../game/ride.ts'
import type { PumpAction } from '../game/refuel.ts'
import type { Drive } from '../game/drive.ts'
import type { HookCue } from '../game/grapple.ts'
import { isPlayStation, type Device } from '../core/input.ts'

export type Hint = readonly [key: string, label: string, keep?: boolean]
/** What is going on, as far as the buttons are concerned. */
export type Moment =
  | { kind: 'boarding' }
  | { kind: 'pulling' }
  | { kind: 'aim'; off: boolean }
  | { kind: 'foot'; operate?: string; remote?: string; book?: boolean; page?: Page; seated?: boolean; panel?: string; ride?: Ride; usingPump?: boolean; pour?: 'Pour' | 'Stop'; light?: boolean; pushing?: boolean; tip?: string; car?: 'Take' | 'Sit' | 'Stand' | 'Push' | PumpAction | Drive['entry'] | 'Open' | 'Close' | 'Mow' | 'Let go'; inside?: boolean; highDive?: boolean; flip?: 'ready' | 'turning'; wave?: boolean; kick?: boolean; pickup?: boolean; carrying?: boolean; hook?: HookCue; canHook?: boolean }
  | { kind: 'driving'; car: 'Exit'; passenger?: boolean; nextSeat?: string; tune?: boolean; boost?: boolean; headlights: boolean; pedals: Drive['pedals']; view: boolean; horn: boolean }
  | { kind: 'flight' | 'down'; tantrum: boolean; again: string; strolling?: boolean; recover?: boolean; flop: boolean; grab: boolean; pose: boolean }

/** Which button does what, in the words of whatever is being held. Touch screens have the buttons themselves. */
export function hints(device: Device, m: Moment, phase: 'first' | 'moving' | 'rest' = 'first'): readonly Hint[] {
  if (device === 'touch' || m.kind === 'boarding') return []
  const pad = device === 'pad', ps = pad && isPlayStation(), key = (keys: string, xbox: string, sony = xbox): string => (ps ? sony : pad ? xbox : keys)
  const smack: Hint = [key('Q', 'LB', 'L1'), 'Smack', true]
  if (m.kind === 'pulling') return [['Let go', 'Fling'], [key('Right mouse', 'B', '○'), 'Think again']]
  if (m.kind === 'aim') return [[key('Mouse', 'Stick'), 'Aim'], [key('Hold left mouse', 'Hold RT', 'Hold R2'), 'Pull back'], ...(m.off ? [[key('E', 'X', '□'), 'Get off and walk'] as const] : []), [key('Esc', 'Menu', 'Options'), 'Pause']]
  if (m.kind === 'foot' || m.kind === 'driving') {
    const act = (label: string): Hint => [key('E', 'B', '○'), label, true]
    const handle = (label: string): Hint => [key('Hold E', 'Hold B', 'Hold ○'), label, true]
    const map: Hint = [key('M', 'View', 'Share'), m.kind === 'foot' && m.inside ? 'Floor plan' : 'Street map', true]
    const jump: Hint = [key('Space', 'A', '✕'), 'Jump', true]
    const help: Hint = pad ? [key('', 'Menu', 'Options'), 'Pause', true] : ['?', 'Controls', true]
    const steer: Hint = [key('A D', 'Stick ↔'), 'Steer', true]
    if (m.kind === 'driving') {
      const view: Hint[] = m.view ? [[key('V', 'Click RS', 'R3'), 'View', true]] : []
      const brake: Hint = [key('Space', 'A', '✕'), 'Brake', true]
      const seats: Hint[] = m.nextSeat ? [[key('B', '→'), 'Seat · ' + m.nextSeat, true]] : []
      if (m.tune) return [[key('Q', '↑'), 'Tune car', true], ...seats, handle('Get out'), map]
      if (m.passenger) return [...seats, handle('Get out'), map]
      if (m.pedals === 'held') return [handle('Get out'), ...view, map]
      if (m.pedals === 'brake') return [...seats, brake, handle('Get out'), map]
      const boost: Hint[] = m.boost ? [[key('Hold N', 'Hold ←'), 'Boost', true]] : []
      if (phase === 'moving') return [brake, ...boost, ...view, map]
      if (phase === 'rest') return [...seats, ...boost, handle('Get out'), map, help]
      return [[key('W S', 'RT LT', 'R2 L2'), 'Drive / reverse', true], steer, ...boost, ...seats, ...view, handle('Get out'), help]
    }
    const lift = key('G', 'LT', 'L2')
    const hook = key('Z', '↑')
    if (m.hook) {
      const { mode, count } = m.hook
      const attached = mode === 'pull' || mode === 'swing' || mode === 'vault'
      const actions: Hint[] = [[smack[0], attached ? 'Release' : mode === 'aim' ? 'Pull' : 'Cancel', true]]
      if (mode !== 'cast' && mode !== 'vault') actions.push(act(attached ? mode === 'pull' ? 'Swing' : 'Reel' : mode === 'link' ? 'Link' : 'Pin'))
      if (attached) actions.push([jump[0], 'Jump off', true])
      if (count) actions.push([key('X', 'Click RS', 'R3'), 'Cut last', true])
      return [...actions, [hook, 'Stow', true]]
    }
    if (m.operate) return [act(m.operate), smack, map]
    if (m.page) return m.page.number < m.page.count ? [[smack[0], 'Next page', true], act('Close')] : [act('Close')]
    if (m.book) {
      const list: Hint[] = [[smack[0], 'Read', true]]
      if (m.car) list.unshift(act(m.car === 'Return' ? 'Put back' : m.car === 'Stand' ? 'Stand up' : m.car))
      if (!m.seated) list.push([lift, 'Toss', true])
      return list
    }
    if (m.car === 'Take') return [act('Take book'), smack, map]
    if (m.remote) return [[smack[0], m.remote, true], act('Stand up'), [key('Mouse', 'Right stick'), 'Look around', true]]
    if (m.seated) return [act('Stand up'), [key('Mouse', 'Right stick'), 'Look around', true]]
    if (m.carrying) return [[smack[0], 'Throw', true], [lift, 'Set down', true]]
    if (m.flip === 'turning') return []
    if (m.flip === 'ready') return [[key('Space', 'A', '✕'), 'Flip', true], [key('S + Space', '↓ + A', '↓ + ✕'), 'Backflip', true]]
    if (m.highDive) return [[key('F', 'RB', 'R1'), 'High dive', true], smack, map]
    const light: Hint = [key('X', 'Click RS', 'R3'), 'Light trail', true]
    if (m.usingPump) {
      const actions: Hint[] = []
      if (m.car) actions.push(act(m.car === 'Fill' ? 'Fill tank' : m.car === 'Return' ? 'Return nozzle' : m.car))
      if (m.pour) actions.push([smack[0], m.pour === 'Stop' ? 'Stop pouring' : 'Pour fuel', true])
      if (m.light) actions.push(light)
      if (actions.length < 3 && (m.pour || m.car === 'Fill' || m.car === 'Return')) {
        actions.push([key('W A S D', 'Left stick'), 'Walk', true])
      }
      return actions
    }
    if (m.panel) {
      const action: Hint = [key('B', '→'), m.panel, true]
      const use = m.car === 'Get in' || m.car === 'Steal' ? handle(m.car) : m.car ? act(m.car) : jump
      return [action, use, m.light ? light : smack]
    }
    if (m.light) {
      const use = m.car === 'Get in' || m.car === 'Steal' ? handle(m.car) : m.car ? act(m.car === 'Nozzle' ? 'Take nozzle' : m.car) : jump
      return [light, use, smack]
    }
    if (m.car === 'Nozzle') return [act('Take nozzle'), smack, map]
    if (m.car === 'Push') return [act('Push car'), smack, map]
    if (m.car === 'Let go') {
      const move: Hint = [key('W S', 'Stick ↕'), 'Push / pull', true]
      return m.pushing ? [act(m.car), move, steer, [jump[0], 'Brake', true]] : [act(m.car), move, steer]
    }
    if (m.ride) {
      const { exit, action } = m.ride
      const look: Hint = [key('Mouse', 'Right stick'), 'Look around', true]
      const move: Hint = [key(exit ?? 'W A S D', 'Left stick'), exit ? 'Walk out' : 'Move', true]
      return [action ? [key('Q', 'LB', 'L1'), action, true] : look, move, jump]
    }
    const use = m.car === 'Get in' || m.car === 'Steal' ? handle(m.car) : m.car ? act(m.car) : jump
    if (m.wave || m.kick || m.pickup) {
      const wave: Hint = [key('H', 'Click LS', 'L3'), 'Wave', true]
      const kick: Hint = [key('X', 'Click RS', 'R3'), 'Kick', true]
      if (m.pickup) {
        const options: Hint[] = [[lift, 'Pick up', true]]
        if (m.car) options.unshift(use)
        if (m.wave) options.push(wave)
        if (m.kick) options.push(kick)
        return options
      }
      return [m.car ? use : smack, m.wave ? wave : kick, m.wave && m.kick ? kick : map]
    }
    if (m.car === 'Open' || m.car === 'Close') return [use, smack, map]
    if (phase === 'first') return [[key('W A S D', 'Left stick'), 'Walk', true], [key('Shift', 'RT', 'R2'), 'Run'], use, smack, ...(m.canHook ? [[hook, 'Hook', true] as const] : []), help]
    return [use, smack, map]
  }
  const rage: Hint[] = m.tantrum ? [[key('F', 'RB', 'R1'), 'Tantrum']] : [], flop = key('Space', 'A', '✕'), done = key('Enter', 'X', '□'), retry: Hint = [key('R', 'Y', '△'), m.again]
  if (m.recover) return [[key('W / ↑ / Space', 'Left stick / A', 'Left stick / ✕'), 'Get up', true], ...rage]
  const actions: Hint[] = []
  const finish: Hint = [done, m.strolling ? 'Sling' : 'Finish']
  if (m.kind === 'down') actions.push(finish)
  else actions.push([key('W A S D', 'Left stick'), 'Steer'])
  if (m.flop) actions.push([flop, m.kind === 'down' ? 'One more flop' : 'Flop'])
  actions.push(...rage)
  if (m.kind === 'flight') {
    if (m.grab) actions.push([key('Shift', 'RT', 'R2'), 'Grab'])
    if (m.pose) actions.push([key('1 2 3 4', 'D-pad'), 'Pose'])
    actions.push(finish)
  }
  return [...actions, retry]
}
