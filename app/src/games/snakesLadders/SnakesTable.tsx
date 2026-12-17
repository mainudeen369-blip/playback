import { useEffect, useRef, useState, type ReactNode } from 'react'
import ReactionBurst from '../../components/ReactionBurst'
import WinnerCelebration from '../../components/WinnerCelebration'
import type { ReactionFx } from '../../reactions/types'
import Dice from '../shared/Dice'
import { watchBoard } from '../shared/fitBoard'
import SnakesCanvas from './SnakesCanvas'

type Seat = {
  name: string
  square: number
  active: boolean
}

type Props = {
  seats: Seat[]
  positions: number[]
  diceFace: number | null
  dicePhase: 'idle' | 'rolling' | 'landing'
  canRoll: boolean
  onRoll: () => void
  hint: string
  alert?: string
  fx?: ReactionFx | null
  playerIds?: string[]
  footer?: ReactNode
  celebration?: {
    title: string
    detail: string
    actionLabel?: string
    onAction?: () => void
    waiting?: string
  } | null
}

export default function SnakesTable({
  seats,
  positions,
  diceFace,
  dicePhase,
  canRoll,
  onRoll,
  hint,
  alert,
  fx = null,
  playerIds,
  footer,
  celebration = null,
}: Props) {
  const slot = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(280)
  const ids = playerIds?.length ? playerIds : seats.map((_, i) => String(i))

  useEffect(() => {
    const node = slot.current
    if (!node) return
    return watchBoard(node, setSize)
  }, [])

  return (
    <div ref={slot} className="flex min-h-0 flex-1 flex-col items-center justify-center md:flex-row">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
            <SnakesCanvas fill positions={positions} />
            {alert && !celebration ? (
              <div className="pointer-events-none absolute inset-x-2 top-1.5 z-20 flex justify-center">
                <p className="max-w-[90%] truncate rounded-full bg-[#211e37]/88 px-2.5 py-0.5 font-display text-[11px] font-extrabold text-white shadow-sm md:text-sm">
                  {alert}
                </p>
              </div>
            ) : null}
            <div className="pointer-events-none absolute inset-x-0 bottom-8 z-20 flex justify-center">
              <div className="pointer-events-auto">
                <ReactionBurst fx={fx} anchor="tray" board="snakes" playerIds={ids} />
              </div>
            </div>
            {celebration ? (
              <div className="absolute inset-0 z-30 flex items-center justify-center rounded-[18px] bg-[#211e37]/22 p-3">
                <WinnerCelebration
                  compact
                  title={celebration.title}
                  detail={celebration.detail}
                  actionLabel={celebration.actionLabel}
                  onAction={celebration.onAction}
                  waiting={celebration.waiting}
                />
              </div>
            ) : null}
      </div>
      <div className="flex h-[92px] w-full shrink-0 items-center justify-center gap-2 overflow-hidden px-2 md:h-full md:w-[140px] md:flex-col">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1 md:flex-col md:items-center">
          {seats.map((seat, index) => (
            <p
              key={`${seat.name}-${index}`}
              className={`max-w-[42vw] truncate rounded-full px-2 py-0.5 text-[10px] font-extrabold md:max-w-[100px] md:text-xs ${seat.active ? 'bg-[#fff3d1] text-[#9A5B00] ring-2 ring-[#f59e0b]' : 'bg-white text-[#594e60]'}`}
              title={seat.name}
            >
              {seat.name} · {seat.square}
            </p>
          ))}
        </div>
        <Dice
          compact
          quiet
          value={diceFace}
          rolling={dicePhase === 'rolling'}
          landing={dicePhase === 'landing'}
          onRoll={onRoll}
          disabled={!canRoll}
          hint={hint}
        />
        {footer}
      </div>
    </div>
  )
}
