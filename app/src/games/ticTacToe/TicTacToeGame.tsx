import { useEffect, useRef, useState } from 'react'
import { clearLocalMatch, readLocalMatch, writeLocalMatch } from '../../lib/playSession'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'

type Props = { onExit: () => void }
type Cell = 'X' | 'O' | ''

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]

function winnerOf(board: Cell[]): Cell | null {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a]
  }
  return board.every(Boolean) ? '' : null
}

function minimax(board: Cell[], cpu: boolean): number {
  const w = winnerOf(board)
  if (w === 'O') return 1
  if (w === 'X') return -1
  if (w === '') return 0
  const scores = board
    .map((cell, i) => {
      if (cell) return null
      const next = [...board]
      next[i] = cpu ? 'O' : 'X'
      return minimax(next, !cpu)
    })
    .filter((n): n is number => n != null)
  return cpu ? Math.max(...scores) : Math.min(...scores)
}

function bestMove(board: Cell[]) {
  let best = -Infinity
  let move = board.findIndex((c) => !c)
  board.forEach((cell, i) => {
    if (cell) return
    const next = [...board]
    next[i] = 'O'
    const score = minimax(next, false)
    if (score > best) {
      best = score
      move = i
    }
  })
  return move
}

export default function TicTacToeGame({ onExit }: Props) {
  const boot = useRef(readLocalMatch<{ started: boolean; mode: PlayMode; names: [string, string]; board: Cell[]; turn: number; round: number }>('tic-tac-toe')).current
  const saved = boot?.started ? boot : null
  const [mode, setMode] = useState<PlayMode>(saved?.mode || 'computer')
  const [names, setNames] = useState<[string, string]>(saved?.names || ['You', 'Computer'])
  const [started, setStarted] = useState(Boolean(saved))
  const [round, setRound] = useState(saved?.round || 0)
  const [board, setBoard] = useState<Cell[]>(() => saved?.board || Array(9).fill(''))
  const [turn, setTurn] = useState(saved?.turn || 0)
  const result = winnerOf(board)

  useEffect(() => {
    if (!started) return
    writeLocalMatch('tic-tac-toe', { started: true, mode, names, board, turn, round })
  }, [started, mode, names, board, turn, round])

  function start() {
    unlockAudio()
    play('deal')
    setStarted(true)
    setRound((n) => n + 1)
    setBoard(Array(9).fill(''))
    setTurn(0)
  }

  function place(i: number, mark: Cell, nextBoard = board) {
    if (nextBoard[i] || result != null) return nextBoard
    const copy = [...nextBoard]
    copy[i] = mark
    play(mark === 'X' ? 'tap' : 'whoosh')
    return copy
  }

  function tap(i: number) {
    if (!started || result != null) return
    if (mode === 'computer' && turn !== 0) return
    unlockAudio()
    const after = place(i, turn === 0 ? 'X' : 'O')
    setBoard(after)
    const w = winnerOf(after)
    if (w) play(w === 'X' ? 'win' : w === 'O' ? 'lose' : 'tick')
    setTurn(1 - turn)
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || result != null) return
    const t = window.setTimeout(() => {
      setBoard((prev) => {
        const after = place(bestMove(prev), 'O', prev)
        const w = winnerOf(after)
        if (w) play(w === 'O' ? 'lose' : w === 'X' ? 'win' : 'tick')
        return after
      })
      setTurn(0)
    }, 280)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, result])

  return (
    <GameShell title="Tic-Tac-Toe" onExit={() => { clearLocalMatch('tic-tac-toe'); onExit() }} gameId="tic-tac-toe" clockOn={started} finished={started && result != null} score={result === 'X' ? 1 : 0} round={round}>
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-3">
          <p className="text-center text-sm font-bold">
            {result == null ? `${turn === 0 ? names[0] : names[1]} to play (${turn === 0 ? 'X' : 'O'})` : 'Game over'}
          </p>
          <div className="mx-auto mt-4 grid max-w-[280px] grid-cols-3 gap-2 md:max-w-[380px] lg:max-w-[420px] lg:gap-3">
            {board.map((cell, i) => (
              <button
                key={i}
                type="button"
                onClick={() => tap(i)}
                className="aspect-square rounded-2xl bg-white text-3xl font-extrabold shadow-sm"
              >
                {cell}
              </button>
            ))}
          </div>
          {result != null && (
            <>
              <ResultBanner text={result === '' ? 'Draw' : `${result === 'X' ? names[0] : names[1]} wins`} />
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
