import { useEffect, useState } from 'react'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { ResultBanner, shuffled } from '../shared/kit'

type Props = { onExit: () => void }

const PAIRS = ['🪁', '🏏', '🎲', '⚽', '📚', '👑', '🎯', '🪙']

type Card = { id: number; face: string; open: boolean; gone: boolean }

function deal(): Card[] {
  return shuffled(PAIRS.flatMap((face, i) => [
    { id: i * 2, face, open: false, gone: false },
    { id: i * 2 + 1, face, open: false, gone: false },
  ]))
}

export default function MemoryGame({ onExit }: Props) {
  const [cards, setCards] = useState<Card[]>(deal)
  const [lock, setLock] = useState(false)
  const [moves, setMoves] = useState(0)
  const [round, setRound] = useState(0)
  const [flipped, setFlipped] = useState<number[]>([])
  const won = cards.every((c) => c.gone)

  function reset() {
    unlockAudio()
    play('deal')
    setCards(deal())
    setFlipped([])
    setMoves(0)
    setLock(false)
    setRound((n) => n + 1)
  }

  function tap(index: number) {
    if (lock || cards[index].open || cards[index].gone) return
    unlockAudio()
    play('unfold')
    const next = cards.map((c, i) => (i === index ? { ...c, open: true } : c))
    const now = [...flipped, index]
    setCards(next)
    setFlipped(now)
    if (now.length === 2) {
      setMoves((m) => m + 1)
      setLock(true)
    }
  }

  useEffect(() => {
    if (flipped.length !== 2) return
    const [a, b] = flipped
    const match = cards[a].face === cards[b].face
    const t = window.setTimeout(() => {
      setCards((prev) =>
        prev.map((c, i) => {
          if (i !== a && i !== b) return c
          return match ? { ...c, gone: true } : { ...c, open: false }
        }),
      )
      play(match ? 'score' : 'out')
      setFlipped([])
      setLock(false)
    }, 650)
    return () => window.clearTimeout(t)
  }, [flipped, cards])

  useEffect(() => {
    if (won && moves > 0) play('win')
  }, [won, moves])

  return (
    <GameShell title="Memory" onExit={onExit} points={moves} pointsLabel="moves" gameId="memory" clockOn finished={won && moves > 0} score={moves} better="low" round={round}>
      <div className="pt-3">
        {won && moves > 0 ? <ResultBanner text={`Board cleared in ${moves} moves`} /> : <p className="text-center text-sm font-bold">Find every pair. {`${moves} ${moves === 1 ? 'move' : 'moves'}`}</p>}
        <div className="mx-auto mt-4 grid max-w-[360px] grid-cols-4 gap-2 md:max-w-[440px] lg:max-w-[480px] lg:gap-3">
          {cards.map((card, i) => (
            <button
              key={card.id}
              type="button"
              onClick={() => tap(i)}
              className={`aspect-square rounded-2xl text-2xl font-extrabold shadow-sm ${card.gone ? 'bg-[#006A61]/20' : card.open ? 'bg-white' : 'bg-[#c2410c] text-white'}`}
            >
              {card.gone ? '✓' : card.open ? card.face : '?'}
            </button>
          ))}
        </div>
        <button type="button" onClick={reset} className="mt-4 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
          Shuffle again
        </button>
      </div>
    </GameShell>
  )
}
