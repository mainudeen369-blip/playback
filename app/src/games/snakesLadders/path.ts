export const JUMPS: Record<number, number> = {
  4: 14,
  9: 31,
  20: 38,
  28: 84,
  40: 59,
  51: 67,
  63: 81,
  71: 91,
  17: 7,
  54: 34,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  95: 75,
  99: 78,
}

export function cellAt(n: number) {
  const i = n - 1
  const rowFromBottom = Math.floor(i / 10)
  const col = rowFromBottom % 2 === 0 ? i % 10 : 9 - (i % 10)
  const row = 9 - rowFromBottom
  return { row, col }
}

export function tokenPos(n: number, slot: number) {
  if (n <= 0) return { left: `${4 + slot * 8}%`, top: '96%' }
  const { row, col } = cellAt(n)
  return { left: `${col * 10 + 2.2 + slot * 3.4}%`, top: `${row * 10 + 2.4}%` }
}
