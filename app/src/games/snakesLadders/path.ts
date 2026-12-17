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

export const WALK_DELAY_MS = 1000

export function snakesStepPath(from: number, to: number): number[] {
  if (from === to) return []
  const landing = Object.entries(JUMPS).find(([head, dest]) => dest === to && Number(head) > from && Number(head) <= from + 6)
  const walkTo = landing ? Number(landing[0]) : to > from ? to : to
  const steps: number[] = []
  if (walkTo > from) {
    for (let n = from + 1; n <= walkTo; n += 1) steps.push(n)
    if (landing && walkTo !== to) steps.push(to)
    return steps
  }
  steps.push(to)
  return steps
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
