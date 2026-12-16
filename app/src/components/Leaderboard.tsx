import { listBoard, type BoardBetter, type BoardEntry } from '../lib/leaderboard'

export default function Leaderboard({
  gameId,
  better = 'high',
  rows,
}: {
  gameId: string
  better?: BoardBetter
  rows?: BoardEntry[]
}) {
  const board = rows ?? listBoard(gameId, better)
  return (
    <section className="rounded-[18px] border border-[#e5d8c5] bg-[#fff9ef] p-3">
      <h2 className="font-display text-lg font-extrabold tracking-tight">Top names</h2>
      <p className="text-xs font-semibold text-[#594e60]">Best score, then fastest seconds.</p>
      {board.length === 0 ? (
        <p className="mt-2 text-sm font-bold text-[#594e60]">Finish a round to put a name on the board.</p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {board.map((row, i) => (
            <li key={`${row.name}-${row.at}`} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm">
              <span className="min-w-0 truncate font-extrabold">
                {i + 1}. {row.name}
              </span>
              <span className="shrink-0 text-xs font-bold text-[#913a22]">
                {row.score} · {row.seconds}s{row.detail ? ` · ${row.detail}` : ''}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
