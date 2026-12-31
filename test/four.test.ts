import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Four } from '../src/rules/four.ts'

function fill(columns: string) {
  const game = new Four()
  for (const index of columns) assert.ok(game.drop(Number(index)), columns)
  return game
}

test('rows, columns and both diagonals end the game, including a gap filled last', () => {
  for (const play of ['0616352', '0606060', '01122323233', '65544343433']) {
    const game = fill(play)
    assert.equal(game.line?.length, 4, play)
    assert.ok(game.line.every(p => p.player === 'red'))
    assert.equal(game.reply(), undefined)
    assert.equal(game.drop(4), undefined)
    game.reset()
    assert.ok(!game.finished && game.open(4))
  }
})

test('a full column cannot steal a turn, a draw has no winning line', () => {
  const game = fill('222222')
  for (const i of [-1, 2, 7]) assert.equal(game.drop(i), undefined)
  assert.equal(game.turns, 6)
  assert.equal(game.drop(4)?.player, 'red')
  assert.notEqual(game.reply(), 2)
  const draw = fill('020246354255224355305320010166344143116616')
  assert.ok(draw.finished && !draw.line)
})

test('the opponent wins when possible, blocks direct threats and leaves the position unchanged until the disc drops', () => {
  const win = fill('0606061')
  assert.equal(win.reply(), 6)
  const block = fill('0605024')
  assert.equal(block.reply(), 0)
  assert.equal(block.turns, 7)
  assert.equal(block.columns.flat().length, 7)
})
