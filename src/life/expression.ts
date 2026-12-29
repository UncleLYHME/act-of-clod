import type { Act } from './acts.ts'

/** Small facial movements. A smile lifts the corners, a frown draws the
 * brows together. Hands and face share the same conversational beats. */
export class Expression {
  open = 0
  smile = 0
  brows = 0

  react(act: Act, t: number, dt: number): void {
    let open = 0, smile = 0.14, brows = 0
    switch (act) {
      case 'gawp': case 'wake': case 'fall': case 'flee':
        open = 0.9; smile = -0.3; brows = 1
        break
      case 'cower': case 'duck': case 'flat':
        smile = -0.78; brows = 0.8
        break
      case 'hail': case 'argue': case 'call': case 'chat': case 'present': {
        const loud = act === 'hail' || act === 'argue'
        const talk = Math.max(0, Math.sin(t * 4.1) * 0.75 + 0.68)
        open = Math.min(1, talk) * (0.5 + 0.34 * Math.sin(t * 19) + 0.15 * Math.cos(t * 31))
        if (loud) open += 0.31 * (1 - open)
        smile = loud ? -0.41 : 0.6
        brows = act === 'argue' ? -1 : loud ? 0.9 : 0.16 + 0.23 * open
        break
      }
      case 'disco': case 'dance': case 'wave': case 'hooray': case 'cheer': case 'twist':
        smile = 0.98; open = 0.46 + 0.16 * Math.sin(t * 6.6); brows = 0.36
        break
      case 'sulk': case 'puff': case 'rob': case 'chase': case 'lift': case 'box':
        smile = -0.5; brows = -0.75
        break
      case 'read': case 'text': case 'peer': case 'lookout':
        brows = -0.32
        break
    }
    const k = 1 - Math.exp(-19 * dt)
    this.open += (open - this.open) * k
    this.smile += (smile - this.smile) * k
    this.brows += (brows - this.brows) * k
  }
}
