import { useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'

type Props = { onExit: () => void }
type Phase = 'setup' | 'play' | 'out' | 'match-end'

function randomPage(): number {
  // Even page 2…400; last digit is runs (0 = out)
  return (Math.floor(Math.random() * 200) + 1) * 2
}

export default function BookCricketGame({ onExit }: Props) {
  const [names, setNames] = useState(['You', 'Friend'])
  const [phase, setPhase] = useState<Phase>('setup')
  const [innings, setInnings] = useState<1 | 2>(1)
  const [batter, setBatter] = useState(0)
  const [scores, setScores] = useState([0, 0])
  const [target, setTarget] = useState<number | null>(null)
  const [page, setPage] = useState<number | null>(null)
  const [runs, setRuns] = useState<number | null>(null)
  const [flipping, setFlipping] = useState(false)
  const [winner, setWinner] = useState<string | null>(null)
  const [round, setRound] = useState(0)

  function start() {
    unlockAudio()
    play('deal')
    setScores([0, 0])
    setTarget(null)
    setInnings(1)
    setBatter(0)
    setPage(null)
    setRuns(null)
    setWinner(null)
    setRound((n) => n + 1)
    setPhase('play')
  }

  function openBook() {
    if (flipping) return
    unlockAudio()
    play('book')
    setFlipping(true)
    window.setTimeout(() => {
      const p = randomPage()
      const r = p % 10
      setPage(p)
      setRuns(r)
      setFlipping(false)
      if (r === 0) {
        play('out')
        setPhase('out')
        return
      }
      play('score')
      const next = [...scores]
      next[batter] += r
      setScores(next)
      if (innings === 2 && target != null && next[batter] > target) {
        play('win')
        setWinner(names[batter])
        setPhase('match-end')
      }
    }, 450)
  }

  function endInnings() {
    if (innings === 1) {
      setTarget(scores[batter])
      setInnings(2)
      setBatter(1)
      setPage(null)
      setRuns(null)
      setPhase('play')
      return
    }
    const a = scores[0]
    const b = scores[1]
    setWinner(a === b ? 'Draw' : a > b ? names[0] : names[1])
    setPhase('match-end')
  }

  return (
    <GameShell title="Book Cricket" onExit={onExit} gameId="book-cricket" clockOn={phase !== 'setup'} finished={phase === 'match-end'} score={scores[0]} round={round}>
      <section className="space-y-4 pt-2">
        {phase === 'setup' && (
          <>
            <div className="rounded-[22px] border border-[#d7c4a4] bg-[#fff9ef] p-4 shadow-sm">
              <p className="font-display text-2xl font-extrabold">Open a page</p>
              <p className="mt-1 text-sm text-[#594e60]">
                Last digit of an even page = runs. Zero means out. Chase after first innings.
              </p>
            </div>
            {names.map((name, i) => (
              <label key={i} className="block">
                <span className="mb-1 block text-xs font-bold uppercase">Player {i + 1}</span>
                <input
                  value={name}
                  onChange={(e) => {
                    const next = [...names]
                    next[i] = e.target.value
                    setNames(next)
                  }}
                  className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-[#fffaf1] px-3 text-sm font-semibold"
                />
              </label>
            ))}
            <button type="button" onClick={start} className="min-h-12 w-full rounded-[14px] bg-[#9A5B00] text-sm font-extrabold text-white">
              Start match
            </button>
          </>
        )}

        {phase !== 'setup' && phase !== 'match-end' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className={`rounded-[16px] border p-3 ${batter === i ? 'border-[#9A5B00] bg-[#FFF3D1]' : 'border-[#e5d8c5] bg-white'}`}
                >
                  <p className="truncate text-xs font-bold text-[#594e60]">{batter === i ? 'Batting' : 'Waiting'}</p>
                  <p className="truncate text-sm font-extrabold">{names[i]}</p>
                  <p className="font-display text-2xl font-extrabold">{scores[i]}</p>
                </div>
              ))}
            </div>
            {target != null ? <p className="text-center text-sm font-extrabold text-[#913a22]">Target: {target + 1}</p> : null}
          </>
        )}

        {phase === 'play' && (
          <div className="space-y-3 rounded-[18px] border border-[#d7c4a4] bg-white p-4 text-center">
            <p className="font-display text-xl font-extrabold">{names[batter]}’s turn</p>
            <div
              className={`mx-auto flex h-40 w-28 flex-col items-center justify-center rounded-r-md rounded-l-sm border-2 border-[#211e37] bg-[#fff8e8] shadow-[6px_6px_0_#211e3722] transition-transform ${flipping ? 'scale-95 rotate-[-6deg]' : ''}`}
            >
              {page == null ? (
                <span className="text-sm font-bold text-[#594e60]">Closed book</span>
              ) : (
                <>
                  <span className="text-xs font-bold tracking-wide text-[#9A5B00]">PAGE</span>
                  <span className="font-display text-4xl font-extrabold">{page}</span>
                  <span className="mt-1 text-sm font-extrabold text-[#c2410c]">{runs === 0 ? 'OUT' : `+${runs} runs`}</span>
                </>
              )}
            </div>
            <button
              type="button"
              disabled={flipping}
              onClick={openBook}
              className="min-h-12 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white disabled:opacity-60"
            >
              {flipping ? 'Opening…' : 'Open random page'}
            </button>
          </div>
        )}

        {phase === 'out' && (
          <div className="space-y-3 rounded-[18px] bg-[#211e37] p-4 text-center text-[#fff7e8]">
            <p className="font-display text-2xl font-extrabold">Out!</p>
            <p className="text-sm text-[#d8cfc0]">
              Page {page} · {names[batter]} finished on {scores[batter]}
            </p>
            <button type="button" onClick={endInnings} className="min-h-11 w-full rounded-[14px] bg-[#ffa66e] text-sm font-extrabold text-[#2b2033]">
              {innings === 1 ? 'Start chase' : 'See result'}
            </button>
          </div>
        )}

        {phase === 'match-end' && (
          <div className="space-y-3 rounded-[22px] bg-[#211e37] p-5 text-center text-[#fff7e8]">
            <p className="text-xs font-bold tracking-[0.14em] text-[#ffd27c] uppercase">Result</p>
            <p className="font-display text-3xl font-extrabold">{winner === 'Draw' ? 'Draw!' : `${winner} wins!`}</p>
            <p className="text-sm text-[#d8cfc0]">
              {names[0]} {scores[0]} · {names[1]} {scores[1]}
            </p>
            <button type="button" onClick={start} className="min-h-11 w-full rounded-[14px] bg-[#ffa66e] text-sm font-extrabold text-[#2b2033]">
              Play again
            </button>
          </div>
        )}
      </section>
    </GameShell>
  )
}
