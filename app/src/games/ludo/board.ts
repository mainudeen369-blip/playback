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
]

export const START = [0, 26]

export function absPath(player: number, pos: number) {
  if (pos < 0 || pos > 50) return null
  return (START[player] + pos) % 52
}

export function tokenCell(player: number, pos: number, index: number): Cell {
  if (pos === -1) return YARD_SLOTS[player][index]
  if (pos === 57) return [7, 7]
  if (pos >= 51) return HOME_STRETCH[player][pos - 51]
  const abs = absPath(player, pos)
  return LUDO_PATH[abs ?? 0]
}

export function cellKind(r: number, c: number): 'yard0' | 'yard1' | 'path' | 'home' | 'stretch0' | 'stretch1' | 'empty' {
  if (r >= 9 && r <= 14 && c >= 0 && c <= 5) return 'yard0'
  if (r >= 0 && r <= 5 && c >= 9 && c <= 14) return 'yard1'
  if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return 'home'
  if (r === 7 && c >= 1 && c <= 5) return 'stretch0'
  if (r === 7 && c >= 9 && c <= 13) return 'stretch1'
  if ((r >= 6 && r <= 8) || (c >= 6 && c <= 8)) return 'path'
  return 'empty'
}
