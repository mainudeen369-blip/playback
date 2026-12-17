import { useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import { useLanguage } from '../i18n/LanguageContext'
import {
  readAdminPack,
  removeVaultClip,
  restoreReactionVault,
  saveVaultClip,
  writeAdminPack,
} from '../reactions/clipVault'
import { invalidateReactions } from '../reactions/useReactions'
import type { ReactionAction, ReactionClip, ReactionLangPack } from '../reactions/types'

function mediaUrl(url: string) {
  if (!url || url.startsWith('http') || url.startsWith('blob:')) return url
  return `${api.base}${url}`
}

export default function ReactionsAdmin() {
  const { lang } = useLanguage()
  const [packLang, setPackLangState] = useState<string>(() => readAdminPack(lang))
  const [packs, setPacks] = useState<ReactionLangPack[]>([])
  const [actions, setActions] = useState<ReactionAction[]>([])
  const [clips, setClips] = useState<ReactionClip[]>([])
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')

  function setPackLang(next: string) {
    setPackLangState(next)
    writeAdminPack(next)
  }

  async function reload() {
    await restoreReactionVault()
    const data = await api.adminReactions()
    setPacks(data.packs || [])
    setActions(data.actions || [])
    setClips(data.clips || [])
  }

  useEffect(() => {
    void reload().catch((err) => setError(err instanceof Error ? err.message : 'Could not load reactions'))
  }, [])

  const actor = packs.find((p) => p.lang === packLang)
  const grouped = useMemo(() => {
    const map = new Map<string, ReactionClip[]>()
    for (const clip of clips) {
      if (clip.lang !== packLang) continue
      const list = map.get(clip.action || '') || []
      list.push(clip)
      map.set(clip.action || '', list)
    }
    return map
  }, [clips, packLang])

  async function upload(action: string, file: File) {
    setError('')
    setNote('')
    setBusy(`${packLang}:${action}`)
    try {
      const result = await api.uploadReaction(packLang, action, file)
      await saveVaultClip({
        lang: packLang,
        action,
        mime: file.type || result.clip.mime,
        originalName: file.name,
        blob: file,
      })
      invalidateReactions()
      await reload()
      const saved = (await api.adminReactions()).clips?.some((clip) => clip.id === result.clip.id)
      if (!saved) throw new Error('Upload did not stay on the server. Try again.')
      setNote(`Saved for ${actor?.actor || packLang}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setBusy('')
    }
  }

  async function remove(id: string) {
    setError('')
    const clip = clips.find((item) => item.id === id)
    try {
      await api.deleteReaction(id)
      if (clip) await removeVaultClip(clip)
      invalidateReactions()
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  async function move(id: string, lang: string) {
    setError('')
    setNote('')
    const clip = clips.find((item) => item.id === id)
    try {
      await api.moveReaction(id, lang)
      if (clip) {
        await removeVaultClip(clip)
        try {
          const res = await fetch(mediaUrl(clip.url))
          if (res.ok) {
            await saveVaultClip({
              lang,
              action: clip.action || '',
              mime: clip.mime,
              originalName: clip.originalName || clip.id,
              blob: await res.blob(),
            })
          }
        } catch {
          /* vault will refill on next reload */
        }
      }
      invalidateReactions()
      await reload()
      const pack = packs.find((p) => p.lang === lang)
      setPackLang(lang)
      setNote(`Moved to ${pack?.actor || lang}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Move failed')
    }
  }

  return (
    <section className="mt-6">
      <h2 className="font-display text-lg font-extrabold">Comedy reactions — one clip per move</h2>
      <p className="mt-1 text-sm text-[#594e60]">
        Each action has its own slot: cut, new piece out, star/safe, home, dice, win. Upload a GIF, image, or short clip.
        It pops on that coin (or beside the dice). English Mr. Bean, Tamil Vadivelu / Goundamani, Hindi Johnny Lever — or any clip you pick.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {packs.map((pack) => {
          const count = clips.filter((clip) => clip.lang === pack.lang).length
          return (
            <button
              key={pack.lang}
              type="button"
              onClick={() => setPackLang(pack.lang)}
              className={`min-h-10 rounded-full px-3 text-xs font-extrabold ${packLang === pack.lang ? 'bg-[#211e37] text-white' : 'bg-white text-[#211e37] ring-1 ring-[#d7c4a4]'}`}
            >
              {pack.lang.toUpperCase()} · {pack.actor} ({count})
            </button>
          )
        })}
      </div>
      {actor ? <p className="mt-2 text-xs font-semibold text-[#7c2d12]">{actor.hint}</p> : null}
      <p className="mt-1 text-[11px] text-[#594e60]">GIF / PNG / JPG / WEBP / MP4 / WEBM · under 6 MB. You can add up to 6 clips per action; one is picked at random.</p>

      {['ludo', 'snakes-ladders'].map((game) => {
        const rows = actions.filter((action) => action.game === game)
        if (!rows.length) return null
        return (
          <div key={game} className="mt-5">
            <h3 className="text-xs font-extrabold tracking-[0.14em] text-[#913a22] uppercase">
              {game === 'ludo' ? 'Ludo — cut, new piece, star, home…' : 'Snakes & Ladders'}
            </h3>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              {rows.map((action) => {
                const list = grouped.get(action.id) || []
                const key = `${packLang}:${action.id}`
                return (
                  <article key={action.id} className="rounded-2xl border border-[#e6d9c6] bg-white p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold">{action.title}</p>
                        <p className="text-[11px] text-[#594e60]">{action.blurb}</p>
                      </div>
                      <span className="text-xl" aria-hidden>
                        {action.fallback}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {list.map((clip) => (
                        <div key={clip.id} className="relative w-[4.5rem]">
                          {clip.mime.startsWith('video/') ? (
                            <video src={mediaUrl(clip.url)} muted className="h-16 w-16 rounded-xl object-cover" />
                          ) : (
                            <img src={mediaUrl(clip.url)} alt="" className="h-16 w-16 rounded-xl object-cover" />
                          )}
                          <button
                            type="button"
                            onClick={() => void remove(clip.id)}
                            className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#9f1239] text-[10px] font-extrabold text-white"
                            aria-label="Remove clip"
                          >
                            ×
                          </button>
                          <select
                            value={clip.lang || packLang}
                            aria-label="Move clip to language"
                            onChange={(e) => void move(clip.id, e.target.value)}
                            className="mt-1 w-full rounded-md border border-[#cbb896] bg-white px-1 py-0.5 text-[10px] font-extrabold"
                          >
                            {packs.map((pack) => (
                              <option key={pack.lang} value={pack.lang}>
                                {pack.lang.toUpperCase()}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                      <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#cbb896] text-[11px] font-extrabold text-[#7c2d12]">
                        {busy === key ? '…' : '+ add'}
                        <input
                          type="file"
                          accept="image/gif,image/jpeg,image/png,image/webp,video/mp4,video/webm"
                          className="hidden"
                          disabled={busy === key}
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            e.target.value = ''
                            if (file) void upload(action.id, file)
                          }}
                        />
                      </label>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        )
      })}
      {note ? <p className="mt-2 text-sm font-semibold text-[#0f766e]">{note}</p> : null}
      {error ? <p className="mt-2 text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
    </section>
  )
}
