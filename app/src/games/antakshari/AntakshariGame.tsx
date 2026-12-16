import { useEffect, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ModeSetup, ResultBanner, randomPick, type PlayMode } from '../shared/kit'

type Props = { onExit: () => void }

const WORDS = [
  'apple', 'echo', 'orange', 'elephant', 'tree', 'egg', 'goat', 'tiger', 'rain', 'nest',
  'table', 'earth', 'house', 'engine', 'eagle', 'lamp', 'moon', 'night', 'train', 'towel',
  'sun', 'nose', 'ear', 'river', 'rose', 'star', 'road', 'drum', 'mango', 'ocean',
  'kite', 'eye', 'yard', 'dream', 'map', 'pot', 'tea', 'ant', 'tap', 'piano',
].map((w) => w.toLowerCase())

function first(word: string) {
  return word[0]
}
function last(word: string) {
  return word[word.length - 1]
}

export default function AntakshariGame({ onExit }: Props) {
  const [mode, setMode] = useState<PlayMode>('computer')
  const [names, setNames] = useState<[string, string]>(['You', 'Computer'])
  const [started, setStarted] = useState(false)
  const [round, setRound] = useState(0)
  const [used, setUsed] = useState<string[]>([])
  const [turn, setTurn] = useState(0)
  const [need, setNeed] = useState('a')
  const [typed, setTyped] = useState('')
  const [score, setScore] = useState([0, 0])
  const [msg, setMsg] = useState('Say a word that starts with the last letter. No song lyrics — original words only.')
  const [loser, setLoser] = useState<string | null>(null)

  function start() {
    unlockAudio()
    play('deal')
    setStarted(true)
    setRound((n) => n + 1)
    setUsed([])
    setTurn(0)
    setNeed('a')
    setTyped('')
    setScore([0, 0])
    setLoser(null)
    setMsg('Start with any word beginning with A.')
  }

  function accept(word: string, player: number) {
    const clean = word.trim().toLowerCase()
    if (!clean || first(clean) !== need || used.includes(clean) || !/^[a-z]+$/.test(clean)) {
      play('out')
      setMsg(`Need a new word starting with “${need.toUpperCase()}”.`)
      return false
    }
    play('score')
    setUsed((u) => [...u, clean])
    setNeed(last(clean))
    setScore((s) => {
      const next = [...s]
      next[player] += 1
      return next
    })
    setMsg(`${player === 0 ? names[0] : names[1]}: ${clean}. Next letter “${last(clean).toUpperCase()}”.`)
    setTyped('')
    setTurn(1 - player)
    return true
  }

  function submit() {
    unlockAudio()
    accept(typed, turn)
  }

  function pass() {
    play('lose')
    setLoser(turn === 0 ? names[0] : names[1])
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || loser) return
    const t = window.setTimeout(() => {
      const options = WORDS.filter((w) => first(w) === need && !used.includes(w))
      if (!options.length) {
        setLoser(names[1])
        play('win')
        return
      }
      accept(randomPick(options), 1)
    }, 500)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, need, used, loser])

  return (
    <GameShell title="Antakshari" onExit={onExit} points={score[0]} gameId="antakshari" clockOn={started} finished={started && loser != null} score={score[0]} round={round}>
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-3">
          <p className="text-sm font-bold">{msg}</p>
          <p className="mt-1 text-xs font-extrabold text-[#913a22]">
            {score[0]}–{score[1]} · used {used.length}
          </p>
          {!loser && (mode === 'friend' || turn === 0) && (
            <div className="mt-4 space-y-2">
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={`Word starting with ${need.toUpperCase()}`}
                className="w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm font-bold"
              />
              <button type="button" onClick={submit} className="w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
                Play word
              </button>
              <button type="button" onClick={pass} className="w-full rounded-2xl bg-white py-3 text-sm font-extrabold">
                I am stuck
              </button>
            </div>
          )}
          {loser && (
            <>
              <ResultBanner text={`${loser} is out. ${loser === names[0] ? names[1] : names[0]} wins Antakshari.`} />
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
