import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { useLanguage } from '../i18n/LanguageContext'
import { play, unlockAudio } from '../lib/sound'

export default function AuthGate() {
  const { guest, login, register, loading } = useAuth()
  const { lang, t } = useLanguage()
  const [mode, setMode] = useState<'pick' | 'login' | 'register' | 'admin'>('pick')
  const [guestName, setGuestName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [apiOk, setApiOk] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        if (!api.base && !import.meta.env.DEV) {
          if (!cancelled) {
            setApiOk(false)
            setError('App is missing VITE_API_URL. Set it on Vercel to your Render URL, then redeploy.')
          }
          return
        }
        const res = await fetch(`${api.base || ''}/health`, { method: 'GET' })
        if (!cancelled) setApiOk(res.ok)
        if (!res.ok && !cancelled) setError('API is not healthy. Try again in a minute (Render may be waking up).')
      } catch {
        if (!cancelled) {
          setApiOk(false)
          setError(
            api.base
              ? `Cannot reach API at ${api.base}. Wait for Render wake-up, then retry.`
              : 'Cannot reach API. Check VITE_API_URL on Vercel.',
          )
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function run(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed'
      setError(
        /fetch|network|reach/i.test(msg)
          ? `Network error talking to ${api.base || 'API'}. Render free tier may be asleep — wait 30s and retry.`
          : msg,
      )
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#ead7bc] p-6">
      <div className="w-full max-w-md rounded-[28px] border border-[#d7c4a4] bg-[#fff9ef] p-6 shadow-xl">
        <p className="text-xs font-extrabold tracking-[0.16em] text-[#913a22] uppercase">{t('appName')}</p>
        <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight">{t('welcome')}</h1>
        <p className="mt-1 text-sm text-[#594e60]">Sign in once — you stay logged in until you log out.</p>

        {apiOk === false ? (
          <p className="mt-3 rounded-xl bg-[#fee2e2] px-3 py-2 text-sm font-semibold text-[#b91c1c]">API offline — guest/login will fail until Render wakes.</p>
        ) : apiOk === true ? (
          <p className="mt-3 text-xs font-bold text-[#006A61]">Connected to server</p>
        ) : (
          <p className="mt-3 text-xs font-bold text-[#594e60]">Checking server…</p>
        )}

        {mode === 'pick' && (
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              const name = guestName.trim()
              if (!name || loading || apiOk === false) return
              unlockAudio()
              play('join')
              void run(() => guest(name, lang))
            }}
          >
            <label className="block rounded-2xl border border-[#e5d8c5] bg-white p-3">
              <span className="text-xs font-bold tracking-wide text-[#594e60] uppercase">{t('displayName')}</span>
              <input
                value={guestName}
                onChange={(e) => setGuestName(e.target.value.slice(0, 24))}
                placeholder="Your name"
                autoFocus
                autoComplete="nickname"
                required
                className="mt-2 min-h-11 w-full rounded-xl border border-[#cbb896] bg-[#fffaf1] px-3 text-sm font-extrabold"
              />
              <p className="mt-1 text-xs text-[#594e60]">Type your name, then press Enter.</p>
            </label>
            <button
              type="submit"
              disabled={loading || apiOk === false || !guestName.trim()}
              className="min-h-12 w-full rounded-xl bg-[#c2410c] text-sm font-extrabold text-white disabled:opacity-50"
            >
              {loading ? 'Signing in…' : t('guest')}
            </button>
            <button
              type="button"
              onClick={() => setMode('login')}
              className="min-h-12 w-full rounded-xl border border-[#211e37] bg-white text-sm font-extrabold"
            >
              {t('login')}
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className="min-h-12 w-full rounded-xl bg-[#211e37] text-sm font-extrabold text-[#fff7e9]"
            >
              {t('createAccount')}
            </button>
            <button
              type="button"
              onClick={() => {
                setUsername('admin')
                setPassword('')
                setMode('admin')
              }}
              className="min-h-12 w-full rounded-xl border border-dashed border-[#211e37] bg-[#fff9ef] text-sm font-extrabold"
            >
              {t('admin')} login
            </button>
          </form>
        )}

        {mode !== 'pick' && (
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (mode === 'admin' || mode === 'login') {
                void run(async () => {
                  const next = await login(username, password)
                  if (mode === 'admin' && !next.isAdmin) throw new Error('That is not the admin account.')
                })
                return
              }
              void run(() =>
                register({ username, password, displayName: displayName || username, email, lang }),
              )
            }}
          >
            {mode === 'admin' ? (
              <p className="text-sm font-semibold text-[#594e60]">Admin — upload reaction clips. Username is admin.</p>
            ) : null}
            {mode === 'register' && (
              <label className="block">
                <span className="mb-1 block text-xs font-bold uppercase">{t('displayName')}</span>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-white px-3 text-sm" />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase">{t('username')}</span>
              <input value={username} onChange={(e) => setUsername(e.target.value)} required className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-white px-3 text-sm" />
            </label>
            {mode === 'register' && (
              <label className="block">
                <span className="mb-1 block text-xs font-bold uppercase">{t('emailOptional')}</span>
                <input value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-white px-3 text-sm" />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase">{t('password')}</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-white px-3 text-sm" />
            </label>
            <button type="submit" disabled={loading || apiOk === false} className="min-h-12 w-full rounded-xl bg-[#211e37] text-sm font-extrabold text-[#fff7e9] disabled:opacity-50">
              {mode === 'admin' ? `${t('admin')} login` : mode === 'login' ? t('login') : t('createAccount')}
            </button>
            <button type="button" onClick={() => setMode('pick')} className="w-full text-sm font-bold text-[#594e60]">
              ← Back
            </button>
          </form>
        )}

        {error ? <p className="mt-3 text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
      </div>
    </div>
  )
}
