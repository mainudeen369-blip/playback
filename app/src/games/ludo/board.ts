export type Cell = [number, number]

export const LUDO_PATH: Cell[] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0],
]

export const HOME_STRETCH: Cell[][] = [
  [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
    [7, 6],
  ],
  [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
    [7, 8],
  ],
  [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
    [6, 7],
  ],
  [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
    [8, 7],
  ],
]

export const YARD_SLOTS: Cell[][] = [
  [
    [10, 2],
    [10, 3],
    [12, 2],
    [12, 3],
  ],
  [
    [2, 11],
    [2, 12],
    [3, 11],
    [3, 12],
  ],
  [
    [2, 2],
    [2, 3],
    [3, 2],
    [3, 3],
  ],
  [
    [10, 11],
    [10, 12],
    [12, 11],
    [12, 12],
  ],
]

export const START = [0, 26, 13, 39, 8, 34]

export function absPath(player: number, pos: number) {
  if (pos < 0 || pos > 50) return null
  return (START[player] + pos) % 52
}

const YARD_ORIGIN: Array<[number, number]> = [
  [0, 9],
  [9, 0],
  [0, 0],
  [9, 9],
  [0, 0],
  [9, 9],
]
const YARD_SPOTS: Array<[number, number]> = [
  [1.2, 1.2],
  [3.7, 1.2],
  [1.2, 3.7],
  [3.7, 3.7],
]

export function yardCenter(player: number, index: number): Cell {
  const seat = player % 4
  const [ox, oy] = YARD_ORIGIN[player] || YARD_ORIGIN[seat]
  if (player >= 4) return [oy + 5.02, ox + 1.5 + index]
  const [dx, dy] = YARD_SPOTS[index]
  return [oy + 0.48 + dy * 0.92, ox + 0.48 + dx * 0.92]
}

export function tokenCell(player: number, pos: number, index: number): Cell {
  const seat = player % 4
  if (pos === -1) return YARD_SLOTS[seat][index]
  if (pos === 57) return [7, 7]
  if (pos >= 51) return HOME_STRETCH[seat][pos - 51]
  const abs = absPath(player, pos)
  return LUDO_PATH[abs ?? 0]
}

export function tokenPoint(player: number, pos: number, index: number): Cell {
  if (pos === -1) return yardCenter(player, index)
  const [r, c] = tokenCell(player, pos, index)
  const extra = player >= 4 ? 0.12 : 0
  return [r + 0.5 + extra, c + 0.5 + extra]
}

export const SAFE_ABS = new Set([0, 8, 13, 21, 26, 34, 39, 47])

export function cellKind(
  r: number,
  c: number,
): 'yard0' | 'yard1' | 'yardY' | 'yardB' | 'path' | 'home' | 'stretch0' | 'stretch1' | 'stretchY' | 'stretchB' | 'empty' {
  if (r >= 9 && r <= 14 && c >= 0 && c <= 5) return 'yard0'
  if (r >= 0 && r <= 5 && c >= 9 && c <= 14) return 'yard1'
  if (r >= 0 && r <= 5 && c >= 0 && c <= 5) return 'yardY'
  if (r >= 9 && r <= 14 && c >= 9 && c <= 14) return 'yardB'
  if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return 'home'
  if (r === 7 && c >= 1 && c <= 5) return 'stretch0'
  if (r === 7 && c >= 9 && c <= 13) return 'stretch1'
  if (c === 7 && r >= 1 && r <= 5) return 'stretchY'
  if (c === 7 && r >= 9 && r <= 13) return 'stretchB'
  if ((r >= 6 && r <= 8) || (c >= 6 && c <= 8)) return 'path'
  return 'empty'
}

export function pathIndexAt(r: number, c: number) {
  return LUDO_PATH.findIndex(([pr, pc]) => pr === r && pc === c)
}

export function walkCells(player: number, from: number, to: number, index: number): Cell[] {
  if (from === to) return [tokenCell(player, to, index)]
  const steps: Cell[] = []
  if (from === -1) {
    steps.push(tokenCell(player, 0, index))
    from = 0
  }
  const dir = to > from ? 1 : -1
  for (let pos = from + dir; dir > 0 ? pos <= to : pos >= to; pos += dir) {
    steps.push(tokenCell(player, pos, index))
  }
  return steps
}

export function walkPositions(from: number, to: number): number[] {
  if (from === to) return []
  if (to === -1) return [-1]
  const steps: number[] = []
  let pos = from
  if (pos === -1) {
    steps.push(0)
    pos = 0
  }
  const dir = to > pos ? 1 : -1
  for (let next = pos + dir; dir > 0 ? next <= to : next >= to; next += dir) {
    steps.push(next)
  }
  return steps
}

export function cloneLudoTokens(tokens: Array<Array<{ pos: number }>>) {
  return tokens.map((row) => row.map((token) => ({ pos: token.pos })))
}

export function ludoTokensKey(tokens: Array<Array<{ pos: number }>>) {
  return tokens.map((row) => row.map((token) => token.pos).join(',')).join('|')
}
