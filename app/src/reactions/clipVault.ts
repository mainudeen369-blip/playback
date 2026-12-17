import { api } from '../api/client'
import type { ReactionClip, ReactionPack } from './types'

const DB_NAME = 'playback-clip-vault'
const CLIP_STORE = 'clips'
const PACK_STORE = 'packs'
const PACK_KEY = 'playback.adminPack'

export type VaultClip = {
  key: string
  lang: string
  action: string
  mime: string
  originalName: string
  blob: Blob
}

let restorePromise: Promise<number> | null = null

export function vaultKey(lang: string, action: string, originalName: string, size: number) {
  return `${lang}|${action}|${originalName}|${size}`
}

export function readAdminPack(fallback: string) {
  try {
    const value = localStorage.getItem(PACK_KEY)
    if (value === 'en' || value === 'ta' || value === 'hi') return value
  } catch {
    /* ignore */
  }
  return fallback
}

export function writeAdminPack(lang: string) {
  try {
    localStorage.setItem(PACK_KEY, lang)
  } catch {
    /* ignore */
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(CLIP_STORE)) db.createObjectStore(CLIP_STORE, { keyPath: 'key' })
      if (!db.objectStoreNames.contains(PACK_STORE)) db.createObjectStore(PACK_STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('Could not open clip vault'))
  })
}

function txDone(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error('Clip vault failed'))
    tx.onabort = () => reject(tx.error || new Error('Clip vault aborted'))
  })
}

export async function saveVaultClip(input: {
  lang: string
  action: string
  mime: string
  originalName: string
  blob: Blob
}) {
  const db = await openDb()
  const row: VaultClip = {
    key: vaultKey(input.lang, input.action, input.originalName, input.blob.size),
    lang: input.lang,
    action: input.action,
    mime: input.mime || 'application/octet-stream',
    originalName: input.originalName,
    blob: input.blob,
  }
  const tx = db.transaction(CLIP_STORE, 'readwrite')
  tx.objectStore(CLIP_STORE).put(row)
  await txDone(tx)
  db.close()
}

export async function listVaultClips(): Promise<VaultClip[]> {
  const db = await openDb()
  const tx = db.transaction(CLIP_STORE, 'readonly')
  const req = tx.objectStore(CLIP_STORE).getAll()
  const rows = await new Promise<VaultClip[]>((resolve, reject) => {
    req.onsuccess = () => resolve((req.result || []) as VaultClip[])
    req.onerror = () => reject(req.error || new Error('Could not read clip vault'))
  })
  db.close()
  return rows
}

export async function removeVaultClip(clip: { lang?: string; action?: string; originalName?: string; mime?: string }) {
  const rows = await listVaultClips()
  const match = rows.filter(
    (row) =>
      row.lang === clip.lang &&
      row.action === clip.action &&
      row.originalName === (clip.originalName || ''),
  )
  if (!match.length) return
  const db = await openDb()
  const tx = db.transaction(CLIP_STORE, 'readwrite')
  for (const row of match) tx.objectStore(CLIP_STORE).delete(row.key)
  await txDone(tx)
  db.close()
}

function mediaHref(url: string) {
  if (!url || url.startsWith('http') || url.startsWith('blob:')) return url
  return `${api.base}${url}`
}

async function rememberRemoteClips(clips: ReactionClip[]) {
  for (const clip of clips) {
    if (!clip.lang || !clip.action || !clip.url) continue
    try {
      const res = await fetch(mediaHref(clip.url))
      if (!res.ok) continue
      const blob = await res.blob()
      if (blob.size < 512) continue
      await saveVaultClip({
        lang: clip.lang,
        action: clip.action,
        mime: clip.mime || blob.type,
        originalName: clip.originalName || clip.id,
        blob,
      })
    } catch {
      /* keep going */
    }
  }
}

async function doRestore() {
  const remote = await api.adminReactions()
  const vault = await listVaultClips()
  let restored = 0
  for (const item of vault) {
    const exists = (remote.clips || []).some(
      (clip) =>
        clip.lang === item.lang &&
        clip.action === item.action &&
        (clip.originalName || '') === item.originalName,
    )
    if (exists) continue
    const file = new File([item.blob], item.originalName, { type: item.mime })
    await api.uploadReaction(item.lang, item.action, file)
    restored += 1
  }
  const latest = restored ? await api.adminReactions() : remote
  await rememberRemoteClips(latest.clips || [])
  return restored
}

export function restoreReactionVault() {
  if (!restorePromise) {
    restorePromise = doRestore().finally(() => {
      restorePromise = null
    })
  }
  return restorePromise
}

function packHasClips(pack: ReactionPack | null) {
  if (!pack?.clips) return false
  return Object.values(pack.clips).some((list) => list?.length)
}

export async function savePackCache(lang: string, pack: ReactionPack) {
  for (const [action, list] of Object.entries(pack.clips || {})) {
    for (const clip of list || []) {
      try {
        const res = await fetch(mediaHref(clip.url))
        if (!res.ok) continue
        const blob = await res.blob()
        if (blob.size < 512) continue
        await saveVaultClip({
          lang: clip.lang || lang,
          action: clip.action || action,
          mime: clip.mime || blob.type,
          originalName: clip.originalName || clip.id,
          blob,
        })
      } catch {
        /* cache what we can */
      }
    }
  }
  const db = await openDb()
  const tx = db.transaction(PACK_STORE, 'readwrite')
  tx.objectStore(PACK_STORE).put(pack, lang)
  await txDone(tx)
  db.close()
}

export async function loadPackCache(lang: string): Promise<ReactionPack | null> {
  const db = await openDb()
  const tx = db.transaction(PACK_STORE, 'readonly')
  const req = tx.objectStore(PACK_STORE).get(lang)
  const pack = await new Promise<ReactionPack | null>((resolve, reject) => {
    req.onsuccess = () => resolve((req.result as ReactionPack) || null)
    req.onerror = () => reject(req.error || new Error('Could not read cached pack'))
  })
  db.close()
  if (!packHasClips(pack) || !pack) return pack
  const vault = await listVaultClips()
  const clips: Record<string, ReactionClip[]> = {}
  for (const [action, list] of Object.entries(pack.clips || {})) {
    clips[action] = []
    for (const clip of list || []) {
      const item = vault.find(
        (row) =>
          row.lang === (clip.lang || lang) &&
          row.action === (clip.action || action) &&
          row.originalName === (clip.originalName || clip.id),
      )
      if (item && item.blob.size >= 512) clips[action].push({ ...clip, url: URL.createObjectURL(item.blob) })
      else if (!item && clip.url) clips[action].push(clip)
    }
  }
  return { ...pack, clips }
}

export { packHasClips }
