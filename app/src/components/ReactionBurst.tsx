import { useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { DEFAULT_ACTIONS } from '../reactions/defaults'
import { useReactionLang } from '../reactions/ReactionLangContext'
import { useReactions } from '../reactions/useReactions'
import type { ReactionAction, ReactionClip, ReactionEvent, ReactionFx } from '../reactions/types'
import ReactionMedia from './ReactionMedia'

const DICE_KINDS = new Set(['ludo.six', 'ludo.no_move', 'ludo.three_sixes', 'snakes.six'])

type Pop = {
  key: string
  event: ReactionEvent
  clip?: ReactionClip
  action?: ReactionAction
  delay: number
}

type Props = {
  fx?: ReactionFx | null
  anchor?: 'board' | 'dice' | 'tray'
  board?: 'ludo' | 'snakes'
  playerIds?: string[]
  playerId?: string
  compact?: boolean
}

function pickClip(clips?: ReactionClip[]) {
  if (!clips?.length) return undefined
  return clips[Math.floor(Math.random() * clips.length)]
}

function Bubble({ pop, lang }: { pop: Pop; lang: string }) {
  const clip = pop.clip
  const caption = pop.action?.caption?.[lang] || pop.action?.caption?.en || ''
  return (
    <div className="reaction-tray-pop" style={{ animationDelay: `${pop.delay}ms` }}>
      <div className="reaction-bubble reaction-bubble-tray">
        <ReactionMedia url={clip?.url} mime={clip?.mime} fallback={pop.action?.fallback || '😂'} />
      </div>
      {caption ? <p className="reaction-caption">{caption}</p> : null}
    </div>
  )
}

export default function ReactionBurst({ fx, anchor = 'tray', playerId, compact = false }: Props) {
  const { t } = useLanguage()
  const lang = useReactionLang()
  const pack = useReactions(lang)
  const last = useRef({ seq: 0, hasPack: false })
  const [pops, setPops] = useState<Pop[]>([])
  const [closedSeq, setClosedSeq] = useState(0)

  const actions = useMemo(() => new Map((pack?.actions?.length ? pack.actions : DEFAULT_ACTIONS).map((a) => [a.id, a])), [pack])

  useEffect(() => {
    if (!fx?.seq || !fx.events?.length) return
    if (last.current.seq === fx.seq && (last.current.hasPack || !pack)) return
    last.current = { seq: fx.seq, hasPack: Boolean(pack) }
    const wanted =
      anchor === 'dice'
        ? fx.events.filter((event) => DICE_KINDS.has(event.kind))
        : anchor === 'board'
          ? fx.events.filter((event) => !DICE_KINDS.has(event.kind))
          : fx.events
    const mine = playerId != null && playerId !== ''
      ? wanted.filter((event) => String(event.playerId ?? '') === String(playerId))
      : wanted
    if (!mine.length) {
      setPops([])
      return
    }
    setClosedSeq(0)
    setPops(
      mine.map((event, i) => ({
        key: `${fx.seq}-${anchor}-${playerId || 'all'}-${i}`,
        event,
        clip: pickClip(pack?.clips?.[event.kind]),
        action: actions.get(event.kind),
        delay: i * 90,
      })),
    )
    const timer = window.setTimeout(() => setPops([]), 3800)
    return () => window.clearTimeout(timer)
  }, [fx, anchor, pack, actions, playerId])

  if (!pops.length || closedSeq === fx?.seq) return null

  if (compact) {
    const pop = pops[0]
    return (
      <div className="reaction-name-pop" role="status">
        <div className="reaction-bubble reaction-bubble-name">
          <ReactionMedia url={pop.clip?.url} mime={pop.clip?.mime} fallback={pop.action?.fallback || '😂'} />
        </div>
      </div>
    )
  }

  return (
    <div className="reaction-tray" role="status">
      <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {pops.map((pop) => (
          <Bubble key={pop.key} pop={pop} lang={lang} />
        ))}
      </div>
      <button
        type="button"
        className="reaction-tray-close"
        onClick={() => {
          setClosedSeq(fx?.seq || 0)
          setPops([])
        }}
      >
        {t('closeReact')}
      </button>
    </div>
  )
}
