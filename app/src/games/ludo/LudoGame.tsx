import { useEffect, useRef, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import Dice, { useDiceRoll } from '../shared/Dice'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'
import { absPath } from './board'
import LudoBoard from './LudoBoard'

type Props = { onExit: () => void }
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47])

type Token = { pos: number }

function startTokens(): Token[][] {
  return [
    Array.from({ length: 4 }, () => ({ pos: -1 })),
    Array.from({ length: 4 }, () => ({ pos: -1 })),
  ]
}

export default function LudoGame({ onExit }: Props) {
  const [mode, setMode] = useState<PlayMode>('computer')
  const [names, setNames] = useState<[string, string]>(['You', 'Computer'])
  const [started, setStarted] = useState(false)
  const [round, setRound] = useState(0)
  const [tokens, setTokens] = useState(startTokens)
  const [turn, setTurn] = useState(0)
  const [dice, setDice] = useState<number | null>(null)
  const [sixes, setSixes] = useState(0)
  const [msg, setMsg] = useState('Roll. A 6 leaves the yard.')
  const diceRoll = useDiceRoll()
  const live = useRef({ tokens, turn, dice, sixes, names, mode })
  live.current = { tokens, turn, dice, sixes, names, mode }
  const homeCount = (p: number) => tokens[p].filter((t) => t.pos === 57).length
  const winner = homeCount(0) === 4 ? 0 : homeCount(1) === 4 ? 1 : null

  function start() {
    unlockAudio()
    play('deal')
    diceRoll.reset()
    setStarted(true)
    setRound((n) => n + 1)
    setTokens(startTokens())
    setTurn(0)
    setDice(null)
    setSixes(0)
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
    const abs = absPath(player, token.pos)
    if (abs != null && !SAFE.has(abs)) {
      const other = 1 - player
      next[other].forEach((t) => {
        if (absPath(other, t.pos) === abs) {
          t.pos = -1
          play('out')
        }
      })
    } else play('score')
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
    const nextSixes = n === 6 ? run + 1 : 0
    if (nextSixes >= 3) {
      setDice(n)
      setMsg(`${labels[who]} rolled a third 6. Turn lost.`)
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
    setMsg(`${labels[who]} rolled ${n}. Pick a token on the board.`)
  }

  function roll() {
    if (!started || winner != null || dice != null || diceRoll.rolling) return
    unlockAudio()
    play('tick')
    diceRoll.spin((n) => settle(n))
  }

  function move(index: number) {
    if (dice == null || winner != null || diceRoll.rolling) return
    if (!canMove(turn, tokens[turn][index], dice)) return
    const next = applyMove(turn, index, dice)
    setTokens(next)
    const home = next[turn].every((t) => t.pos === 57)
    if (home) {
      play('win')
      setMsg(`${names[turn]} brought all tokens home.`)
      return
    }
    setMsg(`${names[turn]} moved. ${dice === 6 ? 'Six! Roll again.' : ''}`)
    finishTurn(dice, dice === 6)
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || winner != null || diceRoll.rolling) return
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
      move(pick)
    }, 520)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, dice, winner, tokens, diceRoll.rolling])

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
          <p className="text-center text-sm font-bold">{msg}</p>
          <p className="text-center text-xs font-extrabold text-[#913a22]">
            {names[0]} home {homeCount(0)}/4 · {names[1]} home {homeCount(1)}/4
          </p>
          <div className="mt-3 flex justify-center">
            <Dice value={diceRoll.face} rolling={diceRoll.rolling} />
          </div>
          <div className="mt-3">
            <LudoBoard
              tokens={tokens}
              turn={turn}
              canPick={(player, index) => dice != null && !diceRoll.rolling && canMove(player, tokens[player][index], dice)}
              onPick={move}
            />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs font-extrabold">
            <p className="rounded-xl bg-[#ffd7c8] py-2 text-[#c2410c]">{names[0]} · red yard</p>
            <p className="rounded-xl bg-[#cdeae4] py-2 text-[#006A61]">{names[1]} · green yard</p>
          </div>
          {winner == null && (mode === 'friend' || turn === 0) && (
            <button
              type="button"
              onClick={roll}
              disabled={dice != null || diceRoll.rolling}
              className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white disabled:opacity-40"
            >
              Roll dice
            </button>
          )}
          {winner != null && (
            <>
              <ResultBanner text={`${names[winner]} wins Ludo.`} />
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
