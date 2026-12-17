import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api/client'
import { useLanguage } from '../i18n/LanguageContext'
import { DEFAULT_ACTIONS } from '../reactions/defaults'
import { useReactionLang } from '../reactions/ReactionLangContext'
import { useReactions } from '../reactions/useReactions'
import type { ReactionAction, ReactionClip, ReactionEvent, ReactionFx } from '../reactions/types'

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
}

function mediaUrl(url: string) {
  if (!url || url.startsWith('http')) return url
  return `${api.base}${url}`
}

function pickClip(clips?: ReactionClip[]) {
  if (!clips?.length) return undefined
  return clips[Math.floor(Math.random() * clips.length)]
}

function Bubble({ pop, lang }: { pop: Pop; lang: string }) {
  const clip = pop.clip
  const isVideo = Boolean(clip && clip.mime.startsWith('video/'))
  const caption = pop.action?.caption?.[lang] || pop.action?.caption?.en || ''
  return (
    <div className="reaction-tray-pop" style={{ animationDelay: `${pop.delay}ms` }}>
      <div className="reaction-bubble reaction-bubble-tray">
        {clip ? (
          isVideo ? (
            <video src={mediaUrl(clip.url)} autoPlay muted playsInline loop={false} className="reaction-media" />
          ) : (
            <img src={mediaUrl(clip.url)} alt="" className="reaction-media" />
          )
        ) : (
          <span className="reaction-emoji reaction-emoji-tray">{pop.action?.fallback || '😂'}</span>
        )}
      </div>
      {caption ? <p className="reaction-caption">{caption}</p> : null}
    </div>
  )
}

export default function ReactionBurst({ fx, anchor = 'tray' }: Props) {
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
    if (!wanted.length) return
    setClosedSeq(0)
    setPops(
      wanted.map((event, i) => ({
        key: `${fx.seq}-${anchor}-${i}`,
        event,
        clip: pickClip(pack?.clips?.[event.kind]),
        action: actions.get(event.kind),
        delay: i * 90,
      })),
    )
    const timer = window.setTimeout(() => setPops([]), 3800)
    return () => window.clearTimeout(timer)
  }, [fx, anchor, pack, actions])

  if (!pops.length || closedSeq === fx?.seq) return null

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
