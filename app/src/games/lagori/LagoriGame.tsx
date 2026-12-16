import { useEffect, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ResultBanner } from '../shared/kit'

type Props = { onExit: () => void }
type Phase = 'throw' | 'stack' | 'dodge' | 'done'

export default function LagoriGame({ onExit }: Props) {
  const [phase, setPhase] = useState<Phase>('throw')
  const [power, setPower] = useState(50)
  const [stacked, setStacked] = useState(0)
  const [time, setTime] = useState(8)
  const [lane, setLane] = useState(1)
  const [ballLane, setBallLane] = useState(0)
  const [msg, setMsg] = useState('Hit throw when the power sits in the middle band.')
  const [score, setScore] = useState(0)
  const [round, setRound] = useState(0)

  function reset() {
    unlockAudio()
    play('deal')
    setPhase('throw')
    setPower(50)
    setStacked(0)
    setTime(8)
    setLane(1)
    setScore(0)
    setRound((n) => n + 1)
    setMsg('Hit throw when the power sits in the middle band.')
  }

  useEffect(() => {
    if (phase !== 'throw') return
    const t = window.setInterval(() => setPower((p) => (p + 4 > 100 ? 8 : p + 4)), 80)
    return () => window.clearInterval(t)
  }, [phase])

  function throwBall() {
    unlockAudio()
    if (power >= 42 && power <= 62) {
      play('score')
      setPhase('stack')
      setTime(8)
      setMsg('Tower is down. Tap Stack seven times before the ball comes back.')
    } else {
      play('out')
      setPhase('done')
      setMsg('Missed the lagori. Throw again.')
    }
  }

  useEffect(() => {
    if (phase !== 'stack') return
    const t = window.setInterval(() => {
      setTime((n) => {
        if (n <= 1) {
          play('lose')
          setPhase('done')
          setMsg('Time up. The other team got you out.')
          return 0
        }
        return n - 1
      })
    }, 1000)
    return () => window.clearInterval(t)
  }, [phase])

  function stack() {
    if (phase !== 'stack') return
    unlockAudio()
    play('tap')
    setStacked((n) => {
      const next = n + 1
      if (next >= 7) {
        setPhase('dodge')
        setTime(6)
        setBallLane(0)
        setMsg('Tower is back. Dodge the ball for 6 seconds. Move left or right.')
      }
      return next
    })
    setScore((s) => s + 10)
  }

  useEffect(() => {
    if (phase !== 'dodge') return
    const t = window.setInterval(() => {
      setBallLane(Math.floor(Math.random() * 3))
      setTime((n) => {
        if (n <= 1) {
          play('win')
          setPhase('done')
          setScore((s) => s + 50)
          setMsg('You stacked lagori and survived. Round won!')
          return 0
        }
        return n - 1
      })
    }, 1000)
    return () => window.clearInterval(t)
  }, [phase])

  useEffect(() => {
    if (phase === 'dodge' && lane === ballLane && time > 0) {
      play('out')
      setPhase('done')
      setMsg('The ball hit you.')
    }
  }, [lane, ballLane, phase, time])

  return (
    <GameShell title="Lagori" onExit={onExit} points={score} gameId="lagori" clockOn finished={phase === 'done'} score={score} round={round}>
      <div className="pt-3 text-center">
        <p className="text-sm font-bold">{msg}</p>
        {phase === 'throw' && (
          <>
            <div className="mt-4 h-4 overflow-hidden rounded-full bg-white">
              <div className="h-full bg-[#c2410c]" style={{ width: `${power}%` }} />
            </div>
            <button type="button" onClick={throwBall} className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
              Throw
            </button>
          </>
        )}
        {phase === 'stack' && (
          <>
            <p className="mt-3 font-display text-3xl font-extrabold">{stacked}/7 · {time}s</p>
            <button type="button" onClick={stack} className="mt-4 w-full rounded-2xl bg-[#006A61] py-4 text-sm font-extrabold text-white">
              Stack a stone
            </button>
          </>
        )}
        {phase === 'dodge' && (
          <>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[0, 1, 2].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setLane(n)}
                  className={`h-16 rounded-xl font-extrabold ${lane === n ? 'bg-ink text-white' : 'bg-white'} ${ballLane === n ? 'ring-4 ring-[#c2410c]' : ''}`}
                >
                  {ballLane === n ? 'Ball' : lane === n ? 'You' : ''}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs font-extrabold">{time}s</p>
          </>
        )}
        {phase === 'done' && (
          <>
            <ResultBanner text={msg} />
            <button type="button" onClick={reset} className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
              Play again
            </button>
          </>
        )}
      </div>
    </GameShell>
  )
}
