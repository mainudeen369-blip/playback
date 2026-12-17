import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type User } from '../api/client'
import { restoreReactionVault } from '../reactions/clipVault'

const TOKEN_KEY = 'playback.token'
const USER_KEY = 'playback.user'

type Ctx = {
  user: User | null
  loading: boolean
  ready: boolean
  login: (username: string, password: string) => Promise<User>
  register: (input: { username: string; password: string; displayName: string; email?: string; lang: string }) => Promise<void>
  guest: (displayName: string, lang: string) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
  setUser: (user: User | null) => void
}

const AuthContext = createContext<Ctx | null>(null)

function readCachedUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    if (!raw) return null
    return JSON.parse(raw) as User
  } catch {
    return null
  }
}

function writeCachedUser(user: User | null) {
  try {
    if (!user) localStorage.removeItem(USER_KEY)
    else localStorage.setItem(USER_KEY, JSON.stringify(user))
  } catch {
    /* ignore */
  }
}

function isAuthError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err)
  return /\b401\b|login required|invalid token|unauthorized/i.test(msg)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try {
      if (!localStorage.getItem(TOKEN_KEY)) return null
      return readCachedUser()
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(false)
  const [ready, setReady] = useState(false)

  async function refresh() {
    const token = localStorage.getItem(TOKEN_KEY)
    const cached = readCachedUser()
    if (!token) {
      setUser(null)
      writeCachedUser(null)
      setReady(true)
      return
    }
    if (cached) setUser(cached)
    try {
      const { user: next } = await api.me()
      setUser(next)
      writeCachedUser(next)
      if (next.isAdmin) void restoreReactionVault().catch(() => undefined)
    } catch (err) {
      if (isAuthError(err)) {
        localStorage.removeItem(TOKEN_KEY)
        writeCachedUser(null)
        setUser(null)
      } else if (cached) {
        // Network / Render wake — keep session from cache
        setUser(cached)
      }
    } finally {
      setReady(true)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function persist(token: string, next: User) {
    localStorage.setItem(TOKEN_KEY, token)
    writeCachedUser(next)
    setUser(next)
    if (next.isAdmin) void restoreReactionVault().catch(() => undefined)
  }

  const value = useMemo<Ctx>(
    () => ({
      user,
      loading,
      ready,
      setUser: (next) => {
        setUser(next)
        writeCachedUser(next)
      },
      refresh,
      logout: () => {
        localStorage.removeItem(TOKEN_KEY)
        writeCachedUser(null)
        setUser(null)
      },
      login: async (username, password) => {
        setLoading(true)
        try {
          const res = await api.login(username, password)
          await persist(res.token, res.user)
          return res.user
        } finally {
          setLoading(false)
        }
      },
      register: async (input) => {
        setLoading(true)
        try {
          const res = await api.register(input)
          await persist(res.token, res.user)
        } finally {
          setLoading(false)
        }
      },
      guest: async (displayName, lang) => {
        setLoading(true)
        try {
          const res = await api.guest(displayName, lang)
          await persist(res.token, res.user)
        } finally {
          setLoading(false)
        }
      },
    }),
    [user, loading, ready],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth outside provider')
  return ctx
}
