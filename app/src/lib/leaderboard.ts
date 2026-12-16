export type BoardBetter = 'high' | 'low'

export type BoardEntry = {
  name: string
  seconds: number
  score: number
  detail?: string
  at: number
}

const KEY = 'playback.leaderboard'

function readAll(): Record<string, BoardEntry[]> {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Record<string, BoardEntry[]>) : {}
  } catch {
    return {}
  }
}

function writeAll(data: Record<string, BoardEntry[]>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    /* ignore */
  }
}

export function listBoard(gameId: string, better: BoardBetter = 'high'): BoardEntry[] {
  const rows = [...(readAll()[gameId] || [])]
  rows.sort((a, b) => {
    if (a.score !== b.score) return better === 'high' ? b.score - a.score : a.score - b.score
    return a.seconds - b.seconds
  })
  return rows.slice(0, 8)
}

export function recordBoard(
  gameId: string,
  entry: Omit<BoardEntry, 'at'>,
  better: BoardBetter = 'high',
) {
  const all = readAll()
  const next = [...(all[gameId] || []), { ...entry, at: Date.now() }]
  next.sort((a, b) => {
    if (a.score !== b.score) return better === 'high' ? b.score - a.score : a.score - b.score
    return a.seconds - b.seconds
  })
  all[gameId] = next.slice(0, 12)
  writeAll(all)
  return listBoard(gameId, better)
}
