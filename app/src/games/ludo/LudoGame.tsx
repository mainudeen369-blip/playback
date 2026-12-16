import { useEffect, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'

type Props = { onExit: () => void }
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47])
const START = [0, 26]

type Token = { pos: number } // -1 yard, 0-50 path, 51-56 home stretch, 57 home

function startTokens(): Token[][] {
  return [
    Array.from({ length: 4 }, () => ({ pos: -1 })),
    Array.from({ length: 4 }, () => ({ pos: -1 })),
  ]
}

function absPath(player: number, pos: number) {
  if (pos < 0 || pos > 50) return null
  return (START[player] + pos) % 52
}

export default function LudoGame({ onExit }: Props) {
  const [mode, setMode] = useState<PlayMode>('computer')
  const [names, setNames] = useState<[string, string]>(['You', 'Computer'])
  const [started, setStarted] = useState(false)
  const [tokens, setTokens] = useState(startTokens)
  const [turn, setTurn] = useState(0)
  const [dice, setDice] = useState<number | null>(null)
  const [sixes, setSixes] = useState(0)
  const [msg, setMsg] = useState('Roll. A 6 leaves the yard.')
  const homeCount = (p: number) => tokens[p].filter((t) => t.pos === 57).length
  const winner = homeCount(0) === 4 ? 0 : homeCount(1) === 4 ? 1 : null

  function start() {
    unlockAudio()
    play('deal')
    setStarted(true)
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
    setTurn(1 - turn)
  }

  function roll() {
    if (!started || winner != null || dice != null) return
    unlockAudio()
    const n = 1 + Math.floor(Math.random() * 6)
    play('tick')
    const nextSixes = n === 6 ? sixes + 1 : 0
    if (nextSixes >= 3) {
      setDice(n)
      setMsg(`${names[turn]} rolled a third 6. Turn lost.`)
      setSixes(0)
      setDice(null)
      setTurn(1 - turn)
      return
    }
    setDice(n)
    const options = movable(turn, n)
    if (options.length === 0) {
      setMsg(`${names[turn]} rolled ${n}. No move.`)
      window.setTimeout(() => finishTurn(n, n === 6), 400)
      return
    }
    setMsg(`${names[turn]} rolled ${n}. Pick a token.`)
  }

  function move(index: number) {
    if (dice == null || winner != null) return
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
    if (!started || mode !== 'computer' || turn !== 1 || winner != null) return
    const t = window.setTimeout(() => {
      if (dice == null) {
        roll()
        return
      }
      const options = movable(1, dice)
      if (!options.length) return
      const pick =
        options.find((i) => tokens[1][i].pos === -1 && dice === 6) ??
        options.sort((a, b) => tokens[1][b].pos - tokens[1][a].pos)[0]
      move(pick)
    }, 480)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, dice, winner, tokens])

  const colors = ['#c2410c', '#006A61']

  return (
    <GameShell title="Ludo" onExit={onExit} points={homeCount(0)} pointsLabel="home">
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-2">
          <p className="text-center text-sm font-bold">{msg}</p>
          <p className="text-center text-xs font-extrabold text-[#913a22]">
            {names[0]} home {homeCount(0)}/4 · {names[1]} home {homeCount(1)}/4
            {dice != null ? ` · dice ${dice}` : ''}
          </p>
          <div className="mt-3 space-y-3">
            {tokens.map((row, p) => (
              <div key={p} className="rounded-2xl bg-white p-3 shadow-sm">
                <p className="text-xs font-extrabold" style={{ color: colors[p] }}>
                  {names[p]}
                </p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {row.map((token, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => p === turn && move(i)}
                      className="rounded-xl py-3 text-xs font-extrabold text-white"
                      style={{ background: colors[p], opacity: token.pos === 57 ? 0.45 : 1 }}
                    >
                      {token.pos === -1 ? 'Yard' : token.pos === 57 ? 'Home' : token.pos}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {winner == null && (mode === 'friend' || turn === 0) && (
            <button type="button" onClick={roll} disabled={dice != null} className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white disabled:opacity-40">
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
