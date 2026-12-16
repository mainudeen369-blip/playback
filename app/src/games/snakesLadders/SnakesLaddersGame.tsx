import { useEffect, useRef, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import Dice, { useDiceRoll } from '../shared/Dice'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'
import BoardArt from './BoardArt'
import { JUMPS, cellAt, tokenPos } from './path'

type Props = { onExit: () => void }

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

export default function SnakesLaddersGame({ onExit }: Props) {
  const [mode, setMode] = useState<PlayMode>('computer')
  const [names, setNames] = useState<[string, string]>(['You', 'Computer'])
  const [started, setStarted] = useState(false)
  const [round, setRound] = useState(0)
  const [pos, setPos] = useState([0, 0])
  const [shown, setShown] = useState([0, 0])
  const [turn, setTurn] = useState(0)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('Roll a 1–6. Exact 100 wins.')
  const diceRoll = useDiceRoll()
  const live = useRef({ pos, turn, names, mode, busy })
  live.current = { pos, turn, names, mode, busy }
  const winner = pos[0] === 100 ? 0 : pos[1] === 100 ? 1 : null

  function start() {
    unlockAudio()
    play('deal')
    diceRoll.reset()
    setStarted(true)
    setRound((n) => n + 1)
    setPos([0, 0])
    setShown([0, 0])
    setTurn(0)
    setBusy(false)
    setMsg('Roll a 1–6. Exact 100 wins.')
  }

  async function walk(who: number, from: number, to: number) {
    if (from === to) {
      setShown((prev) => {
        const next = [...prev]
        next[who] = to
        return next
      })
      return
    }
    const step = to > from ? 1 : -1
    for (let n = from + step; step > 0 ? n <= to : n >= to; n += step) {
      await wait(90)
      setShown((prev) => {
        const next = [...prev]
        next[who] = n
        return next
      })
    }
  }

  async function finishRoll(n: number) {
    const who = live.current.turn
    const labels = live.current.names
    const current = live.current.pos
    const raw = current[who] + n
    if (raw > 100) {
      setMsg(`${labels[who]} rolled ${n}. Need exact ${100 - current[who]}.`)
      setTurn(1 - who)
      setBusy(false)
      return
    }
    await walk(who, current[who], raw)
    const landed = JUMPS[raw] ?? raw
    if (landed !== raw) {
      await wait(180)
      await walk(who, raw, landed)
    }
    const next = [...current]
    next[who] = landed
    setPos(next)
    setShown(next)
    if (landed > raw) {
      play('score')
      setMsg(`${labels[who]} rolled ${n}, climbed ${raw} → ${landed}`)
    } else if (landed < raw) {
      play('out')
      setMsg(`${labels[who]} rolled ${n}, snake ${raw} → ${landed}`)
    } else {
      setMsg(`${labels[who]} rolled ${n}, now on ${landed}`)
    }
    if (landed === 100) {
      play('win')
      setBusy(false)
      return
    }
    setTurn(1 - who)
    setBusy(false)
  }

  function roll() {
    if (!started || winner != null || busy || diceRoll.rolling) return
    unlockAudio()
    play('tick')
    setBusy(true)
    diceRoll.spin((n) => {
      void finishRoll(n)
    })
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || winner != null || busy) return
    const t = window.setTimeout(() => roll(), 480)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, winner, busy, pos])

  return (
    <GameShell
      title="Snakes & Ladders"
      onExit={onExit}
      points={pos[0]}
      pointsLabel="sq"
      gameId="snakes-ladders"
      clockOn={started}
      finished={winner != null}
      score={winner === 0 ? 1 : 0}
      round={round}
    >
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-2">
          <p className="text-center text-sm font-bold">{msg}</p>
          <p className="text-center text-xs font-extrabold text-[#913a22]">
            {names[0]} {pos[0]} · {names[1]} {pos[1]}
          </p>
          <div className="mt-3 flex justify-center">
            <Dice value={diceRoll.face} rolling={diceRoll.rolling} />
          </div>
          <div className="relative mx-auto mt-3 aspect-square w-full max-w-[340px] overflow-hidden rounded-xl bg-[#fff4de] p-1 ring-1 ring-ink/15 md:max-w-[480px] lg:max-w-[560px]">
            <div className="grid h-full grid-cols-10 grid-rows-10 gap-px">
              {Array.from({ length: 100 }, (_, i) => {
                const n = i + 1
                const { row, col } = cellAt(n)
                const jump = JUMPS[n]
                return (
                  <div
                    key={n}
                    style={{ gridRow: row + 1, gridColumn: col + 1 }}
                    className={`grid place-items-center text-[8px] font-extrabold lg:text-[11px] ${jump ? (jump > n ? 'bg-[#d9f2ea]' : 'bg-[#ffd8d2]') : 'bg-[#fffaf1]'}`}
                  >
                    {n}
                  </div>
                )
              })}
            </div>
            <BoardArt />
            {shown.map((square, slot) => {
              const spot = tokenPos(square, slot)
              return (
                <span
                  key={slot}
                  className="board-token absolute z-10 size-3.5 rounded-full ring-2 ring-white lg:size-5"
                  style={{
                    left: spot.left,
                    top: spot.top,
                    background: slot === 0 ? '#c2410c' : '#006A61',
                  }}
                />
              )
            })}
          </div>
          <p className="mt-2 text-center text-[11px] font-bold text-[#594e60]">Ladders climb. Snakes slide down.</p>
          {winner == null && (mode === 'friend' || turn === 0) && (
            <button
              type="button"
              onClick={roll}
              disabled={busy || diceRoll.rolling}
              className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white disabled:opacity-40"
            >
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
