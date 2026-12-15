import { useState } from 'react'
import AdminPage from './admin/AdminPage'
import { useAuth } from './auth/AuthContext'
import AuthGate from './components/AuthGate'
import LanguageGate from './components/LanguageGate'
import DesignSwitcher from './DesignSwitcher'
import { loadDesign, saveDesign, type DesignId } from './designPreference'
import Design1 from './designs/design1/App'
import Design2 from './designs/design2/App'
import RajaRaniGame from './games/rajaRani/RajaRaniGame'
import { useLanguage } from './i18n/LanguageContext'

type Screen = 'home' | 'raja-rani' | 'admin'

export default function App() {
  const { picked, t, setLang, lang, options } = useLanguage()
  const { user, ready, logout } = useAuth()
  const [design, setDesign] = useState<DesignId>(() => loadDesign())
  const [screen, setScreen] = useState<Screen>('home')

  if (!picked) return <LanguageGate />
  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#ead7bc] text-sm font-bold text-[#594e60]">
        Loading…
      </div>
    )
  }
  if (!user) return <AuthGate />

  if (screen === 'raja-rani') return <RajaRaniGame onExit={() => setScreen('home')} />
  if (screen === 'admin') return <AdminPage onExit={() => setScreen('home')} />

  return (
    <>
      <DesignSwitcher
        value={design}
        onChange={(id) => {
          setDesign(id)
          saveDesign(id)
        }}
      />
      <div className="pointer-events-none fixed top-3 left-3 z-[100] flex flex-col gap-2 sm:top-5 sm:left-5">
        <div className="pointer-events-auto rounded-full border border-[#14213d22] bg-white/95 px-3 py-1.5 text-xs font-extrabold shadow-lg backdrop-blur-sm">
          {user.displayName} · {user.points} {t('points')}
          {user.isGuest ? ' · guest' : ''}
        </div>
        <div className="pointer-events-auto flex flex-wrap gap-1">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as typeof lang)}
            className="rounded-full border border-[#14213d22] bg-white/95 px-2 py-1 text-xs font-bold"
            aria-label="Language"
          >
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.native}
              </option>
            ))}
          </select>
          {user.isAdmin ? (
            <button type="button" onClick={() => setScreen('admin')} className="rounded-full bg-[#211e37] px-3 py-1 text-xs font-bold text-white">
              {t('admin')}
            </button>
          ) : null}
          <button type="button" onClick={logout} className="rounded-full border border-[#14213d22] bg-white px-3 py-1 text-xs font-bold">
            {t('logout')}
          </button>
        </div>
      </div>
      {design === 'design1' ? (
        <Design1 onPlayRajaRani={() => setScreen('raja-rani')} />
      ) : (
        <Design2 onPlayRajaRani={() => setScreen('raja-rani')} />
      )}
    </>
  )
}
