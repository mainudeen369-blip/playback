import { useEffect, useRef, useState } from 'react'
import { clearLocalMatch, readLocalMatch, writeLocalMatch } from '../../lib/playSession'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ModeSetup, ResultBanner, randomPick, type PlayMode } from '../shared/kit'

type Props = { onExit: () => void }
type Throw = 'stone' | 'paper' | 'scissors'

const THROWS: Throw[] = ['stone', 'paper', 'scissors']
const LABEL: Record<Throw, string> = { stone: 'Stone', paper: 'Paper', scissors: 'Scissors' }
const BEATS: Record<Throw, Throw> = { stone: 'scissors', paper: 'stone', scissors: 'paper' }

export default function SpsGame({ onExit }: Props) {
  const boot = useRef(readLocalMatch<{ started: boolean; mode: PlayMode; names: [string, string]; roundNo: number; turn: number; picks: [Throw | null, Throw | null]; scores: number[]; msg: string; round: number }>('sps')).current
  const saved = boot?.started ? boot : null
  const [mode, setMode] = useState<PlayMode>(saved?.mode || 'computer')
  const [names, setNames] = useState<[string, string]>(saved?.names || ['You', 'Computer'])
  const [started, setStarted] = useState(Boolean(saved))
  const [roundNo, setRoundNo] = useState(saved?.roundNo || 0)
  const [turn, setTurn] = useState(saved?.turn || 0)
  const [picks, setPicks] = useState<[Throw | null, Throw | null]>(() => saved?.picks || [null, null])
  const [scores, setScores] = useState(() => saved?.scores || [0, 0])
  const [msg, setMsg] = useState(saved?.msg || '')
  const [round, setRound] = useState(saved?.round || 1)
  const done = round > 5

  useEffect(() => {
    if (!started) return
    writeLocalMatch('sps', { started: true, mode, names, roundNo, turn, picks, scores, msg, round })
  }, [started, mode, names, roundNo, turn, picks, scores, msg, round])

  function start() {
    unlockAudio()
    play('deal')
    setStarted(true)
    setRoundNo((n) => n + 1)
    setTurn(0)
    setPicks([null, null])
    setScores([0, 0])
    setRound(1)
    setMsg(`${names[0]} throws first. Best of 5.`)
  }

  function settle(a: Throw, b: Throw) {
    const next = [0, 0]
    if (a === b) setMsg(`Draw. Both threw ${LABEL[a]}.`)
    else if (BEATS[a] === b) {
      next[0] = 1
      play('score')
      setMsg(`${names[0]} wins the round. ${LABEL[a]} beats ${LABEL[b]}.`)
    } else {
      next[1] = 1
      play('out')
      setMsg(`${names[1]} wins the round. ${LABEL[b]} beats ${LABEL[a]}.`)
    }
    setScores([scores[0] + next[0], scores[1] + next[1]])
    setPicks([a, b])
    setRound(round + 1)
    setTurn(0)
    if (round >= 5) play('win')
  }

  function choose(move: Throw) {
    if (!started || done) return
    unlockAudio()
    play('tap')
    if (mode === 'computer') {
      settle(move, randomPick(THROWS))
      return
    }
    if (turn === 0) {
      setPicks([move, null])
      setTurn(1)
      setMsg(`Pass the phone to ${names[1]}. Keep the throw secret.`)
      return
    }
    settle(picks[0]!, move)
  }

  const reveal = mode === 'computer' || picks[1] != null || done

  return (
    <GameShell title="Stone Paper Scissors" onExit={() => { clearLocalMatch('sps'); onExit() }} points={scores[0]} gameId="sps" clockOn={started} finished={started && done} score={scores[0]} round={roundNo}>
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="pt-3">
          <p className="text-center text-xs font-extrabold tracking-wide text-[#913a22] uppercase">
            Round {Math.min(round, 5)} / 5 · {scores[0]}–{scores[1]}
          </p>
          <p className="mt-2 text-center text-sm font-bold">{msg}</p>
          {reveal && picks[0] && (
            <p className="mt-1 text-center text-sm font-extrabold">
              {names[0]}: {LABEL[picks[0]]} · {names[1]}: {picks[1] ? LABEL[picks[1]] : '…'}
            </p>
          )}
          {!done && (
            <div className="mt-5 grid grid-cols-3 gap-2">
              {THROWS.map((move) => (
                <button
                  key={move}
                  type="button"
                  onClick={() => choose(move)}
                  className="rounded-2xl bg-white px-2 py-4 text-sm font-extrabold shadow-sm"
                >
                  {LABEL[move]}
                </button>
              ))}
            </div>
          )}
          {done && (
            <>
              <ResultBanner
                text={scores[0] === scores[1] ? 'Draw match' : `${scores[0] > scores[1] ? names[0] : names[1]} wins the match`}
              />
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
