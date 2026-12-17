import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { play, unlockAudio } from '../../lib/sound'
import type { ReactionEvent, ReactionFx } from '../../reactions/types'
import { clearLocalMatch, readLocalMatch, writeLocalMatch } from '../../lib/playSession'
import GameShell from '../GameShell'
import { useDiceRoll } from '../shared/Dice'
import { ModeSetup, type PlayMode } from '../shared/kit'
import { CLIMB_MS, HOP_MS, SLIDE_MS } from './SnakesCanvas'
import SnakesTable from './SnakesTable'
import { JUMPS, WALK_DELAY_MS } from './path'

type Props = { onExit: () => void }

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

export default function SnakesLaddersGame({ onExit }: Props) {
  const { user } = useAuth()
  const myName = user?.displayName?.trim() || 'You'
  const boot = useRef(
    readLocalMatch<{
      started: boolean
      mode: PlayMode
      names: [string, string]
      pos: number[]
      shown: number[]
      turn: number
      round: number
      msg: string
    }>('snakes-ladders'),
  ).current
  const saved = boot?.started ? boot : null
  const [mode, setMode] = useState<PlayMode>(saved?.mode || 'computer')
  const [names, setNames] = useState<[string, string]>(saved?.names || [myName, 'Computer'])
  const [started, setStarted] = useState(Boolean(saved))
  const [round, setRound] = useState(saved?.round || 0)
  const [pos, setPos] = useState(() => saved?.pos || [0, 0])
  const [shown, setShown] = useState(() => saved?.shown || saved?.pos || [0, 0])
  const [turn, setTurn] = useState(saved?.turn || 0)
  const [busy, setBusy] = useState(false)
  const [paused, setPaused] = useState(false)
  const [rolled, setRolled] = useState<number | null>(null)
  const [msg, setMsg] = useState(saved?.msg || 'Tap the dice. Exact 100 wins.')
  const diceRoll = useDiceRoll()
  const [fx, setFx] = useState<ReactionFx | null>(null)
  const fxSeq = useRef(0)
  const live = useRef({ pos, turn, names, mode, busy })
  live.current = { pos, turn, names, mode, busy }
  const winner = pos[0] === 100 ? 0 : pos[1] === 100 ? 1 : null

  useEffect(() => {
    if (!started) return
    writeLocalMatch('snakes-ladders', { started: true, mode, names, pos, shown, turn, round, msg })
  }, [started, mode, names, pos, shown, turn, round, msg])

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
    setPaused(false)
    setRolled(null)
    setMsg(`${myName}, tap the dice.`)
    setNames((prev) => [prev[0] || myName, mode === 'computer' ? 'Computer' : prev[1] || 'Friend'])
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
      await wait(HOP_MS + 50)
    }
  }

  async function finishRoll(n: number) {
    const who = live.current.turn
    const labels = live.current.names
    const current = live.current.pos
    const raw = current[who] + n
    if (raw > 100) {
      setMsg(`${labels[who]} rolled ${n}. Need exact ${100 - current[who]}.`)
      setPaused(false)
      setTurn(1 - who)
      setBusy(false)
      return
    }
    await walk(who, current[who], raw)
    const landed = JUMPS[raw] ?? raw
    if (landed !== raw) {
      await wait(180)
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
    setPaused(false)
    setRolled(null)
    if (landed === 100) {
      setBusy(false)
      return
    }
    setTurn(1 - who)
    setBusy(false)
  }

  function roll() {
    if (!started || winner != null || busy || diceRoll.rolling) return
    if (mode === 'computer' && turn !== 0 && live.current.turn !== 1) return
    unlockAudio()
    setBusy(true)
    setRolled(null)
    diceRoll.spin((n) => {
      const who = live.current.turn
      setRolled(n)
      setPaused(true)
      setMsg(`${live.current.names[who]} rolled ${n}`)
      void (async () => {
        await wait(WALK_DELAY_MS)
        await finishRoll(n)
      })()
    })
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || winner != null || busy) return
    const t = window.setTimeout(() => roll(), 700)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, winner, busy, pos])

  const canRoll = started && winner == null && (mode === 'friend' || turn === 0) && !busy && diceRoll.phase === 'idle'
  const hint =
    winner != null
      ? `${names[winner]} reached 100.`
      : diceRoll.phase !== 'idle'
        ? `${names[turn]} is rolling`
        : paused
          ? `${names[turn]} rolled ${rolled}. Watch the coin.`
          : busy
            ? `${names[turn]} is walking`
            : canRoll
              ? `${names[turn]}, tap the dice to roll.`
              : `${names[turn]} is playing`
  const alert =
    winner != null
      ? ''
      : diceRoll.phase !== 'idle'
        ? `${names[turn]} rolling`
        : paused
          ? `${names[turn]} rolled ${rolled}`
          : busy
            ? `${names[turn]} walking`
            : `${names[turn]}, your turn`

  return (
    <GameShell
      title="Snakes & Ladders"
      onExit={() => {
        clearLocalMatch('snakes-ladders')
        onExit()
      }}
      points={pos[0]}
      pointsLabel="sq"
      gameId="snakes-ladders"
      clockOn={started}
      finished={winner != null}
      score={winner === 0 ? 1 : 0}
      round={round}
      focus={started}
      fit={started}
      reactOn={false}
      reactWith={mode === 'computer' ? names[1] : undefined}
    >
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <p className="sr-only">{msg}</p>
          <SnakesTable
            seats={names.map((name, slot) => ({
              name,
              square: shown[slot],
              active: turn === slot && winner == null,
            }))}
            positions={shown}
            diceFace={diceRoll.face}
            dicePhase={diceRoll.phase}
            canRoll={canRoll}
            onRoll={roll}
            hint={hint}
            alert={alert}
            fx={fx}
            playerIds={['0', '1']}
            celebration={
              winner != null
                ? {
                    title: 'Congrats',
                    detail: `${names[winner]} reached 100.`,
                    actionLabel: 'Play again',
                    onAction: start,
                  }
                : null
            }
          />
        </div>
      )}
    </GameShell>
  )
}
