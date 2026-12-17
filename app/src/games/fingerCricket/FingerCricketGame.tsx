import { useEffect, useRef, useState } from 'react'
import BurstFX from '../../components/BurstFX'
import { clearLocalMatch, readLocalMatch, writeLocalMatch } from '../../lib/playSession'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ResultBanner } from '../shared/kit'
import HandFingers from './HandFingers'

type Props = { onExit: () => void }
type Phase = 'setup' | 'pick-bat' | 'pick-bowl' | 'reveal' | 'innings-end' | 'match-end'
type Mode = 'friend' | 'computer'

const FINGERS = [1, 2, 3, 4, 5, 6] as const

type FingerSave = {
  started: boolean
  mode: Mode
  names: string[]
  wicketsAllowed: number
  oversLimit: number
  phase: Phase
  innings: 1 | 2
  batter: number
  scores: number[]
  wickets: number[]
  balls: number
  target: number | null
  lastMsg: string
  winner: string | null
  round: number
}

export default function FingerCricketGame({ onExit }: Props) {
  const boot = useRef(readLocalMatch<FingerSave>('finger-cricket')).current
  const saved = boot?.started && boot.phase !== 'setup' ? boot : null
  const [mode, setMode] = useState<Mode>(saved?.mode || 'computer')
  const [names, setNames] = useState(saved?.names || ['You', 'Computer'])
  const [wicketsAllowed, setWicketsAllowed] = useState(saved?.wicketsAllowed || 2)
  const [oversLimit, setOversLimit] = useState(saved?.oversLimit || 0) // 0 = unlimited
  const [phase, setPhase] = useState<Phase>(saved?.phase || 'setup')
  const [innings, setInnings] = useState<1 | 2>(saved?.innings || 1)
  const [batter, setBatter] = useState(saved?.batter || 0)
  const [scores, setScores] = useState(() => saved?.scores || [0, 0])
  const [wickets, setWickets] = useState(() => saved?.wickets || [0, 0])
  const [balls, setBalls] = useState(saved?.balls || 0)
  const [target, setTarget] = useState<number | null>(saved?.target ?? null)
  const [batPick, setBatPick] = useState<number | null>(null)
  const [bowlPick, setBowlPick] = useState<number | null>(null)
  const [lastMsg, setLastMsg] = useState(saved?.lastMsg || '')
  const [winner, setWinner] = useState<string | null>(saved?.winner ?? null)
  const [round, setRound] = useState(saved?.round || 0)
  const [burst, setBurst] = useState<{ key: number; kind: 'win' | 'score' | 'out' } | null>(null)
  const [shake, setShake] = useState(false)

  const bowler = 1 - batter
  const maxBalls = oversLimit > 0 ? oversLimit * 6 : Infinity
  const isCpuBowler = mode === 'computer' && bowler === 1
  const isCpuBatter = mode === 'computer' && batter === 1

  useEffect(() => {
    if (phase === 'setup') return
    writeLocalMatch('finger-cricket', {
      started: true,
      mode,
      names,
      wicketsAllowed,
      oversLimit,
      phase,
      innings,
      batter,
      scores,
      wickets,
      balls,
      target,
      lastMsg,
      winner,
      round,
    })
  }, [phase, mode, names, wicketsAllowed, oversLimit, innings, batter, scores, wickets, balls, target, lastMsg, winner, round])

  useEffect(() => {
    setNames((prev) => [prev[0] || 'You', mode === 'computer' ? 'Computer' : prev[1] === 'Computer' ? 'Friend' : prev[1]])
  }, [mode])

  function start() {
    unlockAudio()
    play('deal')
    setScores([0, 0])
    setWickets([0, 0])
    setBalls(0)
    setTarget(null)
    setInnings(1)
    setBatter(0)
    setBatPick(null)
    setBowlPick(null)
    setWinner(null)
    setRound((n) => n + 1)
    setBurst(null)
    setLastMsg(`${names[0]} bats first · ${wicketsAllowed} wicket(s)${oversLimit ? ` · ${oversLimit} over(s)` : ''}`)
    setPhase('pick-bat')
  }

  function resolveBall(bat: number, bowl: number) {
    setBatPick(bat)
    setBowlPick(bowl)
    const nextBalls = balls + 1
    setBalls(nextBalls)

    if (bat === bowl) {
      play('out')
      setShake(true)
      window.setTimeout(() => setShake(false), 400)
      setBurst({ key: Date.now(), kind: 'out' })
      const nextW = [...wickets]
      nextW[batter] += 1
      setWickets(nextW)
      setLastMsg(`OUT! Both showed ${bat}. Wickets ${nextW[batter]}/${wicketsAllowed}`)
      if (nextW[batter] >= wicketsAllowed || nextBalls >= maxBalls) {
        setPhase('innings-end')
      } else {
        setPhase('reveal')
      }
      return
    }

    play('score')
    setBurst({ key: Date.now(), kind: 'score' })
    const nextScores = [...scores]
    nextScores[batter] += bat
    setScores(nextScores)
    setLastMsg(`${names[batter]} scored ${bat}. Total ${nextScores[batter]}/${wickets[batter]}`)

    if (innings === 2 && target != null && nextScores[batter] > target) {
      play('win')
      setBurst({ key: Date.now(), kind: 'win' })
      setWinner(names[batter])
      setPhase('match-end')
      return
    }
    if (nextBalls >= maxBalls) {
      setPhase('innings-end')
      return
    }
    setPhase('reveal')
  }

  function chooseBat(n: number) {
    unlockAudio()
    play('tap')
    if (isCpuBowler) {
      const cpu = FINGERS[Math.floor(Math.random() * 6)]
      window.setTimeout(() => resolveBall(n, cpu), 280)
      return
    }
    setBatPick(n)
    setPhase('pick-bowl')
  }

  function chooseBowl(n: number) {
    if (batPick == null) return
    unlockAudio()
    play('whoosh')
    resolveBall(batPick, n)
  }

  // CPU batting: auto-pick after short delay when it's CPU bat vs human bowl
  useEffect(() => {
    if (phase !== 'pick-bat' || !isCpuBatter) return
    const t = window.setTimeout(() => {
      const cpuBat = FINGERS[Math.floor(Math.random() * 6)]
      setBatPick(cpuBat)
      setPhase('pick-bowl')
    }, 600)
    return () => window.clearTimeout(t)
  }, [phase, isCpuBatter])

  function nextBall() {
    setBatPick(null)
    setBowlPick(null)
    if (wickets[batter] >= wicketsAllowed || balls >= maxBalls) {
      setPhase('innings-end')
      return
    }
    setPhase('pick-bat')
  }

  function endInnings() {
    if (innings === 1) {
      const t = scores[batter]
      setTarget(t)
      setInnings(2)
      setBatter(1)
      setBalls(0)
      setBatPick(null)
      setBowlPick(null)
      setLastMsg(`${names[1]} chases ${t + 1}`)
      setPhase('pick-bat')
      return
    }
    const a = scores[0]
    const b = scores[1]
    const w = a === b ? 'Draw' : a > b ? names[0] : names[1]
    setWinner(w)
    play(w === 'Draw' ? 'lose' : 'win')
    setBurst({ key: Date.now(), kind: w === 'Draw' ? 'out' : 'win' })
    setPhase('match-end')
  }

  return (
    <GameShell title="Finger Cricket" onExit={() => { clearLocalMatch('finger-cricket'); onExit() }} gameId="finger-cricket" clockOn={phase !== 'setup'} finished={phase === 'match-end'} score={scores[0]} round={round}>
      <section className={`relative space-y-4 pt-2 ${shake ? 'screen-shake' : ''}`}>
        <BurstFX trigger={burst?.key ?? null} kind={burst?.kind ?? 'spark'} />
        {phase === 'setup' && (
          <>
            <div className="rounded-[22px] border border-[#d7c4a4] bg-[#fff9ef] p-4 shadow-sm">
              <p className="font-display text-2xl font-extrabold">Hand cricket</p>
              <p className="mt-1 text-sm text-[#594e60]">
                Show fingers 1–6. Same as bowler = wicket. Your number = runs. Pick wickets & overs before you start.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'computer' as const, label: 'vs Computer' },
                  { id: 'friend' as const, label: 'Pass & play' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`min-h-11 rounded-[14px] text-sm font-extrabold ${mode === opt.id ? 'bg-[#006A61] text-white' : 'border border-[#cbb896] bg-white'}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase">Your name</span>
              <input
                value={names[0]}
                onChange={(e) => setNames([e.target.value, names[1]])}
                className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-[#fffaf1] px-3 text-sm font-semibold"
              />
            </label>
            {mode === 'friend' ? (
              <label className="block">
                <span className="mb-1 block text-xs font-bold uppercase">Friend name</span>
                <input
                  value={names[1]}
                  onChange={(e) => setNames([names[0], e.target.value])}
                  className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-[#fffaf1] px-3 text-sm font-semibold"
                />
              </label>
            ) : null}

            <div className="rounded-[16px] border border-[#e5d8c5] bg-white p-3">
              <p className="mb-2 text-xs font-bold tracking-wide text-[#594e60] uppercase">Match settings</p>
              <label className="mb-3 block">
                <span className="mb-1 flex justify-between text-sm font-extrabold">
                  Wickets <span className="text-[#006A61]">{wicketsAllowed}</span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={wicketsAllowed}
                  onChange={(e) => setWicketsAllowed(Number(e.target.value))}
                  className="w-full"
                />
                <span className="text-xs text-[#594e60]">How many outs before an innings ends</span>
              </label>
              <label className="block">
                <span className="mb-1 flex justify-between text-sm font-extrabold">
                  Overs <span className="text-[#c2410c]">{oversLimit === 0 ? 'Unlimited' : oversLimit}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={5}
                  value={oversLimit}
                  onChange={(e) => setOversLimit(Number(e.target.value))}
                  className="w-full"
                />
                <span className="text-xs text-[#594e60]">0 = play until wickets fall · each over = 6 balls</span>
              </label>
            </div>

            <div className="flex justify-center gap-4 py-2">
              <HandFingers count={3} tone="teal" size={88} label="You" />
              <HandFingers count={5} tone="coral" size={88} label={mode === 'computer' ? 'CPU' : 'Friend'} />
            </div>

            <button type="button" onClick={start} className="min-h-12 w-full rounded-[14px] bg-[#006A61] text-sm font-extrabold text-white">
              Start match
            </button>
          </>
        )}

        {phase !== 'setup' && phase !== 'match-end' && (
          <div className="grid grid-cols-2 gap-2">
            <ScoreCard
              name={names[0]}
              score={scores[0]}
              wickets={`${wickets[0]}/${wicketsAllowed}`}
              active={batter === 0}
              tag={batter === 0 ? (innings === 2 ? 'Chasing' : 'Batting') : 'Bowling'}
            />
            <ScoreCard
              name={names[1]}
              score={scores[1]}
              wickets={`${wickets[1]}/${wicketsAllowed}`}
              active={batter === 1}
              tag={batter === 1 ? (innings === 2 ? 'Chasing' : 'Batting') : 'Bowling'}
            />
          </div>
        )}

        {phase !== 'setup' && phase !== 'match-end' ? (
          <p className="text-center text-xs font-bold text-[#594e60]">
            Ball {balls}
            {oversLimit
              ? ` · ${Math.min(oversLimit, Math.floor(balls / 6) + 1)}/${oversLimit} overs`
              : ''}
            {target != null ? ` · Target ${target + 1}` : ''}
          </p>
        ) : null}

        {phase === 'pick-bat' && !isCpuBatter && (
          <PickPanel
            title={`${names[batter]} — bat`}
            hint={mode === 'friend' ? 'Friend look away. Pick your fingers.' : 'Pick your shot — computer bowls instantly.'}
            onPick={chooseBat}
            tone="teal"
          />
        )}

        {phase === 'pick-bat' && isCpuBatter && (
          <p className="rounded-[16px] bg-[#211e37] px-4 py-6 text-center text-sm font-extrabold text-[#ffd27c]">Computer is picking a shot…</p>
        )}

        {phase === 'pick-bowl' && (
          <PickPanel
            title={`${names[bowler]} — bowl`}
            hint={
              isCpuBatter
                ? 'Computer already chose a shot (hidden). Bowl now!'
                : mode === 'friend'
                  ? 'Batter look away. Pick your fingers.'
                  : 'Pick your delivery'
            }
            onPick={chooseBowl}
            tone="coral"
            preview={isCpuBatter ? undefined : batPick ?? undefined}
            hidePreview
          />
        )}

        {(phase === 'reveal' || phase === 'innings-end') && batPick != null && bowlPick != null && (
          <div className="space-y-3 rounded-[18px] border border-[#d7c4a4] bg-white p-4 text-center">
            <p className="text-sm font-bold text-[#594e60]">{lastMsg}</p>
            <div className="flex items-end justify-center gap-6">
              <div className="hand-pop">
                <HandFingers count={batPick} tone="teal" size={100} label={names[batter]} />
              </div>
              <span className="pb-10 font-display text-xl font-extrabold text-[#cbb896]">vs</span>
              <div className="hand-pop">
                <HandFingers count={bowlPick} tone="coral" size={100} label={names[bowler]} />
              </div>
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
          <div className="space-y-3">
            <ResultBanner text={winner === 'Draw' ? 'Draw!' : `${winner} wins!`} />
            <p className="text-center text-sm font-bold text-[#594e60]">
              {names[0]} {scores[0]}/{wickets[0]} · {names[1]} {scores[1]}/{wickets[1]}
            </p>
            <button type="button" onClick={() => setPhase('setup')} className="min-h-11 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white">
              Play again
            </button>
          </div>
        )}
      </section>
    </GameShell>
  )
}

function ScoreCard({
  name,
  score,
  wickets,
  active,
  tag,
}: {
  name: string
  score: number
  wickets: string
  active: boolean
  tag: string
}) {
  return (
    <div className={`rounded-[16px] border p-3 ${active ? 'border-[#006A61] bg-[#E0F7F4]' : 'border-[#e5d8c5] bg-white'}`}>
      <p className="truncate text-xs font-bold text-[#594e60]">{tag}</p>
      <p className="truncate text-sm font-extrabold">{name}</p>
      <p className="font-display text-2xl font-extrabold">
        {score}
        <span className="text-sm font-bold text-[#594e60]">/{wickets}</span>
      </p>
    </div>
  )
}

function PickPanel({
  title,
  hint,
  onPick,
  tone,
}: {
  title: string
  hint: string
  onPick: (n: number) => void
  tone: 'teal' | 'coral'
  preview?: number
  hidePreview?: boolean
}) {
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
            className="flex flex-col items-center justify-center rounded-[14px] border border-[#e5d8c5] bg-white py-2 hover:bg-[#f5ead8]"
          >
            <HandFingers count={n} tone={tone} size={72} />
          </button>
        ))}
      </div>
    </div>
  )
}
