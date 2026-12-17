import { useEffect, useRef, useState, type ReactNode } from 'react'
import ReactionBurst from '../../components/ReactionBurst'
import WinnerCelebration from '../../components/WinnerCelebration'
import type { ReactionFx } from '../../reactions/types'
import Dice from '../shared/Dice'
import { watchBoard } from '../shared/fitBoard'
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
  playPlease?: boolean
  playPleaseLabel?: string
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
  playPlease = false,
  playPleaseLabel = 'Play please',
}: Props) {
  const slot = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(280)

  useEffect(() => {
    const node = slot.current
    if (!node) return
    return watchBoard(node, setSize)
  }, [])

  const showCorners = seats.length >= 2
  const ids = playerIds?.length ? playerIds : seats.map((_, i) => String(i))

  return (
    <div ref={slot} className="flex min-h-0 flex-1 flex-col items-center justify-center md:flex-row">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
            <LudoCanvas fill tokens={tokens} turn={turn} canPick={canPick} onPick={onPick} />
            {showCorners
              ? seats.map((seat, index) => (
                  <div
                    key={`${seat.name}-${index}`}
                    className={`pointer-events-none absolute z-10 flex max-w-[46%] flex-col ${CORNER[index] || CORNER[index % 4]}`}
                  >
                    <p
                      className={`truncate rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm md:text-xs ${seat.active ? 'ring-2 ring-[#f59e0b]' : ''} ${playPlease && seat.active ? 'name-blink' : ''}`}
                      style={{ background: COLORS[index] || COLORS[index % 4] }}
                      title={seat.name}
                    >
                      {seat.name}
                      {playPlease && seat.active ? ` · ${playPleaseLabel}` : seat.you ? ' · you' : ''}
                    </p>
                    <p className="px-1 text-[9px] font-bold text-[#5c3418] md:text-[10px]">{seat.home}/4</p>
                  </div>
                ))
              : null}
            {alert && !celebration ? (
              <div className="pointer-events-none absolute inset-x-2 top-1.5 z-20 flex justify-center">
                <div className="pointer-events-auto flex max-w-[90%] items-center gap-1.5 rounded-full bg-[#211e37]/88 px-2.5 py-0.5 shadow-sm">
                  <p className="truncate font-display text-[11px] font-extrabold text-white md:text-sm">{alert}</p>
                  {onMuteVoice ? (
                    <button
                      type="button"
                      onClick={onMuteVoice}
                      className="shrink-0 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-extrabold text-[#211e37]"
                    >
                      {voiceOff ? voiceOffLabel : muteLabel}
                    </button>
                  ) : null}
                </div>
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
      <div className="relative flex h-[92px] w-full shrink-0 items-center justify-center gap-2 overflow-hidden px-2 md:h-full md:w-[140px] md:flex-col">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1 md:flex-col md:items-center">
          {seats.map((seat, index) => (
            <div key={`${seat.name}-${index}`} className="flex items-center gap-1">
              <p
                className={`max-w-[36vw] truncate rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white md:max-w-[100px] md:text-xs ${seat.active ? 'ring-2 ring-[#f59e0b]' : ''} ${playPlease && seat.active ? 'name-blink' : ''}`}
                style={{ background: COLORS[index] || COLORS[index % 4] }}
                title={seat.name}
              >
                {seat.name}
                {playPlease && seat.active ? ` · ${playPleaseLabel}` : seat.you ? ' · you' : ''}
              </p>
              <ReactionBurst fx={fx} compact playerId={ids[index]} />
            </div>
          ))}
        </div>
        {timer != null ? (
          <p
            className={`absolute top-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold md:static ${timer <= 5 ? 'bg-[#9f1239] text-white' : 'bg-[#211e37] text-[#fff7e8]'}`}
            aria-live="polite"
          >
            {timer}s {timerLabel}
          </p>
        ) : null}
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
