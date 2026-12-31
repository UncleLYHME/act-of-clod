/** Each column is stored from the ground up. A game stays on the
 * square until someone clears the last move with the brass buttons. */
export type Player = 'red' | 'gold'
export interface Counter { col: number; row: number; player: Player }
const order = [3, 2, 4, 1, 5, 0, 6]
const axes = [[0, 1], [1, 0], [1, 1], [1, -1]] as const

export class Four {
  readonly columns: Counter[][] = order.map(() => [])
  line?: Counter[]
  turns = 0
  get player(): Player { return this.turns % 2 ? 'gold' : 'red' }
  get finished() { return !!this.line || this.turns === 42 }
  reset() {
    for (const stack of this.columns) stack.length = 0
    this.turns = 0
    this.line = undefined
  }

  open(col: number) {
    return !this.finished && !!this.columns[col] && this.columns[col]!.length < 6
  }

  private through(piece: Counter) {
    const { player, col, row } = piece
    let best = [piece]
    for (const [dx, dy] of axes) {
      const run = [piece]
      for (const e of [-1, 1]) {
        for (let i = e; ; i += e) {
          const neighbour = this.columns[col + dx * i]?.[row + dy * i]
          if (!neighbour || neighbour.player !== player) break
          run.push(neighbour)
        }
      }
      if (run.length > best.length) best = run
    }
    return best
  }

  drop(col: number) {
    if (!this.open(col)) return
    const stack = this.columns[col]!
    const piece = { col, row: stack.length, player: this.player }
    stack.push(piece)
    this.turns++
    const line = this.through(piece)
    if (line.length >= 4) this.line = line
    return piece
  }

  /** Look for a win, then a block. Prefer the centre on a tie.
   * Try not to build the step that gives the other player their four. */
  reply() {
    if (this.finished || this.player !== 'gold') return
    let best = -Infinity, choice
    for (const col of order) {
      if (!this.open(col)) continue
      const stack = this.columns[col]!, row = stack.length
      const piece = { col, row, player: this.player }
      const gold = this.through(piece).length
      if (gold >= 4) return col
      const red = this.through({ col, row, player: 'red' }).length
      stack.push(piece)
      const setsUp = row < 5 && this.through({ col, row: row + 1, player: 'red' }).length >= 4
      stack.pop()
      const score = (red >= 4 ? 100 : 0) + gold * 2 + red - (setsUp ? 20 : 0)
      if (score > best) { best = score; choice = col }
    }
    return choice
  }
}
