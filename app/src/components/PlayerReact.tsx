import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api/client'
import { useLanguage } from '../i18n/LanguageContext'
import { useReactionLang } from '../reactions/ReactionLangContext'
import { useReactions } from '../reactions/useReactions'
import type { ReactionClip } from '../reactions/types'

export const REACT_EMOJIS = ['😂', '😭', '😎', '😱', '🤩', '🔥', '👏', '😤'] as const

export type LiveReact = {
  seq: number
  userId: string
  name: string
  emoji?: string
  clipId?: string
  clipUrl?: string
  mime?: string
  at: number
}

function mediaUrl(url: string) {
  if (!url || url.startsWith('http') || url.startsWith('blob:')) return url
  return `${api.base}${url}`
}

export function packClipList(clips?: Record<string, ReactionClip[]>) {
  const seen = new Set<string>()
  const out: ReactionClip[] = []
  for (const list of Object.values(clips || {})) {
    for (const clip of list || []) {
      if (!clip?.id || seen.has(clip.id)) continue
      seen.add(clip.id)
      out.push(clip)
    }
  }
  return out.slice(0, 12)
}

export function PlayerReactStrip({ reacts }: { reacts: LiveReact[] }) {
  const { t } = useLanguage()
  const [, setTick] = useState(0)
  const [hidden, setHidden] = useState<number[]>([])
  useEffect(() => {
    if (!reacts.length) return
    const id = window.setInterval(() => setTick((n) => n + 1), 400)
    return () => window.clearInterval(id)
  }, [reacts.length])

  const live = reacts.filter((item) => Date.now() - Number(item.at || 0) < 6500 && !hidden.includes(item.seq)).slice(-4)
  if (!live.length) return <div className="h-9 shrink-0" aria-hidden />
  return (
    <div className="flex h-9 shrink-0 items-center justify-center gap-1.5 overflow-hidden px-1" aria-live="polite">
      {live.map((item) => (
        <div key={item.seq} className="flex max-w-[40%] items-center gap-1 rounded-full bg-white/90 px-1.5 py-0.5 shadow-sm ring-1 ring-[#e6d9c6]">
          {item.clipUrl ? (
            item.mime?.startsWith('video/') ? (
              <video src={mediaUrl(item.clipUrl)} autoPlay muted playsInline className="h-7 w-7 rounded-full object-cover" />
            ) : (
              <img src={mediaUrl(item.clipUrl)} alt="" className="h-7 w-7 rounded-full object-cover" />
            )
          ) : (
            <span className="text-base leading-none">{item.emoji || '😂'}</span>
          )}
          <span className="truncate text-[10px] font-extrabold text-[#211e37]">{item.name}</span>
        </div>
      ))}
      <button
        type="button"
        className="shrink-0 rounded-full bg-[#211e37] px-2 py-1 text-[10px] font-extrabold text-white"
        onClick={() => setHidden(reacts.map((item) => item.seq))}
      >
        {t('closeReact')}
      </button>
    </div>
  )
}

export function PlayerReactDock({
  onReact,
  disabled = false,
}: {
  onReact: (payload: { emoji?: string; clipId?: string }) => void
  disabled?: boolean
}) {
  const { t } = useLanguage()
  const packLang = useReactionLang()
  const pack = useReactions(packLang)
  const clips = useMemo(() => packClipList(pack?.clips), [pack])
  const [openClips, setOpenClips] = useState(false)

  useEffect(() => {
    if (!clips.length) setOpenClips(false)
  }, [clips.length])

  return (
    <div className="shrink-0 rounded-[16px] border border-[#e6d9c6] bg-[#fff9ef] px-2 py-1.5">
      <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <span className="shrink-0 px-1 text-[10px] font-extrabold tracking-[0.12em] text-[#913a22] uppercase">{t('react')}</span>
        {REACT_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            disabled={disabled}
            onClick={() => onReact({ emoji })}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-lg shadow-sm ring-1 ring-[#e6d9c6] disabled:opacity-40"
            aria-label={`React ${emoji}`}
          >
            {emoji}
          </button>
        ))}
        {clips.length ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpenClips((v) => !v)}
            className="h-9 shrink-0 rounded-full bg-[#211e37] px-3 text-[11px] font-extrabold text-white disabled:opacity-40"
          >
            {t('reactClips')}
          </button>
        ) : null}
      </div>
      {openClips && clips.length ? (
        <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {clips.map((clip) => (
            <button
              key={clip.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                onReact({ clipId: clip.id })
                setOpenClips(false)
              }}
              className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-[#e6d9c6] disabled:opacity-40"
              aria-label="Send reaction clip"
            >
              {clip.mime.startsWith('video/') ? (
                <video src={mediaUrl(clip.url)} muted className="h-full w-full object-cover" />
              ) : (
                <img src={mediaUrl(clip.url)} alt="" className="h-full w-full object-cover" />
              )}
            </button>
          ))}
          <button
            type="button"
            className="h-9 shrink-0 rounded-full bg-[#211e37] px-3 text-[11px] font-extrabold text-white"
            onClick={() => setOpenClips(false)}
          >
            {t('closeReact')}
          </button>
        </div>
      ) : null}
    </div>
  )
}

export default function PlayerReactPanel({
  reacts,
  onReact,
  disabled = false,
}: {
  reacts: LiveReact[]
  onReact: (payload: { emoji?: string; clipId?: string }) => void
  disabled?: boolean
}) {
  return (
    <div className="w-full shrink-0 space-y-1">
      <PlayerReactStrip reacts={reacts} />
      <PlayerReactDock onReact={onReact} disabled={disabled} />
    </div>
  )
}

export function useLocalReacts(options: {
  selfName: string
  otherName?: string
  reply?: boolean
  currentName?: string
  resetKey?: string | number
}) {
  const packLang = useReactionLang()
  const pack = useReactions(packLang)
  const [reacts, setReacts] = useState<LiveReact[]>([])
  const seq = useRef(0)
  const last = useRef(0)
  const live = useRef(options)
  live.current = options

  useEffect(() => {
    setReacts([])
    seq.current = 0
  }, [options.resetKey])

  const onReact = useCallback(
    (payload: { emoji?: string; clipId?: string }) => {
      const now = Date.now()
      if (now - last.current < 700) return
      last.current = now
      const { selfName, otherName, reply, currentName } = live.current
      const clip = payload.clipId ? packClipList(pack?.clips).find((item) => item.id === payload.clipId) : undefined
      seq.current += 1
      const mine: LiveReact = {
        seq: seq.current,
        userId: 'local',
        name: currentName || selfName,
        emoji: clip ? '' : payload.emoji,
        clipId: clip?.id,
        clipUrl: clip?.url,
        mime: clip?.mime,
        at: now,
      }
      setReacts((prev) => [...prev, mine].slice(-16))
      if (reply && otherName) {
        window.setTimeout(() => {
          seq.current += 1
          const emoji = REACT_EMOJIS[Math.floor(Math.random() * REACT_EMOJIS.length)]
          setReacts((prev) =>
            [...prev, { seq: seq.current, userId: 'bot', name: otherName, emoji, at: Date.now() }].slice(-16),
          )
        }, 480)
      }
    },
    [pack],
  )

  return { reacts, onReact }
}
