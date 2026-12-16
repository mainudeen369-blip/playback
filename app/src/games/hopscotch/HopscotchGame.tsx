import { useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ResultBanner } from '../shared/kit'

type Props = { onExit: () => void }

const COURSE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

export default function HopscotchGame({ onExit }: Props) {
  const [step, setStep] = useState(0)
  const [lives, setLives] = useState(3)
  const [score, setScore] = useState(0)
  const [round, setRound] = useState(0)
  const [msg, setMsg] = useState('Tap the next chalk square in order. One foot only.')
  const done = lives <= 0 || step >= COURSE.length

  function reset() {
    unlockAudio()
    play('deal')
    setStep(0)
    setLives(3)
    setScore(0)
    setRound((n) => n + 1)
    setMsg('Tap the next chalk square in order. One foot only.')
  }

  function tap(n: number) {
    if (done) return
    unlockAudio()
    if (n === COURSE[step]) {
      play('tap')
      const next = step + 1
      setStep(next)
      setScore((s) => s + 10)
      setMsg(next >= COURSE.length ? 'You hopped home!' : `Good. Next is ${COURSE[next]}.`)
      if (next >= COURSE.length) play('win')
    } else {
      play('out')
      setLives((nLives) => nLives - 1)
      setMsg(`Wrong square. ${lives - 1} lives left.`)
      if (lives - 1 <= 0) play('lose')
    }
  }

  return (
    <GameShell title="Hopscotch" onExit={onExit} points={score} gameId="hopscotch" clockOn finished={done} score={score} round={round}>
      <div className="pt-3 text-center">
        <p className="text-sm font-bold">{msg}</p>
        <p className="text-xs font-extrabold text-[#913a22]">Lives {Math.max(lives, 0)} · next {COURSE[Math.min(step, COURSE.length - 1)]}</p>
        <div className="mx-auto mt-4 flex max-w-[220px] flex-col items-center gap-2">
          <button type="button" onClick={() => tap(10)} className="h-14 w-28 rounded-t-full bg-[#fffaf1] text-lg font-extrabold shadow-sm">
            10
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={() => tap(9)} className="size-16 rounded-xl bg-[#ffe8e5] font-extrabold">9</button>
            <button type="button" onClick={() => tap(8)} className="size-16 rounded-xl bg-[#e0f7f4] font-extrabold">8</button>
          </div>
          {[7, 6, 5, 4, 3, 2, 1].map((n) => (
            <button key={n} type="button" onClick={() => tap(n)} className="h-12 w-24 rounded-xl bg-white font-extrabold shadow-sm">
              {n}
            </button>
          ))}
        </div>
        {done && (
          <>
            <ResultBanner text={step >= COURSE.length ? `You hopped home with ${score} points` : `Out with ${score} points`} />
            <button type="button" onClick={reset} className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
              Hop again
            </button>
          </>
        )}
      </div>
    </GameShell>
  )
}
