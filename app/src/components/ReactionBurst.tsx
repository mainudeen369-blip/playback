import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api/client'
import { tokenPoint } from '../games/ludo/board'
import { tokenPos } from '../games/snakesLadders/path'
import { useLanguage } from '../i18n/LanguageContext'
import { DEFAULT_ACTIONS } from '../reactions/defaults'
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
  anchor?: 'board' | 'dice'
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

function pieceStyle(event: ReactionEvent, playerIds: string[], board: 'ludo' | 'snakes') {
  if (event.at === 'center' || (event.kind.endsWith('.win') && board === 'ludo')) {
    return { left: '50%', top: '50%' }
  }
  if (board === 'snakes') {
    const square = Number(event.square || 0)
    const slot = Math.max(0, playerIds.indexOf(String(event.playerId || '')))
    return tokenPos(square, slot)
  }
  const player = Math.max(0, playerIds.indexOf(String(event.playerId || '')))
  const index = Number.isInteger(event.tokenIndex) ? Number(event.tokenIndex) : 0
  const pos = event.pos == null ? -1 : Number(event.pos)
  const [row, col] = tokenPoint(player, pos, index)
  return {
    left: `${(col / 15) * 100}%`,
    top: `${(row / 15) * 100}%`,
  }
}

function Bubble({ pop, lang, board, playerIds, anchor }: { pop: Pop; lang: string; board: 'ludo' | 'snakes'; playerIds: string[]; anchor: 'board' | 'dice' }) {
  const clip = pop.clip
  const isVideo = Boolean(clip && clip.mime.startsWith('video/'))
  const caption = pop.action?.caption?.[lang] || pop.action?.caption?.en || ''
  const style = anchor === 'dice' ? undefined : pieceStyle(pop.event, playerIds, board)
  return (
    <div
      className={`pointer-events-none z-40 ${anchor === 'dice' ? 'reaction-pop-dice relative' : 'reaction-pop absolute'}`}
      style={{ ...style, animationDelay: `${pop.delay}ms` }}
    >
      <div className={`reaction-bubble ${anchor === 'dice' ? 'reaction-bubble-dice' : ''}`}>
        {clip ? (
          isVideo ? (
            <video src={mediaUrl(clip.url)} autoPlay muted playsInline loop={false} className="reaction-media" />
          ) : (
            <img src={mediaUrl(clip.url)} alt="" className="reaction-media" />
          )
        ) : (
          <span className={`reaction-emoji ${anchor === 'dice' ? 'reaction-emoji-dice' : ''}`}>{pop.action?.fallback || '😂'}</span>
        )}
      </div>
      {caption ? <p className="reaction-caption">{caption}</p> : null}
    </div>
  )
}

export default function ReactionBurst({ fx, anchor = 'board', board = 'ludo', playerIds = [] }: Props) {
  const { lang } = useLanguage()
  const pack = useReactions(lang)
  const last = useRef({ seq: 0, hasPack: false })
  const [pops, setPops] = useState<Pop[]>([])

  const actions = useMemo(() => new Map((pack?.actions?.length ? pack.actions : DEFAULT_ACTIONS).map((a) => [a.id, a])), [pack])

  useEffect(() => {
    if (!fx?.seq || !fx.events?.length) return
    if (last.current.seq === fx.seq && (last.current.hasPack || !pack)) return
    last.current = { seq: fx.seq, hasPack: Boolean(pack) }
    const wanted = fx.events.filter((event) => (anchor === 'dice' ? DICE_KINDS.has(event.kind) : !DICE_KINDS.has(event.kind)))
    if (!wanted.length) return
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

  if (!pops.length) {
    if (anchor === 'dice') return <div className="h-[72px] w-[56px] shrink-0" aria-hidden />
    return null
  }
  if (anchor === 'dice') {
    return (
      <div className="pointer-events-none flex h-[72px] w-[56px] shrink-0 flex-col items-center justify-start overflow-visible pt-3">
        {pops.map((pop) => (
          <Bubble key={pop.key} pop={pop} lang={lang} board={board} playerIds={playerIds} anchor={anchor} />
        ))}
      </div>
    )
  }
  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible">
      {pops.map((pop) => (
        <Bubble key={pop.key} pop={pop} lang={lang} board={board} playerIds={playerIds} anchor={anchor} />
      ))}
    </div>
  )
}
