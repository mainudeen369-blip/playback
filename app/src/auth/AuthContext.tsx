import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type User } from '../api/client'

type Ctx = {
  user: User | null
  loading: boolean
  ready: boolean
  login: (username: string, password: string) => Promise<void>
  register: (input: { username: string; password: string; displayName: string; email?: string; lang: string }) => Promise<void>
  guest: (displayName: string, lang: string) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
  setUser: (user: User | null) => void
}

const AuthContext = createContext<Ctx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(false)
  const [ready, setReady] = useState(false)

  async function refresh() {
    const token = localStorage.getItem('playback.token')
    if (!token) {
      setUser(null)
      setReady(true)
      return
    }
    try {
      const { user } = await api.me()
      setUser(user)
    } catch {
      localStorage.removeItem('playback.token')
      setUser(null)
    } finally {
      setReady(true)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function persist(token: string, next: User) {
    localStorage.setItem('playback.token', token)
    setUser(next)
  }

  const value = useMemo<Ctx>(
    () => ({
      user,
      loading,
      ready,
      setUser,
      refresh,
      logout: () => {
        localStorage.removeItem('playback.token')
        setUser(null)
      },
      login: async (username, password) => {
        setLoading(true)
        try {
          const res = await api.login(username, password)
          await persist(res.token, res.user)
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
