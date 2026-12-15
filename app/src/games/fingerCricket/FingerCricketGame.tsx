import { useState } from 'react'
import GameShell from '../GameShell'

type Props = { onExit: () => void }
type Phase = 'setup' | 'pick-bat' | 'pick-bowl' | 'reveal' | 'innings-end' | 'match-end'

const FINGERS = [1, 2, 3, 4, 5, 6] as const

export default function FingerCricketGame({ onExit }: Props) {
  const [names, setNames] = useState(['You', 'Friend'])
  const [phase, setPhase] = useState<Phase>('setup')
  const [innings, setInnings] = useState<1 | 2>(1)
  const [batter, setBatter] = useState(0)
  const [scores, setScores] = useState([0, 0])
  const [target, setTarget] = useState<number | null>(null)
  const [batPick, setBatPick] = useState<number | null>(null)
  const [bowlPick, setBowlPick] = useState<number | null>(null)
  const [lastMsg, setLastMsg] = useState('')
  const [winner, setWinner] = useState<string | null>(null)

  const bowler = 1 - batter

  function start() {
    setScores([0, 0])
    setTarget(null)
    setInnings(1)
    setBatter(0)
    setBatPick(null)
    setBowlPick(null)
    setWinner(null)
    setLastMsg(`${names[0]} bats first. Hide the screen while each picks.`)
    setPhase('pick-bat')
  }

  function chooseBat(n: number) {
    setBatPick(n)
    setPhase('pick-bowl')
  }

  function chooseBowl(n: number) {
    setBowlPick(n)
    const bat = batPick!
    if (bat === n) {
      setLastMsg(`OUT! Both showed ${n}.`)
      setPhase('innings-end')
      return
    }
    const nextScores = [...scores]
    nextScores[batter] += bat
    setScores(nextScores)
    setLastMsg(`${names[batter]} scored ${bat}. Total ${nextScores[batter]}.`)

    if (innings === 2 && target != null && nextScores[batter] > target) {
      setWinner(names[batter])
      setPhase('match-end')
      return
    }
    setPhase('reveal')
  }

  function nextBall() {
    setBatPick(null)
    setBowlPick(null)
    setPhase('pick-bat')
  }

  function endInnings() {
    if (innings === 1) {
      const t = scores[batter]
      setTarget(t)
      setInnings(2)
      setBatter(1)
      setBatPick(null)
      setBowlPick(null)
      setLastMsg(`${names[1]} chases ${t + 1}.`)
      setPhase('pick-bat')
      return
    }
    const a = scores[0]
    const b = scores[1]
    setWinner(a === b ? 'Draw' : a > b ? names[0] : names[1])
    setPhase('match-end')
  }

  return (
    <GameShell title="Finger Cricket" onExit={onExit}>
      <section className="space-y-4 pt-2">
        {phase === 'setup' && (
          <>
            <div className="rounded-[22px] border border-[#d7c4a4] bg-[#fff9ef] p-4 shadow-sm">
              <p className="font-display text-2xl font-extrabold">Pass & play</p>
              <p className="mt-1 text-sm text-[#594e60]">
                Batter and bowler each pick 1–6. Same number = out. Different = batter’s number as runs.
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
            <button type="button" onClick={start} className="min-h-12 w-full rounded-[14px] bg-[#006A61] text-sm font-extrabold text-white">
              Start match
            </button>
          </>
        )}

        {phase !== 'setup' && phase !== 'match-end' && (
          <div className="grid grid-cols-2 gap-2">
            <ScoreCard name={names[0]} score={scores[0]} active={batter === 0} tag={innings === 1 && batter === 0 ? 'Batting' : batter === 0 ? 'Chasing' : 'Bowling'} />
            <ScoreCard name={names[1]} score={scores[1]} active={batter === 1} tag={batter === 1 ? (innings === 2 ? 'Chasing' : 'Batting') : 'Bowling'} />
          </div>
        )}

        {target != null && phase !== 'match-end' ? (
          <p className="text-center text-sm font-extrabold text-[#913a22]">Target: {target + 1}</p>
        ) : null}

        {phase === 'pick-bat' && (
          <PickPanel
            title={`${names[batter]} — bat`}
            hint="Friend look away. Pick your fingers."
            onPick={chooseBat}
          />
        )}

        {phase === 'pick-bowl' && (
          <PickPanel
            title={`${names[bowler]} — bowl`}
            hint="Batter look away. Pick your fingers."
            onPick={chooseBowl}
          />
        )}

        {(phase === 'reveal' || phase === 'innings-end') && batPick != null && bowlPick != null && (
          <div className="space-y-3 rounded-[18px] border border-[#d7c4a4] bg-white p-4 text-center">
            <p className="text-sm font-bold text-[#594e60]">{lastMsg}</p>
            <div className="flex justify-center gap-6 font-display text-4xl font-extrabold">
              <span className="text-[#006A61]">{batPick}</span>
              <span className="text-[#cbb896]">vs</span>
              <span className="text-[#c2410c]">{bowlPick}</span>
            </div>
            {phase === 'reveal' ? (
              <button type="button" onClick={nextBall} className="min-h-11 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white">
                Next ball
              </button>
            ) : (
              <button type="button" onClick={endInnings} className="min-h-11 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white">
                {innings === 1 ? 'Start chase' : 'See result'}
              </button>
            )}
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

function ScoreCard({ name, score, active, tag }: { name: string; score: number; active: boolean; tag: string }) {
  return (
    <div className={`rounded-[16px] border p-3 ${active ? 'border-[#006A61] bg-[#E0F7F4]' : 'border-[#e5d8c5] bg-white'}`}>
      <p className="truncate text-xs font-bold text-[#594e60]">{tag}</p>
      <p className="truncate text-sm font-extrabold">{name}</p>
      <p className="font-display text-2xl font-extrabold">{score}</p>
    </div>
  )
}

function PickPanel({ title, hint, onPick }: { title: string; hint: string; onPick: (n: number) => void }) {
  return (
    <div className="rounded-[18px] border border-[#d7c4a4] bg-[#fff9ef] p-4">
      <p className="font-display text-xl font-extrabold">{title}</p>
      <p className="mb-3 text-sm text-[#594e60]">{hint}</p>
      <div className="grid grid-cols-3 gap-2">
        {FINGERS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onPick(n)}
            className="min-h-14 rounded-[14px] bg-[#211e37] font-display text-2xl font-extrabold text-[#fff7e9] hover:bg-[#302d4e]"
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}
