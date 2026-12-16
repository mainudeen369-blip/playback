import { useEffect, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { shuffled } from '../shared/kit'

type Props = { onExit: () => void }

const WORDS = [
  { word: 'Kite', mime: 'Hold a string and look up' },
  { word: 'Book Cricket', mime: 'Open a book and count runs' },
  { word: 'Thief', mime: 'Sneak and hide the chit' },
  { word: 'Hopscotch', mime: 'Hop on one foot' },
  { word: 'Ludo', mime: 'Roll a dice and walk tokens' },
  { word: 'Lagori', mime: 'Throw at a stone tower' },
  { word: 'Marbles', mime: 'Flick with a thumb' },
  { word: 'Snake & Ladders', mime: 'Climb up, then slide down' },
  { word: 'Gully Cricket', mime: 'Bat with a stick in a lane' },
  { word: 'Hide and Seek', mime: 'Cover eyes, then search' },
  { word: 'Paper Football', mime: 'Flick a folded triangle' },
  { word: 'Memory', mime: 'Flip two cards' },
  { word: 'Tic-Tac-Toe', mime: 'Draw X and O in the air' },
  { word: 'Antakshari', mime: 'Sing, then point to a friend' },
  { word: 'Five Stones', mime: 'Toss and scoop pebbles' },
  { word: 'Charades', mime: 'Wave arms, no talking' },
]

export default function CharadesGame({ onExit }: Props) {
  const [started, setStarted] = useState(false)
  const [round, setRound] = useState(0)
  const [deck, setDeck] = useState(WORDS)
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [skips, setSkips] = useState(0)
  const [time, setTime] = useState(60)
  const [showMime, setShowMime] = useState(false)
  const card = deck[i]
  const over = started && (time <= 0 || i >= deck.length)

  function start(lite = false) {
    unlockAudio()
    play('deal')
    setDeck(shuffled(WORDS))
    setI(0)
    setScore(0)
    setSkips(0)
    setTime(lite ? 45 : 60)
    setShowMime(lite)
    setStarted(true)
    setRound((n) => n + 1)
  }

  useEffect(() => {
    if (!started || over) return
    const t = window.setInterval(() => setTime((n) => n - 1), 1000)
    return () => window.clearInterval(t)
  }, [started, over])

  useEffect(() => {
    if (over) play('win')
  }, [over])

  function next(ok: boolean) {
    unlockAudio()
    play(ok ? 'score' : 'whoosh')
    if (ok) setScore((n) => n + 1)
    else setSkips((n) => n + 1)
    setI((n) => n + 1)
  }

  return (
    <GameShell title={showMime ? 'Dum Charades' : 'Charades'} onExit={onExit} points={score} gameId="charades" clockOn={started} finished={over} score={score} round={round}>
      {!started ? (
        <div className="space-y-3 pt-3">
          <p className="text-sm font-bold">Pass the phone. Act the word. Do not say it. Only the actor sees the screen.</p>
          <button type="button" onClick={() => start(false)} className="w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
            Charades · 60s
          </button>
          <button type="button" onClick={() => start(true)} className="w-full rounded-2xl bg-ink py-3 text-sm font-extrabold text-white">
            Dum Charades-lite · mime hint · 45s
          </button>
        </div>
      ) : (
        <div className="pt-4 text-center">
          <p className="text-xs font-extrabold text-[#913a22] uppercase">{time}s left · {score} correct · {skips} skip</p>
          {!over && card && (
            <>
              <p className="mt-8 font-display text-4xl font-extrabold">{card.word}</p>
              {showMime && <p className="mt-3 text-sm font-semibold text-[#594e60]">{card.mime}</p>}
              <div className="mt-8 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => next(true)} className="rounded-2xl bg-[#006A61] py-3 text-sm font-extrabold text-white">
                  Got it
                </button>
                <button type="button" onClick={() => next(false)} className="rounded-2xl bg-white py-3 text-sm font-extrabold">
                  Skip
                </button>
              </div>
            </>
          )}
          {over && (
            <>
              <p className="mt-8 font-display text-3xl font-extrabold">{score} words</p>
              <button type="button" onClick={() => start(showMime)} className="mt-6 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
                Play again
              </button>
              <button type="button" onClick={() => setStarted(false)} className="mt-2 w-full rounded-2xl bg-white py-3 text-sm font-extrabold">
                Change mode
              </button>
            </>
          )}
        </div>
      )}
    </GameShell>
  )
}
