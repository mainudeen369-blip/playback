import { useEffect, useRef, useState } from 'react'
import ReactionBurst from '../../components/ReactionBurst'
import { play, unlockAudio } from '../../lib/sound'
import type { ReactionEvent, ReactionFx } from '../../reactions/types'
import GameShell from '../GameShell'
import Dice, { useDiceRoll } from '../shared/Dice'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'
import SnakesCanvas, { CLIMB_MS, HOP_MS, SLIDE_MS } from './SnakesCanvas'
import { JUMPS } from './path'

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
  const [fx, setFx] = useState<ReactionFx | null>(null)
  const fxSeq = useRef(0)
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
      play('hop')
      setShown((prev) => {
        const next = [...prev]
        next[who] = n
        return next
      })
      await wait(HOP_MS + 20)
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
      await wait(160)
      play(landed > raw ? 'climb' : 'slide')
      setShown((prev) => {
        const next = [...prev]
        next[who] = landed
        return next
      })
      await wait(landed > raw ? CLIMB_MS + 40 : SLIDE_MS + 40)
    }
    const next = [...current]
    next[who] = landed
    setPos(next)
    setShown(next)
    const events: ReactionEvent[] = []
    if (n === 6) events.push({ kind: 'snakes.six', playerId: String(who), at: 'dice' })
    if (landed > raw) {
      events.push({ kind: 'snakes.ladder', playerId: String(who), square: landed, from: raw })
      setMsg(`${labels[who]} rolled ${n}, climbed ${raw} → ${landed}`)
    } else if (landed < raw) {
      events.push({ kind: 'snakes.snake', playerId: String(who), square: landed, from: raw })
      setMsg(`${labels[who]} rolled ${n}, snake ${raw} → ${landed}`)
    } else {
      setMsg(`${labels[who]} rolled ${n}, now on ${landed}`)
    }
    if (landed === 100) {
      events.push({ kind: 'snakes.win', playerId: String(who), square: 100 })
      play('win')
    }
    if (events.length) {
      fxSeq.current += 1
      setFx({ seq: fxSeq.current, events })
    }
    if (landed === 100) {
      setBusy(false)
      return
    }
    setTurn(1 - who)
    setBusy(false)
  }

  function roll() {
    if (!started || winner != null || busy || diceRoll.rolling) return
    unlockAudio()
    setBusy(true)
    diceRoll.spin((n) => {
      void finishRoll(n)
    })
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || winner != null || busy) return
    const t = window.setTimeout(() => roll(), 520)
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
      reactWith={mode === 'computer' ? names[1] : undefined}
    >
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-2">
          <div className="grid grid-cols-2 gap-2">
            {names.map((name, slot) => (
              <div
                key={name + slot}
                className={`rounded-2xl px-3 py-2 text-center shadow-sm ${turn === slot && winner == null ? 'ring-2 ring-[#f59e0b] shadow-[0_0_18px_#f59e0b55]' : ''} ${slot === 0 ? 'bg-[linear-gradient(180deg,#fecdd3,#fb7185)] text-[#7f1d1d]' : 'bg-[linear-gradient(180deg,#99f6e4,#2dd4bf)] text-[#134e4a]'}`}
              >
                <p className="text-xs font-extrabold">{name}</p>
                <p className="font-display text-lg font-extrabold">Square {pos[slot]}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-sm font-extrabold text-[#7c2d12]">{msg}</p>
          <div className="mt-3 flex items-center justify-center gap-1 [perspective:520px]">
            <Dice value={diceRoll.face} rolling={diceRoll.phase === 'rolling'} landing={diceRoll.phase === 'landing'} />
            <ReactionBurst fx={fx} anchor="dice" board="snakes" playerIds={['0', '1']} />
          </div>
          <SnakesCanvas positions={shown}>
            <ReactionBurst fx={fx} board="snakes" playerIds={['0', '1']} />
          </SnakesCanvas>
          <p className="mt-2 text-center text-[11px] font-bold text-[#594e60]">Walk the squares. Ladders lift you up. Snakes slide you down.</p>
          {winner == null && (mode === 'friend' || turn === 0) && (
            <button
              type="button"
              onClick={roll}
              disabled={busy || diceRoll.rolling}
              className="mt-4 w-full rounded-2xl bg-[linear-gradient(180deg,#fb7185,#b91c1c)] py-3 text-sm font-extrabold text-white shadow-[0_7px_0_#7f1d1d,0_12px_24px_#7f1d1d44] disabled:opacity-40"
            >
              Roll dice
            </button>
          )}
          {winner != null && (
            <>
              <ResultBanner text={`${names[winner]} reached 100.`} />
              <button type="button" onClick={start} className="mt-3 w-full rounded-2xl bg-[#b91c1c] py-3 text-sm font-extrabold text-white">
                Play again
              </button>
            </>
          )}
        </div>
      )}
    </GameShell>
  )
}
