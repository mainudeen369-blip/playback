import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { useLanguage } from '../i18n/LanguageContext'
import ReactionsAdmin from './ReactionsAdmin'

export default function AdminPage({ onExit }: { onExit: () => void }) {
  const { t, options } = useLanguage()
  const { user, login, loading } = useAuth()
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [users, setUsers] = useState<Array<{ id: string; displayName: string; points: number; isGuest: boolean; isAdmin: boolean; preferredLang: string }>>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (!user?.isAdmin) return
    void (async () => {
      try {
        const [s, u] = await Promise.all([api.adminSettings(), api.adminUsers()])
        setSettings(s.settings)
        setUsers(u.users)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load admin')
      }
    })()
  }, [user?.isAdmin])

  async function save() {
    setError('')
    try {
      const res = await api.saveAdminSettings(settings)
      setSettings(res.settings)
      setMessage(t('settingsSaved'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    }
  }

  return (
    <div className="flex min-h-dvh justify-center bg-[#e8dcc8] p-4 sm:items-center md:items-stretch md:p-6 lg:p-8">
      <div className="h-dvh w-full max-w-lg overflow-y-auto rounded-[28px] border border-[#d7c4a4] bg-[#fff9ef] p-5 sm:h-[min(860px,calc(100dvh-48px))] md:h-auto md:min-h-[calc(100dvh-3rem)] md:max-w-4xl">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={onExit} className="rounded-full bg-[#211e37]/08 px-3 py-2 text-sm font-extrabold">
            ← {t('lobby')}
          </button>
          <h1 className="font-display text-xl font-extrabold">{t('admin')}</h1>
          <span className="w-16" />
        </div>

        {!user?.isAdmin ? (
          <form
            className="mt-6 space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              setError('')
              void login(username, password)
                .then((next) => {
                  if (!next?.isAdmin) setError('That account is not admin.')
                })
                .catch((err) => {
                  setError(err instanceof Error ? err.message : 'Login failed')
                })
            }}
          >
            <h2 className="font-display text-lg font-extrabold">Upload comedy reactions</h2>
            <p className="text-sm text-[#594e60]">
              Log in with the admin account. Then each Ludo move — cut, new piece out, star, home — has its own GIF/image slot.
            </p>
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase">{t('username')}</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
                className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-white px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase">{t('password')}</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-white px-3 text-sm"
              />
            </label>
            <button type="submit" disabled={loading} className="min-h-11 w-full rounded-xl bg-[#211e37] text-sm font-extrabold text-white disabled:opacity-50">
              {loading ? 'Signing in…' : t('login')}
            </button>
            {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
          </form>
        ) : (
          <>
        <ReactionsAdmin />

        <section className="mt-8 space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-bold uppercase">{t('defaultLanguage')}</span>
            <select
              value={settings.default_language || 'ta'}
              onChange={(e) => setSettings((s) => ({ ...s, default_language: e.target.value }))}
              className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-white px-3 text-sm"
            >
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.native}
                </option>
              ))}
            </select>
          </label>
          {(['points_unfold', 'points_sipahi_win', 'points_chor_escape'] as const).map((key) => (
            <label key={key} className="block">
              <span className="mb-1 block text-xs font-bold uppercase">{key}</span>
              <input
                type="number"
                value={settings[key] || ''}
                onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.value }))}
                className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-white px-3 text-sm"
              />
            </label>
          ))}
          <button type="button" onClick={() => void save()} className="min-h-11 w-full rounded-xl bg-[#211e37] text-sm font-extrabold text-white">
            {t('save')}
          </button>
          {message ? <p className="text-sm font-semibold text-[#0f766e]">{message}</p> : null}
          {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
        </section>

        <section className="mt-6">
          <h2 className="font-display text-lg font-extrabold">{t('users')}</h2>
          <ul className="mt-2 space-y-2">
            {users.map((u) => (
              <li key={u.id} className="rounded-xl border border-[#e6d9c6] bg-white px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">
                    {u.displayName} {u.isAdmin ? '★' : ''} {u.isGuest ? `(${t('guest')})` : ''}
                  </span>
                  <span className="font-extrabold text-[#c2410c]">
                    {u.points} {t('points')}
                  </span>
                </div>
                <p className="text-xs text-[#594e60]">{u.preferredLang}</p>
              </li>
            ))}
          </ul>
        </section>
          </>
        )}
      </div>
    </div>
  )
}
