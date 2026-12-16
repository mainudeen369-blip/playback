import { useEffect, useRef, useState, type ReactNode } from 'react'
import Dice from '../shared/Dice'
import LudoCanvas from './LudoCanvas'

const COLORS = ['#e11d48', '#16a34a', '#ca8a04', '#1d4ed8', '#db2777', '#0f766e']
const CORNER = [
  'bottom-1 left-1 items-start text-left',
  'top-1 right-1 items-end text-right',
  'top-1 left-1 items-start text-left',
  'bottom-1 right-1 items-end text-right',
  'top-7 left-1 items-start text-left',
  'bottom-7 right-1 items-end text-right',
]

type Seat = {
  name: string
  home: number
  active: boolean
  you?: boolean
}

type Props = {
  seats: Seat[]
  tokens: Array<Array<{ pos: number }>>
  turn: number
  canPick: (player: number, index: number) => boolean
  onPick: (index: number) => void
  diceFace: number | null
  dicePhase: 'idle' | 'rolling' | 'landing'
  canRoll: boolean
  onRoll: () => void
  hint: string
  alert?: string
  footer?: ReactNode
}

export default function LudoTable({
  seats,
  tokens,
  turn,
  canPick,
  onPick,
  diceFace,
  dicePhase,
  canRoll,
  onRoll,
  hint,
  alert,
  footer,
}: Props) {
  const slot = useRef<HTMLDivElement>(null)
  const diceBox = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(280)

  useEffect(() => {
    const node = slot.current
    if (!node) return
    const fit = () => {
      const diceH = diceBox.current?.offsetHeight || 112
      const diceW = diceBox.current?.offsetWidth || 120
      const pad = 28
      const wide = node.clientWidth >= 720
      const next = wide
        ? Math.max(180, Math.floor(Math.min(node.clientHeight - pad, node.clientWidth - diceW - 24)))
        : Math.max(180, Math.floor(Math.min(node.clientWidth - 8, node.clientHeight - diceH - pad)))
      setSize(next)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(node)
    if (diceBox.current) observer.observe(diceBox.current)
    return () => observer.disconnect()
  }, [])

  const showCorners = seats.length >= 2

  return (
    <div ref={slot} className="flex min-h-0 flex-1 flex-col items-center justify-center md:flex-row md:gap-6">
      <div className="relative px-1 pt-3 pb-1" style={{ width: size + 8 }}>
        <div className="relative" style={{ width: size, height: size }}>
          <LudoCanvas fill tokens={tokens} turn={turn} canPick={canPick} onPick={onPick} />
          {showCorners
            ? seats.map((seat, index) => (
                <div
                  key={`${seat.name}-${index}`}
                  className={`pointer-events-none absolute z-10 flex max-w-[46%] flex-col ${CORNER[index] || CORNER[index % 4]}`}
                >
                  <p
                    className={`truncate rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm md:text-xs ${seat.active ? 'ring-2 ring-[#f59e0b]' : ''}`}
                    style={{ background: COLORS[index] || COLORS[index % 4] }}
                    title={seat.name}
                  >
                    {seat.you ? 'You · ' : ''}
                    {seat.name}
                  </p>
                  <p className="px-1 text-[9px] font-bold text-[#5c3418] md:text-[10px]">{seat.home}/4</p>
                </div>
              ))
            : null}
          {alert ? (
            <div
              role="alert"
              className="absolute inset-x-4 top-1/2 z-20 -translate-y-1/2 rounded-2xl bg-[#211e37] px-3 py-3 text-center font-display text-2xl font-extrabold text-[#fff7e8] shadow-[0_12px_30px_#211e3755]"
            >
              {alert}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-center justify-center">
        <div ref={diceBox} className="flex items-center justify-center gap-2">
          <Dice
            compact
            value={diceFace}
            rolling={dicePhase === 'rolling'}
            landing={dicePhase === 'landing'}
            onRoll={onRoll}
            disabled={!canRoll}
            hint={hint}
          />
        </div>
        {footer}
      </div>
    </div>
  )
}
