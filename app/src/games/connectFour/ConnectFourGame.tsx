import { useEffect, useRef, useState } from 'react'
import { clearLocalMatch, readLocalMatch, writeLocalMatch } from '../../lib/playSession'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'

type Props = { onExit: () => void }
type Cell = 0 | 1 | 2
const ROWS = 6
const COLS = 7

function drop(board: Cell[][], col: number, player: 1 | 2): Cell[][] | null {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) {
      const next = board.map((row) => [...row])
      next[r][col] = player
      return next
    }
  }
  return null
}

function winAt(board: Cell[][], player: 1 | 2) {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ]
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c] !== player) continue
      for (const [dr, dc] of dirs) {
        let n = 1
        for (let k = 1; k < 4; k++) {
          const rr = r + dr * k
          const cc = c + dc * k
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || board[rr][cc] !== player) break
          n++
        }
        if (n >= 4) return true
      }
    }
  }
  return false
}

function validCols(board: Cell[][]) {
  return Array.from({ length: COLS }, (_, c) => c).filter((c) => board[0][c] === 0)
}

function cpuCol(board: Cell[][]) {
  const cols = validCols(board)
  for (const c of cols) {
    const next = drop(board, c, 2)
    if (next && winAt(next, 2)) return c
  }
  for (const c of cols) {
    const next = drop(board, c, 1)
    if (next && winAt(next, 1)) return c
  }
  if (cols.includes(3)) return 3
  return cols[Math.floor(Math.random() * cols.length)]
}

const empty = (): Cell[][] => Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(0))

export default function ConnectFourGame({ onExit }: Props) {
  const boot = useRef(readLocalMatch<{ started: boolean; mode: PlayMode; names: [string, string]; board: Cell[][]; turn: 1 | 2; round: number }>('connect-four')).current
  const saved = boot?.started ? boot : null
  const [mode, setMode] = useState<PlayMode>(saved?.mode || 'computer')
  const [names, setNames] = useState<[string, string]>(saved?.names || ['You', 'Computer'])
  const [started, setStarted] = useState(Boolean(saved))
  const [round, setRound] = useState(saved?.round || 0)
  const [board, setBoard] = useState<Cell[][]>(() => saved?.board || empty())
  const [turn, setTurn] = useState<1 | 2>(saved?.turn || 1)
  const full = validCols(board).length === 0
  const winner = winAt(board, 1) ? 1 : winAt(board, 2) ? 2 : full ? 0 : null

  useEffect(() => {
    if (!started) return
    writeLocalMatch('connect-four', { started: true, mode, names, board, turn, round })
  }, [started, mode, names, board, turn, round])

  function start() {
    unlockAudio()
    play('deal')
    setStarted(true)
    setRound((n) => n + 1)
    setBoard(empty())
    setTurn(1)
  }

  function playCol(col: number) {
    if (!started || winner != null) return
    if (mode === 'computer' && turn !== 1) return
    const next = drop(board, col, turn)
    if (!next) return
    unlockAudio()
    play('box')
    setBoard(next)
    if (winAt(next, turn)) play('win')
    setTurn(turn === 1 ? 2 : 1)
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 2 || winner != null) return
    const t = window.setTimeout(() => {
      setBoard((prev) => {
        const col = cpuCol(prev)
        const next = drop(prev, col, 2) ?? prev
        if (winAt(next, 2)) play('lose')
        else play('whoosh')
        return next
      })
      setTurn(1)
    }, 320)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, winner])

  const colors = ['#fff', '#c2410c', '#006A61']

  return (
    <GameShell title="Four in a Row" onExit={() => { clearLocalMatch('connect-four'); onExit() }} gameId="connect-four" clockOn={started} finished={started && winner != null} score={winner === 1 ? 1 : 0} round={round}>
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-3">
          <p className="text-center text-sm font-bold">
            {winner == null ? `${turn === 1 ? names[0] : names[1]} drops a disc` : 'Round over'}
          </p>
          <div className="mx-auto mt-3 grid max-w-[360px] grid-cols-7 gap-1 md:max-w-[460px] lg:max-w-[520px] lg:gap-2">
            {Array.from({ length: COLS }, (_, c) => (
              <button key={c} type="button" onClick={() => playCol(c)} className="rounded-lg bg-[#211e37]/10 py-1 text-xs font-extrabold">
                ↓
              </button>
            ))}
            {board.flatMap((row, r) =>
              row.map((cell, c) => (
                <div
                  key={`${r}-${c}`}
                  className="aspect-square rounded-full ring-1 ring-ink/10"
                  style={{ background: colors[cell] }}
                />
              )),
            )}
          </div>
          {winner != null && (
            <>
              <ResultBanner text={winner === 0 ? 'Board full. Draw.' : `${winner === 1 ? names[0] : names[1]} lined up four.`} />
              <button type="button" onClick={start} className="mt-3 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
                Play again
              </button>
            </>
          )}
        </div>
      )}
    </GameShell>
  )
}
