import { useEffect, useState } from 'react'
import { api } from '../api/client'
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
    api
      .reactions(lang)
      .then((next) => {
        cache.set(lang, next)
        if (live) setPack(next)
      })
      .catch(() => {
        if (live && !cache.has(lang)) setPack(null)
      })
    return () => {
      live = false
    }
  }, [lang, rev])

  return pack
}
