import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { useReactionLang } from '../reactions/ReactionLangContext'
import { useReactions } from '../reactions/useReactions'
import type { ReactionClip } from '../reactions/types'
import ReactionMedia from './ReactionMedia'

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

export default function PlayerReactPanel({
  onReact,
  disabled = false,
}: {
  reacts?: LiveReact[]
  onReact: (payload: { emoji?: string; clipId?: string }) => void
  disabled?: boolean
}) {
  const { t } = useLanguage()
  const packLang = useReactionLang()
  const pack = useReactions(packLang)
  const clips = useMemo(() => packClipList(pack?.clips), [pack])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  function pick(payload: { emoji?: string; clipId?: string }) {
    onReact(payload)
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#211e37] text-xl text-white shadow-[0_8px_18px_#211e3733] ring-2 ring-white disabled:opacity-40"
        aria-label={t('react')}
        title={t('react')}
      >
        😂
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#211e37]/45 p-4 sm:items-center" role="presentation">
          <button type="button" className="absolute inset-0 cursor-default" aria-label={t('closeReact')} onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('react')}
            className="relative z-10 w-full max-w-sm rounded-[22px] bg-[#fff9ef] p-4 shadow-[0_24px_60px_#211e3755]"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="font-display text-lg font-extrabold">{t('react')}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full bg-[#211e37] px-3 py-1.5 text-[11px] font-extrabold text-white"
              >
                {t('closeReact')}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {REACT_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  disabled={disabled}
                  onClick={() => pick({ emoji })}
                  className="grid min-h-12 place-items-center rounded-2xl bg-white text-2xl shadow-sm ring-1 ring-[#e6d9c6] disabled:opacity-40"
                  aria-label={`React ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
            {clips.length ? (
              <>
                <p className="mt-3 text-[10px] font-extrabold tracking-[0.12em] text-[#913a22] uppercase">{t('reactClips')}</p>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {clips.map((clip) => (
                    <button
                      key={clip.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => pick({ clipId: clip.id })}
                      className="h-14 overflow-hidden rounded-2xl bg-white ring-1 ring-[#e6d9c6] disabled:opacity-40"
                      aria-label="Send reaction clip"
                    >
                      <ReactionMedia
                        url={clip.url}
                        mime={clip.mime}
                        fallback="🎬"
                        className="h-full w-full object-cover"
                        emojiClassName="text-lg"
                      />
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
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
