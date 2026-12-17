import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { loadPackCache, packHasClips, savePackCache } from './clipVault'
import type { ReactionPack } from './types'

const cache = new Map<string, ReactionPack>()
let tick = 0
const subs = new Set<(n: number) => void>()

export function invalidateReactions() {
  cache.clear()
  tick += 1
  subs.forEach((fn) => fn(tick))
}

export function useReactions(lang: string) {
  const [rev, setRev] = useState(tick)
  const [pack, setPack] = useState<ReactionPack | null>(() => cache.get(lang) || null)

  useEffect(() => {
    subs.add(setRev)
    return () => {
      subs.delete(setRev)
    }
  }, [])

  useEffect(() => {
    let live = true
    if (cache.has(lang)) setPack(cache.get(lang) || null)
    void (async () => {
      try {
        const next = await api.reactions(lang)
        if (packHasClips(next)) {
          cache.set(lang, next)
          void savePackCache(lang, next)
          if (live) setPack(next)
          return
        }
        const cached = await loadPackCache(lang)
        const chosen = packHasClips(cached) ? cached : next
        if (chosen) cache.set(lang, chosen)
        if (live) setPack(chosen)
      } catch {
        const cached = await loadPackCache(lang).catch(() => null)
        if (cached) cache.set(lang, cached)
        if (live && cached) setPack(cached)
        else if (live && !cache.has(lang)) setPack(null)
      }
    })()
    return () => {
      live = false
    }
  }, [lang, rev])

  return pack
}
