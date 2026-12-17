const KEY = 'playback.play'

export type PlaySession = {
  screen: string
  roomCode?: string | null
  onlineGame?: string
  friendsMode?: 'menu' | 'create' | 'join'
  friendGame?: string
  joinCode?: string
}

function store() {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function backup() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function readPlaySession(): PlaySession | null {
  try {
    const raw = store()?.getItem(KEY) || backup()?.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PlaySession
    if (!parsed?.screen) return null
    return parsed
  } catch {
    return null
  }
}

export function writePlaySession(next: PlaySession) {
  const raw = JSON.stringify(next)
  store()?.setItem(KEY, raw)
  backup()?.setItem(KEY, raw)
}

export function clearPlaySession() {
  store()?.removeItem(KEY)
  backup()?.removeItem(KEY)
}

const MATCH_PREFIX = 'playback.match.'

export function readLocalMatch<T>(gameId: string): T | null {
  try {
    const raw = store()?.getItem(MATCH_PREFIX + gameId) || backup()?.getItem(MATCH_PREFIX + gameId)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function writeLocalMatch(gameId: string, state: unknown) {
  const raw = JSON.stringify(state)
  store()?.setItem(MATCH_PREFIX + gameId, raw)
  backup()?.setItem(MATCH_PREFIX + gameId, raw)
}

export function clearLocalMatch(gameId: string) {
  store()?.removeItem(MATCH_PREFIX + gameId)
  backup()?.removeItem(MATCH_PREFIX + gameId)
}
