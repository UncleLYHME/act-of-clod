import { clamp } from '../core/math.ts'

export interface Grid {
  cols: number
  /** 0 is the street side. */
  rows: number
  floors: number
}
export interface Cell {
  c: number
  r: number
  f: number
}

const SPREAD = { side: 0.42, behind: 0.4, above: 0.22, below: 0.16 } as const
/** Damage a floor does to itself per second once it has started to go. */
const CREEP = 0.3

/**
 * Will it stand? A building is a grid of cells that each carry a share of what is above them.
 * Hits wear cells out, a storey that has lost too much starts to give, and then it goes.
 */
export class Structure {
  readonly grid: Grid
  /** Share of a storey that has to be sound for the ground floor to hold: 0.5 is solid, 0.75 is a disgrace. */
  readonly need: number
  readonly damage: Float32Array
  /** Storeys still standing. */
  standing: number
  /** The storey that is giving way, if any. */
  giving: number | null = null

  constructor(grid: Grid, need: number) {
    this.grid = grid
    this.need = need
    this.damage = new Float32Array(grid.cols * grid.rows * grid.floors)
    this.standing = grid.floors
  }

  index({ c, r, f }: Cell): number {
    return (f * this.grid.rows + r) * this.grid.cols + c
  }
  cell(i: number): Cell {
    const { cols, rows } = this.grid
    return { c: i % cols, r: Math.floor(i / cols) % rows, f: Math.floor(i / (cols * rows)) }
  }
  private has({ c, r, f }: Cell): boolean {
    return c >= 0 && c < this.grid.cols && r >= 0 && r < this.grid.rows && f >= 0 && f < this.standing
  }

  /** Damage a cell and, less so, whatever it is attached to. Returns the cells that changed. */
  hurt(i: number, amount: number): number[] {
    const at = this.cell(i)
    if (!this.has(at) || amount <= 0) return []
    const { c, r, f } = at, changed: number[] = []
    const wear = (cell: Cell, k: number): void => {
      if (!this.has(cell)) return
      const j = this.index(cell), before = this.damage[j] ?? 0
      this.damage[j] = clamp(before + amount * k)
      if ((this.damage[j] ?? 0) > before) changed.push(j)
    }
    wear(at, 1)
    wear({ c: c - 1, r, f }, SPREAD.side)
    wear({ c: c + 1, r, f }, SPREAD.side)
    wear({ c, r: r + 1, f }, SPREAD.behind)
    wear({ c, r: r - 1, f }, SPREAD.behind)
    wear({ c, r, f: f + 1 }, SPREAD.above)
    wear({ c, r, f: f - 1 }, SPREAD.below)
    return changed
  }

  /** Sound share of a storey, 0..1. */
  capacity(f: number): number {
    const n = this.grid.cols * this.grid.rows
    let sum = 0
    for (let i = f * n; i < (f + 1) * n; i++) sum += 1 - (this.damage[i] ?? 0)
    return sum / n
  }
  /** Sound share a storey needs for what still stands on top of it. */
  required(f: number): number {
    const above = this.standing - 1 - f, most = Math.max(1, this.grid.floors - 1)
    return this.need * (0.7 + 0.3 * (above / most))
  }

  /** Let time pass. Returns the storey that just failed, or null. */
  tick(dt: number): number | null {
    if (this.giving === null) {
      let worst = 0
      for (let f = 0; f < this.standing; f++) {
        const short = this.required(f) - this.capacity(f)
        if (short > worst) {
          worst = short
          this.giving = f
        }
      }
      return null
    }
    const f = this.giving, n = this.grid.cols * this.grid.rows
    for (let i = f * n; i < (f + 1) * n; i++) this.damage[i] = clamp((this.damage[i] ?? 0) + CREEP * dt)
    if (this.capacity(f) > this.required(f) * 0.62) return null
    this.standing = f
    this.giving = null
    return f
  }

  /** Which way a storey will tip: towards its damage, or the street when it is worn evenly. */
  lean(f: number): { x: number; z: number } {
    const { cols, rows } = this.grid
    let x = 0, z = 0.12
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const d = this.damage[this.index({ c, r, f })] ?? 0
      if (cols > 1) x += d * ((c / (cols - 1)) * 2 - 1)
      if (rows > 1) z += d * (1 - (r / (rows - 1)) * 2)
    }
    const l = Math.hypot(x, z) || 1
    return { x: x / l, z: z / l }
  }

  reset(): void {
    this.damage.fill(0)
    this.standing = this.grid.floors
    this.giving = null
  }
}

/** How much a crash at `speed` m/s hurts a wall. A clod in a hurry counts for more than physics would allow. */
export const crashDamage = (speed: number): number => clamp((speed - 9) / 26) ** 1.2
