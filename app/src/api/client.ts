import type { ReactionClip, ReactionPack } from '../reactions/types'

const API_BASE = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : 'http://127.0.0.1:8787')).replace(
  /\/$/,
  '',
)

function token() {
  try {
    return localStorage.getItem('playback.token')
  } catch {
    return null
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {})
  headers.set('Content-Type', 'application/json')
  const auth = token()
  if (auth) headers.set('Authorization', `Bearer ${auth}`)
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers })
  } catch {
    throw new Error(
      API_BASE
        ? `Cannot reach API (${API_BASE}). If using Render free tier, wait ~30s for wake-up and retry.`
        : 'API URL missing. Set VITE_API_URL on Vercel to your Render URL and redeploy.',
    )
  }
  const data = await res.json().catch(() => ({} as { error?: string }))
  if (!res.ok) {
    const msg = (data as { error?: string }).error || `Request failed (${res.status})`
    throw new Error(res.status === 401 ? `401 ${msg}` : msg)
  }
  return data as T
}

export type PublicSettings = {
  defaultLanguage: string
  availableLanguages: string[]
  appName: string
  pointsUnfold: number
  pointsSipahiWin: number
  pointsChorEscape: number
  matchMaxPlayers?: number
  disconnectGraceMs?: number
  games?: Record<string, { min: number; max: number }>
}

export type User = {
  id: string
  username?: string | null
  email?: string | null
  displayName: string
  guestCode?: string | null
  isGuest: boolean
  isAdmin: boolean
  points: number
  preferredLang: string
}

export type RoomPlayer = {
  userId: string
  displayName: string
  isGuest: boolean
  seat: number
  role: string | null
  opened: boolean
  pointsEarned: number
  totalPoints: number
  connected?: boolean
  lost?: boolean
  left?: boolean
  graceUntil?: number | null
  lostReason?: string | null
  ready?: boolean
}

export type Room = {
  code: string
  hostId: string
  game: string
  status: string
  limits?: { min: number; max: number }
  disconnectGraceMs?: number
  maxPlayers?: number
  rev?: number
  serverNow?: number
  payload: {
    turnIndex?: number
    accusation?: string | null
    caught?: boolean | null
    lastUnfoldPoints?: number
    resultPoints?: number
    roundsTotal?: number
    round?: number
    betweenRounds?: boolean
    matchComplete?: boolean
    forfeit?: boolean
    forfeitReason?: string
    roundResults?: Array<{ round: number; caught: boolean; awarded: number }>
    match?: Record<string, unknown>
    memeLang?: string
    presence?: Record<string, unknown>
    reactSeq?: number
    reacts?: Array<{
      seq: number
      userId: string
      name: string
      emoji?: string
      clipId?: string
      clipUrl?: string
      mime?: string
      at: number
    }>
  }
  players: RoomPlayer[]
}

export const api = {
  base: API_BASE,
  publicSettings: () => request<PublicSettings>('/api/settings/public'),
  guest: (displayName: string, lang: string) =>
    request<{ token: string; user: User }>('/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify({ displayName, lang }),
    }),
  register: (body: Record<string, string>) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<{ user: User }>('/api/me'),
  patchMe: (body: Record<string, string>) =>
    request<{ user: User }>('/api/me', { method: 'PATCH', body: JSON.stringify(body) }),
  createRoom: (rounds = 1, game = 'raja-rani', memeLang?: string) =>
    request<{ room: Room }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ rounds, game, memeLang }),
    }),
  updateRoomSettings: (code: string, rounds?: number, memeLang?: string) =>
    request<{ room: Room }>(`/api/rooms/${code}/settings`, {
      method: 'PATCH',
      body: JSON.stringify({ rounds, memeLang }),
    }),
  joinRoom: (code: string) =>
    request<{ room: Room }>(`/api/rooms/${code}/join`, { method: 'POST' }),
  getRoom: (code: string) => request<{ room: Room }>(`/api/rooms/${code}`),
  startRoom: (code: string, rounds?: number) =>
    request<{ room: Room }>(`/api/rooms/${code}/start`, {
      method: 'POST',
      body: JSON.stringify(rounds != null ? { rounds } : {}),
    }),
  nextRound: (code: string) =>
    request<{ room: Room }>(`/api/rooms/${code}/next-round`, { method: 'POST' }),
  openChit: (code: string) =>
    request<{ room: Room; points: number; role: string }>(`/api/rooms/${code}/open`, {
      method: 'POST',
    }),
  passTurn: (code: string) =>
    request<{ room: Room }>(`/api/rooms/${code}/pass`, { method: 'POST' }),
  roomAction: (code: string, action: Record<string, unknown>) =>
    request<{ room: Room }>(`/api/rooms/${code}/action`, {
      method: 'POST',
      body: JSON.stringify(action),
    }),
  setReady: (code: string, ready: boolean) =>
    request<{ room: Room }>(`/api/rooms/${code}/ready`, {
      method: 'POST',
      body: JSON.stringify({ ready }),
    }),
  rematchRoom: (code: string) =>
    request<{ room: Room }>(`/api/rooms/${code}/rematch`, { method: 'POST' }),
  leaveRoom: (code: string) =>
    request<{ room: Room | null; left: boolean; lobby?: boolean }>(`/api/rooms/${code}/leave`, {
      method: 'POST',
    }),
  accuse: (code: string, targetUserId: string) =>
    request<{
      room: Room
      caught: boolean
      awarded: number
      awards?: Array<{ userId: string; role: string; points: number }>
    }>(`/api/rooms/${code}/accuse`, {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    }),
  adminSettings: () => request<{ settings: Record<string, string> }>('/api/admin/settings'),
  saveAdminSettings: (settings: Record<string, string>) =>
    request<{ settings: Record<string, string> }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  adminUsers: () =>
    request<{
      users: Array<{
        id: string
        username?: string
        displayName: string
        isGuest: boolean
        isAdmin: boolean
        points: number
        preferredLang: string
      }>
    }>('/api/admin/users'),
  reactions: (lang: string) => request<ReactionPack>(`/api/reactions?lang=${encodeURIComponent(lang)}`),
  adminReactions: () =>
    request<{
      packs: ReactionPack['packs']
      actions: ReactionPack['actions']
      clips: ReactionClip[]
    }>('/api/admin/reactions'),
  uploadReaction: async (lang: string, action: string, file: File) => {
    const headers = new Headers()
    const auth = token()
    if (auth) headers.set('Authorization', `Bearer ${auth}`)
    headers.set('Content-Type', file.type || 'application/octet-stream')
    headers.set('X-File-Name', encodeURIComponent(file.name))
    const res = await fetch(
      `${API_BASE}/api/admin/reactions?lang=${encodeURIComponent(lang)}&action=${encodeURIComponent(action)}`,
      { method: 'POST', headers, body: file },
    )
    const data = await res.json().catch(() => ({} as { error?: string }))
    if (!res.ok) throw new Error((data as { error?: string }).error || 'Upload failed')
    return data as { clip: ReactionClip }
  },
  deleteReaction: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/reactions/${id}`, { method: 'DELETE' }),
  moveReaction: (id: string, lang: string) =>
    request<{ clip: ReactionClip }>(`/api/admin/reactions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ lang }),
    }),
}
