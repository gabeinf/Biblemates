// Replays four games of 400 moves recorded against the design lab. The rules must end on the same farm, to the last seed.
import { describe, expect, it } from '@jest/globals'
import { Farm, type State } from '@biblemates/pasture'
import games from '../../../../packages/pasture/src/engine/games.json'

type Move = [string, ...any[]]
const MOVES: Record<string, (f: Farm, ...a: any[]) => unknown> = {
  act: (f, c, r) => f.act(c, r),
  tap: (f, c, r) => {
    f.st.tool = 'hand'
    f.tapHand(c, r)
  },
  tool: (f, k) => (f.st.tool = k),
  sel: (f, k) => (f.st.sel = k),
  draw: (f) => f.drawWater(),
  eat: (f, k) => f.eat(k),
  box: (f) => f.boxAll(),
  turn: (f) => f.turn(),
  seed: (f, k, n) => f.buySeed(k, n),
  buytool: (f, k) => f.buyTool(k),
  piece: (f, k) => f.buyPiece(k),
  bread: (f) => f.buyBread(),
  mat: (f, k) => f.buyMat(k),
  order: (f, i) => f.deliver(i),
  feed: (f) => f.feed(),
  egg: (f, i) => f.takeEgg(i),
  goal: (f, n) => f.setGoals(n),
  collect: (f) => f.collect(),
  away: (f, c, r) => f.putAway(c, r),
  buildtap: (f, mode, k, c, r, c2, r2, place, undo) => {
    f.st.tool = 'hand' // opening build mode puts the tool away
    f.undo = []
    f.buildTap(mode, c, r, k)
    if (f.held) {
      f.buildTap(mode, c2, r2, k)
      f.drop(place)
      if (f.held) f.drop(false)
    }
    if (undo) f.undoLast()
  },
}

describe('pasture rules', () => {
  it.each((games as any[]).map((g, i) => [i, g] as const))(
    'game %i ends like the lab',
    (_i, game) => {
      const start = game[0].start as State,
        end = game[game.length - 1] as { end: State; events: unknown[] }
      const f = new Farm(start.fd, JSON.parse(JSON.stringify(start)), () => 0.37)
      for (const [name, ...args] of game.slice(1, -1) as Move[]) MOVES[name](f, ...args)
      const drop = (s: State) => ({ ...JSON.parse(JSON.stringify(s)), tool: 0 })
      expect(drop(f.st)).toEqual(drop(end.end))
      expect(f.events).toEqual(end.events)
    },
  )
})
