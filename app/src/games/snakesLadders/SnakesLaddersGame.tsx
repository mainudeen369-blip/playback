import { useEffect, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'

type Props = { onExit: () => void }

const JUMPS: Record<number, number> = {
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

function cellAt(n: number) {
  const i = n - 1
  const rowFromBottom = Math.floor(i / 10)
  const col = rowFromBottom % 2 === 0 ? i % 10 : 9 - (i % 10)
  const row = 9 - rowFromBottom
  return { row, col }
}

export default function SnakesLaddersGame({ onExit }: Props) {
  const [mode, setMode] = useState<PlayMode>('computer')
  const [names, setNames] = useState<[string, string]>(['You', 'Computer'])
  const [started, setStarted] = useState(false)
  const [pos, setPos] = useState([0, 0])
  const [turn, setTurn] = useState(0)
  const [dice, setDice] = useState<number | null>(null)
  const [msg, setMsg] = useState('Roll a 1–6. Exact 100 wins.')
  const winner = pos[0] === 100 ? 0 : pos[1] === 100 ? 1 : null

  function start() {
    unlockAudio()
    play('deal')
    setStarted(true)
    setPos([0, 0])
    setTurn(0)
    setDice(null)
    setMsg('Roll a 1–6. Exact 100 wins.')
  }

  function roll() {
    if (!started || winner != null) return
    unlockAudio()
    const n = 1 + Math.floor(Math.random() * 6)
    play('tick')
    setDice(n)
    const raw = pos[turn] + n
    if (raw > 100) {
      setMsg(`${names[turn]} rolled ${n}. Need exact ${100 - pos[turn]}.`)
      setTurn(1 - turn)
      return
    }
    const landed = JUMPS[raw] ?? raw
    const next = [...pos]
    next[turn] = landed
    setPos(next)
    if (landed > raw) {
      play('score')
      setMsg(`${names[turn]} rolled ${n}, climbed ${raw} → ${landed}`)
    } else if (landed < raw) {
      play('out')
      setMsg(`${names[turn]} rolled ${n}, snake ${raw} → ${landed}`)
    } else {
      setMsg(`${names[turn]} rolled ${n}, now on ${landed}`)
    }
    if (landed === 100) {
      play('win')
      return
    }
    setTurn(1 - turn)
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || winner != null) return
    const t = window.setTimeout(() => roll(), 520)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, winner, pos])

  return (
    <GameShell title="Snakes & Ladders" onExit={onExit}>
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-2">
          <p className="text-center text-sm font-bold">{msg}</p>
          <p className="text-center text-xs font-extrabold text-[#913a22]">
            {names[0]} {pos[0]} · {names[1]} {pos[1]} {dice != null ? `· last roll ${dice}` : ''}
          </p>
          <div className="relative mx-auto mt-3 grid aspect-square max-w-[320px] grid-cols-10 grid-rows-10 gap-px rounded-xl bg-ink/20 p-1">
            {Array.from({ length: 100 }, (_, i) => {
              const n = i + 1
              const { row, col } = cellAt(n)
              const jump = JUMPS[n]
              return (
                <div
                  key={n}
                  style={{ gridRow: row + 1, gridColumn: col + 1 }}
                  className={`relative grid place-items-center text-[8px] font-extrabold ${jump ? (jump > n ? 'bg-[#d9f2ea]' : 'bg-[#ffd8d2]') : 'bg-[#fffaf1]'}`}
                >
                  {n}
                  {pos[0] === n && <span className="absolute top-0 left-0 size-2 rounded-full bg-[#c2410c]" />}
                  {pos[1] === n && <span className="absolute right-0 bottom-0 size-2 rounded-full bg-[#006A61]" />}
                </div>
              )
            })}
          </div>
          {winner == null && (mode === 'friend' || turn === 0) && (
            <button type="button" onClick={roll} className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
              Roll dice
            </button>
          )}
          {winner != null && (
            <>
              <ResultBanner text={`${names[winner]} reached 100.`} />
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
