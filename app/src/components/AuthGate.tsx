import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useLanguage } from '../i18n/LanguageContext'

export default function AuthGate() {
  const { guest, login, register, loading } = useAuth()
  const { lang, t } = useLanguage()
  const [mode, setMode] = useState<'pick' | 'login' | 'register'>('pick')
  const [displayName, setDisplayName] = useState('Player')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  async function run(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#ead7bc] p-6">
      <div className="w-full max-w-md rounded-[28px] border border-[#d7c4a4] bg-[#fff9ef] p-6 shadow-xl">
        <p className="text-xs font-extrabold tracking-[0.16em] text-[#913a22] uppercase">{t('appName')}</p>
        <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight">{t('welcome')}</h1>

        {mode === 'pick' && (
          <div className="mt-5 space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-bold tracking-wide text-[#594e60] uppercase">{t('displayName')}</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-white px-3 text-sm font-semibold"
              />
            </label>
            <button
              type="button"
              disabled={loading}
              onClick={() => run(() => guest(displayName || 'Guest', lang))}
              className="min-h-12 w-full rounded-xl bg-[#c2410c] text-sm font-extrabold text-white"
            >
              {t('guest')}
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
          </div>
        )}

        {mode !== 'pick' && (
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (mode === 'login') void run(() => login(username, password))
              else
                void run(() =>
                  register({ username, password, displayName: displayName || username, email, lang }),
                )
            }}
          >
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
            <button type="submit" disabled={loading} className="min-h-12 w-full rounded-xl bg-[#211e37] text-sm font-extrabold text-[#fff7e9]">
              {mode === 'login' ? t('login') : t('createAccount')}
            </button>
            <button type="button" onClick={() => setMode('pick')} className="w-full text-sm font-bold text-[#594e60]">
              ← {t('lobby')}
            </button>
          </form>
        )}

        {error ? <p className="mt-3 text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
      </div>
    </div>
  )
}
