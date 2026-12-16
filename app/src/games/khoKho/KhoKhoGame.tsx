import { useEffect, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ResultBanner } from '../shared/kit'

type Props = { onExit: () => void }

export default function KhoKhoGame({ onExit }: Props) {
  const [chaser, setChaser] = useState(0)
  const [runner, setRunner] = useState(4)
  const [time, setTime] = useState(20)
  const [score, setScore] = useState(0)
  const [started, setStarted] = useState(false)
  const [round, setRound] = useState(0)
  const [msg, setMsg] = useState('Tap a sitting friend to give kho, then tap Catch if you sit next to the runner.')
  const [caught, setCaught] = useState(false)
  const over = started && (time <= 0 || caught)

  function start() {
    unlockAudio()
    play('deal')
    setChaser(0)
    setRunner(4)
    setTime(20)
    setScore(0)
    setCaught(false)
    setStarted(true)
    setRound((n) => n + 1)
    setMsg('Tap a sitting friend to give kho, then tap Catch if you sit next to the runner.')
  }

  useEffect(() => {
    if (!started || over) return
    const t = window.setInterval(() => {
      setTime((n) => n - 1)
      setRunner((r) => (r + (Math.random() > 0.5 ? 1 : 7)) % 8)
    }, 700)
    return () => window.clearInterval(t)
  }, [started, over])

  useEffect(() => {
    if (started && time <= 0) play('lose')
  }, [started, time])

  function kho(seat: number) {
    if (!started || over) return
    unlockAudio()
    play('whoosh')
    setChaser(seat)
    setMsg(`Kho! Chaser is now seat ${seat + 1}.`)
  }

  function catchRunner() {
    if (!started || over) return
    const dist = Math.min(Math.abs(chaser - runner), 8 - Math.abs(chaser - runner))
    if (dist <= 1) {
      play('win')
      setScore(100)
      setCaught(true)
      setMsg('Caught! The runner is out.')
    } else {
      play('out')
      setMsg('Too far. Give kho to a closer seat.')
    }
  }

  return (
    <GameShell title="Kho-Kho" onExit={onExit} points={score} gameId="kho-kho" clockOn={started} finished={over} score={score} round={round}>
      {!started ? (
        <div className="pt-4">
          <p className="text-sm font-bold">Eight seats in a ring. One chaser stands. Pass kho by touching a sitting friend. Catch the runner before time ends.</p>
          <button type="button" onClick={start} className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
            Start chase
          </button>
        </div>
      ) : (
        <div className="pt-3 text-center">
          <p className="text-sm font-bold">{msg}</p>
          <p className="text-xs font-extrabold text-[#913a22]">{time}s · chaser seat {chaser + 1} · runner seat {runner + 1}</p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {Array.from({ length: 8 }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => kho(i)}
                className={`rounded-2xl py-4 text-xs font-extrabold ${i === chaser ? 'bg-[#c2410c] text-white' : i === runner ? 'bg-[#006A61] text-white' : 'bg-white'}`}
              >
                {i === chaser ? 'Chaser' : i === runner ? 'Runner' : `Seat ${i + 1}`}
              </button>
            ))}
          </div>
          {!over && (
            <button type="button" onClick={catchRunner} className="mt-4 w-full rounded-2xl bg-ink py-3 text-sm font-extrabold text-white">
              Catch
            </button>
          )}
          {over && (
            <>
              <ResultBanner text={msg} />
              <button type="button" onClick={start} className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
                Chase again
              </button>
            </>
          )}
        </div>
      )}
    </GameShell>
  )
}
