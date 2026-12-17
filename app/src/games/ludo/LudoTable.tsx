import { useEffect, useRef, useState, type ReactNode } from 'react'
import ReactionBurst from '../../components/ReactionBurst'
import WinnerCelebration from '../../components/WinnerCelebration'
import type { ReactionFx } from '../../reactions/types'
import Dice from '../shared/Dice'
import LudoCanvas from './LudoCanvas'

const COLORS = ['#e11d48', '#16a34a', '#ca8a04', '#1d4ed8', '#9333ea', '#ea580c']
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
  timer?: number | null
  timerLabel?: string
  voiceOff?: boolean
  muteLabel?: string
  voiceOffLabel?: string
  onMuteVoice?: () => void
  celebration?: {
    title: string
    detail: string
    actionLabel?: string
    onAction?: () => void
    waiting?: string
  } | null
  footer?: ReactNode
  fx?: ReactionFx | null
  playerIds?: string[]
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
  timer = null,
  timerLabel = 'to roll',
  voiceOff = false,
  muteLabel = 'Turn off voice',
  voiceOffLabel = 'Voice off',
  onMuteVoice,
  celebration = null,
  footer,
  fx = null,
  playerIds,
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
  const ids = playerIds?.length ? playerIds : seats.map((_, i) => String(i))

  return (
    <div ref={slot} className="flex min-h-0 flex-1 flex-col items-center justify-center md:flex-row md:gap-6">
      <div className="relative px-1 pt-3 pb-1" style={{ width: size + 8 }}>
        <div className="relative" style={{ width: size, height: size }}>
          <LudoCanvas fill tokens={tokens} turn={turn} canPick={canPick} onPick={onPick}>
            <ReactionBurst fx={fx} board="ludo" playerIds={ids} />
          </LudoCanvas>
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
          {alert && !celebration ? (
            <div
              role="alert"
              className="pointer-events-none absolute inset-x-4 top-3 z-20 rounded-2xl border border-white/40 bg-[#211e37]/35 px-3 py-2 text-center shadow-[0_8px_20px_#211e3722] backdrop-blur-[2px]"
            >
              <p className="font-display text-xl font-extrabold text-white drop-shadow-[0_1px_2px_#211e37]">{alert}</p>
              {onMuteVoice ? (
                <button
                  type="button"
                  onClick={onMuteVoice}
                  className="pointer-events-auto mt-1 rounded-full bg-white/80 px-3 py-1 text-[11px] font-extrabold text-[#211e37]"
                >
                  {voiceOff ? voiceOffLabel : muteLabel}
                </button>
              ) : null}
            </div>
          ) : null}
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
      </div>
      <div className="flex shrink-0 flex-col items-center justify-center">
        <div ref={diceBox} className="flex flex-col items-center justify-center gap-1">
          {timer != null ? (
            <p
              className={`rounded-full px-3 py-0.5 text-xs font-extrabold ${timer <= 5 ? 'bg-[#9f1239] text-white' : 'bg-[#211e37] text-[#fff7e8]'}`}
              aria-live="polite"
            >
              {timer}s {timerLabel}
            </p>
          ) : null}
          <div className="grid grid-cols-[56px_auto_56px] items-start justify-center">
            <span aria-hidden />
            <Dice
              compact
              value={diceFace}
              rolling={dicePhase === 'rolling'}
              landing={dicePhase === 'landing'}
              onRoll={onRoll}
              disabled={!canRoll}
              hint={hint}
            />
            <ReactionBurst fx={fx} anchor="dice" board="ludo" playerIds={ids} />
          </div>
        </div>
        {footer}
      </div>
    </div>
  )
}
