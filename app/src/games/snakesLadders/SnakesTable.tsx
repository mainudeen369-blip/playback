import { useEffect, useRef, useState, type ReactNode } from 'react'
import ReactionBurst from '../../components/ReactionBurst'
import WinnerCelebration from '../../components/WinnerCelebration'
import type { ReactionFx } from '../../reactions/types'
import Dice from '../shared/Dice'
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
  const diceBox = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(260)
  const ids = playerIds?.length ? playerIds : seats.map((_, i) => String(i))

  useEffect(() => {
    const node = slot.current
    if (!node) return
    const fit = () => {
      const diceH = diceBox.current?.offsetHeight || 110
      const diceW = diceBox.current?.offsetWidth || 120
      const pad = 16
      const wide = node.clientWidth >= 720
      const maxW = Math.min(node.clientWidth, window.innerWidth - 16)
      const maxH = Math.min(node.clientHeight, window.innerHeight - 16)
      const next = wide
        ? Math.max(160, Math.floor(Math.min(maxH - pad, maxW - diceW - 20)))
        : Math.max(160, Math.floor(Math.min(maxW - 8, maxH - diceH - pad)))
      setSize(Math.min(next, maxW))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(node)
    if (diceBox.current) observer.observe(diceBox.current)
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      {alert ? (
        <div role="status" className="flex shrink-0 items-center justify-center rounded-[14px] bg-[#211e37] px-3 py-1.5 text-center">
          <p className="max-w-full px-1 font-display text-xs font-extrabold text-white sm:text-sm md:text-base">{alert}</p>
        </div>
      ) : null}
      <div ref={slot} className="flex min-h-0 flex-1 flex-col items-center justify-center md:flex-row md:gap-6">
        <div className="relative" style={{ width: size, height: size }}>
          <SnakesCanvas fill positions={positions} />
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
        <div className="flex shrink-0 flex-col items-center justify-center">
          <div ref={diceBox} className="flex flex-col items-center justify-center gap-1">
            <div className="flex flex-wrap justify-center gap-1">
              {seats.map((seat, index) => (
                <p
                  key={`${seat.name}-${index}`}
                  className={`truncate rounded-full px-2 py-0.5 text-[10px] font-extrabold md:text-xs ${seat.active ? 'bg-[#fff3d1] text-[#9A5B00] ring-2 ring-[#f59e0b]' : 'bg-white text-[#594e60]'}`}
                  title={seat.name}
                >
                  {seat.name} · {seat.square}
                </p>
              ))}
            </div>
            <Dice
              compact
              value={diceFace}
              rolling={dicePhase === 'rolling'}
              landing={dicePhase === 'landing'}
              onRoll={onRoll}
              disabled={!canRoll}
              hint={hint}
            />
            <ReactionBurst fx={fx} anchor="tray" board="snakes" playerIds={ids} />
          </div>
          {footer}
        </div>
      </div>
    </div>
  )
}
