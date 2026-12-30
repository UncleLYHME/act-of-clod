import type { Input } from '../core/input.ts'
import { money } from '../core/math.ts'
import { h, replay, svg } from './dom.ts'

/** Name the outcome before a player commits to it, on the phone and in play. */
export const ENDINGS = {
  menu: ['Quit to menu', 'You’ll lose any unpaid claim. You keep your earnings and stamps.'],
  roam: ['Restart free roam', 'The insurers will settle your claim. You’ll start on the street in a rebuilt town, with your stamps and earnings.'],
  sling: ['Back to the sling', 'Your walk will end and the insurers will settle your claim.'],
  settle: ['End this fling', 'The insurers will settle this fling. The damage stays for the next one.'],
  aim: ['Reset sling', 'You’ll keep this turn, the damage and your score so far.'],
  retry: ['Start again', 'You’ll start again with a fresh town and lose any unpaid claim.'],
} as const
/** What the game is being held in the middle of. */
export interface Limbo { doing: 'sitting' | 'flying' | 'walking' | 'driving'; height: number; total: number; again: Exclude<keyof typeof ENDINGS, 'menu'> }
export interface HoldActions { resume(): void; restart(): void; controls(): void; settings(): void; menu(): void; map?: () => void; dial(digit: number): void; talk(): void }
/** A page that moves while everything else does not. */
export interface LivePage {
  node: HTMLElement
  tick(dt: number, input: Input): void
  /** Somebody opened another page, or none. */
  gone?(): void
}

const LINES = [
  'Your fall is important to us.', 'All our advisers are busy screaming.', 'Did you know you can also fall online?', 'Calls are recorded and played at parties.',
  'An adviser will be with you shortly. This is a recording.', 'If you know the extension of the wall you wish to hit, dial it now.', 'Please have your bones ready.', 'We value your patience at about four dollars.',
  'For quality purposes, we have none.', 'You may notice a drop in service. Then a drop.', 'Have you tried landing and getting up again?', 'Your call has been moved to the back.',
]
const FLYING = ['If you are in the air, please stay in the air.', 'If you are upside down, press 1 with your nose.', 'Gravity will resume when you do.', 'Do not hang up. You are not holding on to anything.']
const SEATED = ['You have not even left yet.', 'It is not too late to get off and walk.', 'The pencils cannot hold this forever.']
const WALKING = ['Please stay on the line, and on the pavement.', 'Our records say you should be in the air.', 'Walking is not covered. Being hit while walking is, by a quarter.', 'Look both ways. It will not help, but look.']
const DRIVING = ['If your car is upside down, please turn the phone over.', 'For roadside assistance, tell us which side of the road you landed on.']
const PATIENCE = 6.5

/** The cord between the two, in loops. */
function cord(): string {
  const turns = 9, points: string[] = []
  for (let i = 0; i <= turns * 14; i++) {
    const t = i / (turns * 14), a = t * turns * Math.PI * 2
    // hangs down in a bow and back in at the top of the phone
    points.push(`${(38 + Math.sin(t * Math.PI) * -22 + Math.sin(a) * 9 + t * 30).toFixed(1)} ${(62 + t * 74 + Math.cos(a) * 7).toFixed(1)}`)
  }
  return `M${points.join('L')}`
}
function handset(): SVGElement {
  const line = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
  return svg('svg', { viewBox: '0 0 420 140', class: 'handset', 'aria-hidden': 'true' },
    svg('path', { d: cord(), stroke: '#1c2444', 'stroke-width': 9, ...line }), svg('path', { d: cord(), stroke: '#f0b429', 'stroke-width': 4, ...line }),
    svg('g', { class: 'receiver' },
      svg('path', { d: 'M22 62c-6-34 28-52 78-54 70-4 152-4 222 0 50 2 84 20 78 54-1 14-8 20-20 20h-54c-14 0-20-8-22-20-2-10-8-14-22-14H140c-14 0-20 4-22 14-2 12-8 20-22 20H42c-12 0-19-6-20-20z', fill: '#cf2f26', stroke: '#1c2444', 'stroke-width': 6, 'stroke-linejoin': 'round' }),
      svg('path', { d: 'M52 34c14-10 40-12 70-13h120', stroke: '#f28a78', 'stroke-width': 6, ...line }),
      ...[338, 354, 370].map((x) => svg('circle', { cx: x, cy: 68, r: 3.5, fill: '#1c2444' })),
      svg('path', { class: 'waves', d: 'M330 96q24 12 48 0M322 110q32 16 64 0', stroke: '#fff6e2', 'stroke-width': 5, ...line })))
}

/** Pausing puts you through to the insurers. The options are on the keypad. */
export function holdPage(limbo: Limbo, act: HoldActions, first: (b: HTMLButtonElement) => void): LivePage {
  const lines = [...{ sitting: SEATED, flying: FLYING, walking: WALKING, driving: DRIVING }[limbo.doing], ...LINES].map((text) => ({ text, k: Math.random() })).sort((a, b) => a.k - b.k).map((l) => l.text)
  const said = h('p', { class: 'said' }, 'Your fall is important to us.'), clock = h('output', { 'aria-label': 'Time on hold' }, '00:00'), queue = h('span')
  const key = (digit: number, text: string, go: () => void, kind = ''): HTMLButtonElement => {
    const b = h('button', { type: 'button', class: `btn key ${kind}`, 'data-digit': digit }, h('i', {}, String(digit)), text)
    b.addEventListener('click', () => { act.dial(digit); go() })
    return b
  }
  const on = key(1, 'Carry on', act.resume, 'main'), phone = h('section', { class: 'phone', 'aria-label': 'On hold' },
    h('div', { class: 'line' }, said, handset()),
    h('div', { class: 'base' },
      h('div', { class: 'lcd' }, h('h2', {}, 'On hold'), clock, h('span', {}, { sitting: 'Held in the sling, owed nothing', flying: `Held at ${limbo.height.toFixed(0)} m, owed ${money(limbo.total)}`, walking: `Held on foot, owed ${money(limbo.total)}`, driving: `At the wheel, owed ${money(limbo.total)}` }[limbo.doing]), queue),
      h('div', { class: 'keypad' }, on, key(2, ENDINGS[limbo.again][0], act.restart), key(3, 'Controls', act.controls), key(4, 'Settings', act.settings), key(5, ENDINGS.menu[0], act.menu), act.map && key(6, 'Street map', act.map))))
  first(on)
  let time = 0, next = PATIENCE, place = 4000 + Math.floor(Math.random() * 900), move = 2, n = 0
  const show = (): void => { queue.textContent = `You are number ${place.toLocaleString('en-US')}` }
  show()
  return {
    node: phone,
    tick(dt) {
      time += dt
      clock.textContent = `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(Math.floor(time % 60)).padStart(2, '0')}`
      if (time > move) {
        // one step forward, several back
        move = time + 1.5 + Math.random() * 3
        place += Math.random() < 0.55 ? -1 : Math.ceil(Math.random() * 40)
        show()
      }
      if (time < next) return
      next = time + PATIENCE
      said.textContent = lines[n++ % lines.length] ?? ''
      replay(phone, 'talking')
      act.talk()
    },
  }
}
