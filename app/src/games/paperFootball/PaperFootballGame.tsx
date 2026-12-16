import { useRef, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'

type Props = { onExit: () => void }

export default function PaperFootballGame({ onExit }: Props) {
  const [mode, setMode] = useState<PlayMode>('computer')
  const [names, setNames] = useState<[string, string]>(['You', 'Computer'])
  const [started, setStarted] = useState(false)
  const [round, setRound] = useState(0)
  const [turn, setTurn] = useState(0)
  const [aim, setAim] = useState(50)
  const [power, setPower] = useState(60)
  const [scores, setScores] = useState([0, 0])
  const [shots, setShots] = useState(0)
  const [msg, setMsg] = useState('Aim the paper triangle, then flick.')
  const done = shots >= 10
  const live = useRef({ scores, shots, turn, mode, names, aim, power })
  live.current = { scores, shots, turn, mode, names, aim, power }

  function start() {
    unlockAudio()
    play('deal')
    setStarted(true)
    setRound((n) => n + 1)
    setTurn(0)
    setScores([0, 0])
    setShots(0)
    setMsg('Aim the paper triangle, then flick.')
    live.current = { ...live.current, scores: [0, 0], shots: 0, turn: 0 }
  }

  function flick(a = live.current.aim, p = live.current.power, player = live.current.turn) {
    unlockAudio()
    play('whoosh')
    const miss = Math.abs(a - 50)
    const goal = miss < 12 && p > 35 && p < 88
    const nextScores = [...live.current.scores]
    const powerShown = Math.round(p)
    if (goal) {
      nextScores[player] += 1
      play('score')
      setMsg(`${live.current.names[player]} scored! Aim ${Math.round(a)}, power ${powerShown}.`)
    } else {
      play('out')
      setMsg(`${live.current.names[player]} missed. Aim ${Math.round(a)}, power ${powerShown}.`)
    }
    const nextShots = live.current.shots + 1
    const nextTurn = 1 - player
    live.current = { ...live.current, scores: nextScores, shots: nextShots, turn: nextTurn }
    setScores(nextScores)
    setShots(nextShots)
    if (nextShots >= 10) {
      play('win')
      return
    }
    setTurn(nextTurn)
    if (live.current.mode === 'computer' && nextTurn === 1) {
      window.setTimeout(() => flick(42 + Math.random() * 16, 48 + Math.random() * 28, 1), 500)
    }
  }

  return (
    <GameShell title="Paper Football" onExit={onExit} points={scores[0]} gameId="paper-football" clockOn={started} finished={started && done} score={scores[0]} round={round}>
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-3">
          <p className="text-center text-sm font-bold">{msg}</p>
          <p className="text-center text-xs font-extrabold">
            {names[0]} {scores[0]} – {scores[1]} {names[1]} · shot {Math.min(shots + 1, 10)}/10
          </p>
          <div className="relative mx-auto mt-4 h-44 max-w-[280px] rounded-t-[80px] bg-[#1f6b4a]">
            <div className="absolute top-3 right-10 left-10 h-10 rounded-t-md border-4 border-white/80" />
            <div className="absolute bottom-3 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 bg-[#fff7e9]" />
          </div>
          {!done && (mode === 'friend' || turn === 0) && (
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-extrabold">
                Aim
                <input type="range" min={0} max={100} value={aim} onChange={(e) => setAim(Number(e.target.value))} className="w-full" />
              </label>
              <label className="block text-xs font-extrabold">
                Power
                <input type="range" min={10} max={100} value={power} onChange={(e) => setPower(Number(e.target.value))} className="w-full" />
              </label>
              <button type="button" onClick={() => flick()} className="w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
                Flick
              </button>
            </div>
          )}
          {done && (
            <>
              <ResultBanner text={scores[0] === scores[1] ? 'Draw' : `${scores[0] > scores[1] ? names[0] : names[1]} wins the paper cup`} />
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
