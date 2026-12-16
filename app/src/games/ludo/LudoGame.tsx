import { useCallback, useEffect, useRef, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import Dice, { useDiceRoll } from '../shared/Dice'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'
import { SAFE_ABS, absPath } from './board'
import LudoCanvas from './LudoCanvas'

type Props = { onExit: () => void }

type Token = { pos: number }

function startTokens(): Token[][] {
  return [
    Array.from({ length: 4 }, () => ({ pos: -1 })),
    Array.from({ length: 4 }, () => ({ pos: -1 })),
  ]
}

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

export default function LudoGame({ onExit }: Props) {
  const [mode, setMode] = useState<PlayMode>('computer')
  const [names, setNames] = useState<[string, string]>(['You', 'Computer'])
  const [started, setStarted] = useState(false)
  const [round, setRound] = useState(0)
  const [tokens, setTokens] = useState(startTokens)
  const [shown, setShown] = useState(startTokens)
  const [turn, setTurn] = useState(0)
  const [dice, setDice] = useState<number | null>(null)
  const [sixes, setSixes] = useState(0)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('Roll. A 6 leaves the yard.')
  const diceRoll = useDiceRoll()
  const live = useRef({ tokens, turn, dice, sixes, names, mode, busy })
  live.current = { tokens, turn, dice, sixes, names, mode, busy }
  const homeCount = (p: number) => tokens[p].filter((t) => t.pos === 57).length
  const winner = homeCount(0) === 4 ? 0 : homeCount(1) === 4 ? 1 : null

  function start() {
    unlockAudio()
    play('deal')
    diceRoll.reset()
    setStarted(true)
    setRound((n) => n + 1)
    setTokens(startTokens())
    setShown(startTokens())
    setTurn(0)
    setDice(null)
    setSixes(0)
    setBusy(false)
    setMsg('Roll. A 6 leaves the yard.')
  }

  function canMove(player: number, token: Token, n: number) {
    if (token.pos === 57) return false
    if (token.pos === -1) return n === 6
    return token.pos + n <= 57
  }

  function applyMove(player: number, index: number, n: number, current = tokens) {
    const next = current.map((row) => row.map((t) => ({ ...t })))
    const token = next[player][index]
    if (token.pos === -1 && n === 6) token.pos = 0
    else token.pos += n
    let captured = false
    const abs = absPath(player, token.pos)
    if (abs != null && !SAFE_ABS.has(abs)) {
      const other = 1 - player
      next[other].forEach((t) => {
        if (absPath(other, t.pos) === abs) {
          t.pos = -1
          captured = true
        }
      })
    }
    if (captured) play('capture')
    else if (token.pos === 57) play('home')
    return next
  }

  function movable(player: number, n: number, current = tokens) {
    return current[player].map((t, i) => (canMove(player, t, n) ? i : -1)).filter((i) => i >= 0)
  }

  function finishTurn(n: number, keep: boolean) {
    if (n === 6 && keep) {
      setSixes((s) => s + 1)
      setDice(null)
      return
    }
    setSixes(0)
    setDice(null)
    setTurn((t) => 1 - t)
  }

  function settle(n: number) {
    const { turn: who, sixes: run, names: labels, tokens: current } = live.current
    if (n === 6) play('six')
    const nextSixes = n === 6 ? run + 1 : 0
    if (nextSixes >= 3) {
      setDice(n)
      setMsg(`${labels[who]} rolled a third 6. Turn lost.`)
      play('out')
      setSixes(0)
      setDice(null)
      setTurn(1 - who)
      return
    }
    setDice(n)
    const options = movable(who, n, current)
    if (options.length === 0) {
      setMsg(`${labels[who]} rolled ${n}. No move.`)
      window.setTimeout(() => finishTurn(n, n === 6), 500)
      return
    }
    setMsg(`${labels[who]} rolled ${n}. Tap a glowing token.`)
  }

  function roll() {
    if (!started || winner != null || dice != null || diceRoll.rolling || busy) return
    unlockAudio()
    diceRoll.spin((n) => settle(n))
  }

  async function walkToken(player: number, index: number, from: number, to: number) {
    const steps: number[] = []
    if (from === -1) steps.push(0)
    else {
      for (let pos = from + 1; pos <= to; pos++) steps.push(pos)
    }
    for (const pos of steps) {
      await wait(125)
      play('hop')
      setShown((prev) => {
        const next = prev.map((row) => row.map((t) => ({ ...t })))
        next[player][index] = { pos }
        return next
      })
    }
  }

  async function move(index: number) {
    const { dice: n, turn: who, tokens: current, names: labels } = live.current
    if (n == null || winner != null || diceRoll.rolling || live.current.busy) return
    if (!canMove(who, current[who][index], n)) return
    setBusy(true)
    const from = current[who][index].pos
    const dest = from === -1 ? 0 : from + n
    await walkToken(who, index, from, dest)
    const next = applyMove(who, index, n, current)
    setTokens(next)
    setShown(next)
    const home = next[who].every((t) => t.pos === 57)
    if (home) {
      play('win')
      setMsg(`${labels[who]} brought all tokens home.`)
      setBusy(false)
      return
    }
    setMsg(`${labels[who]} moved. ${n === 6 ? 'Six! Roll again.' : ''}`)
    finishTurn(n, n === 6)
    setBusy(false)
  }

  const canPick = useCallback(
    (player: number, index: number) =>
      dice != null && !diceRoll.rolling && !busy && player === turn && canMove(player, shown[player][index], dice),
    [busy, dice, diceRoll.rolling, shown, turn],
  )

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || winner != null || diceRoll.rolling || busy) return
    const t = window.setTimeout(() => {
      if (live.current.dice == null) {
        roll()
        return
      }
      const options = movable(1, live.current.dice, live.current.tokens)
      if (!options.length) return
      const pick =
        options.find((i) => live.current.tokens[1][i].pos === -1 && live.current.dice === 6) ??
        [...options].sort((a, b) => live.current.tokens[1][b].pos - live.current.tokens[1][a].pos)[0]
      void move(pick)
    }, 520)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, dice, winner, tokens, diceRoll.rolling, busy])

  return (
    <GameShell
      title="Ludo"
      onExit={onExit}
      points={homeCount(0)}
      pointsLabel="home"
      gameId="ludo"
      clockOn={started}
      finished={winner != null}
      score={winner === 0 ? 1 : 0}
      round={round}
    >
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-2">
          <div className="grid grid-cols-2 gap-2">
            {names.map((name, p) => (
              <div
                key={name + p}
                className={`rounded-2xl px-3 py-2 text-center shadow-sm ${turn === p && winner == null ? 'ring-2 ring-[#f59e0b] shadow-[0_0_18px_#f59e0b55]' : ''} ${p === 0 ? 'bg-[linear-gradient(180deg,#fecdd3,#fb7185)] text-[#7f1d1d]' : 'bg-[linear-gradient(180deg,#bbf7d0,#4ade80)] text-[#14532d]'}`}
              >
                <p className="text-xs font-extrabold">{name}</p>
                <p className="font-display text-lg font-extrabold">{homeCount(p)}/4 home</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-sm font-extrabold text-[#7c2d12]">{msg}</p>
          <div className="mt-3 flex justify-center [perspective:520px]">
            <Dice value={diceRoll.face} rolling={diceRoll.phase === 'rolling'} landing={diceRoll.phase === 'landing'} />
          </div>
          <div className="mt-3">
            <LudoCanvas tokens={shown} turn={turn} canPick={canPick} onPick={(index) => void move(index)} />
          </div>
          {winner == null && (mode === 'friend' || turn === 0) && (
            <button
              type="button"
              onClick={roll}
              disabled={dice != null || diceRoll.rolling || busy}
              className="mt-4 w-full rounded-2xl bg-[linear-gradient(180deg,#fb7185,#b91c1c)] py-3 text-sm font-extrabold text-white shadow-[0_7px_0_#7f1d1d,0_12px_24px_#7f1d1d44] disabled:opacity-40"
            >
              Roll dice
            </button>
          )}
          {winner != null && (
            <>
              <ResultBanner text={`${names[winner]} wins Ludo.`} />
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
