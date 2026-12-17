import { useEffect, useRef, useState } from 'react'
import { clearLocalMatch, readLocalMatch, writeLocalMatch } from '../../lib/playSession'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ModeSetup, ResultBanner, type PlayMode } from '../shared/kit'

type Props = { onExit: () => void }

function cpuCount(current: number) {
  const left = 21 - current
  if (left <= 3) return left
  const avoid = (4 - (current % 4)) % 4
  return avoid === 0 ? 1 + Math.floor(Math.random() * 3) : avoid
}

export default function Game21({ onExit }: Props) {
  const boot = useRef(readLocalMatch<{ started: boolean; mode: PlayMode; names: [string, string]; round: number; count: number; turn: number; log: string }>('game-21')).current
  const saved = boot?.started ? boot : null
  const [mode, setMode] = useState<PlayMode>(saved?.mode || 'computer')
  const [names, setNames] = useState<[string, string]>(saved?.names || ['You', 'Computer'])
  const [started, setStarted] = useState(Boolean(saved))
  const [round, setRound] = useState(saved?.round || 0)
  const [count, setCount] = useState(saved?.count || 0)
  const [turn, setTurn] = useState(saved?.turn || 0)
  const [log, setLog] = useState(saved?.log || 'Count 1, 2, or 3. Whoever says 21 loses.')

  const over = count >= 21

  useEffect(() => {
    if (!started) return
    writeLocalMatch('game-21', { started: true, mode, names, round, count, turn, log })
  }, [started, mode, names, round, count, turn, log])

  function start() {
    unlockAudio()
    play('deal')
    setStarted(true)
    setRound((n) => n + 1)
    setCount(0)
    setTurn(0)
    setLog('Count 1, 2, or 3. Whoever says 21 loses.')
  }

  function add(n: number) {
    if (!started || over) return
    if (count + n > 21) return
    unlockAudio()
    play('tap')
    const next = count + n
    setCount(next)
    const said = Array.from({ length: n }, (_, i) => count + i + 1).join(', ')
    setLog(`${turn === 0 ? names[0] : names[1]} said ${said}`)
    if (next >= 21) {
      play('lose')
      return
    }
    setTurn(1 - turn)
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || over) return
    const t = window.setTimeout(() => add(cpuCount(count)), 420)
    return () => window.clearTimeout(t)
  }, [started, mode, turn, over, count])

  return (
    <GameShell title="Last number 21" onExit={() => { clearLocalMatch('game-21'); onExit() }} points={count} gameId="game-21" clockOn={started} finished={started && over} score={over && turn !== 0 ? 1 : 0} round={round}>
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-4 text-center">
          <p className="text-5xl font-extrabold">{count}</p>
          <p className="mt-2 text-sm font-bold">{log}</p>
          {!over && mode === 'friend' && <p className="mt-1 text-xs font-extrabold text-[#913a22]">{turn === 0 ? names[0] : names[1]} to play</p>}
          {!over && (mode === 'friend' || turn === 0) && (
            <div className="mt-5 grid grid-cols-3 gap-2">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={count + n > 21}
                  onClick={() => add(n)}
                  className="rounded-2xl bg-white py-4 text-lg font-extrabold shadow-sm disabled:opacity-40"
                >
                  +{n}
                </button>
              ))}
            </div>
          )}
          {over && (
            <>
              <ResultBanner text={`${turn === 0 ? names[0] : names[1]} said 21 and is out. ${turn === 0 ? names[1] : names[0]} wins.`} />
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
