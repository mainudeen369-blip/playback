import { useState } from 'react'
import AdminPage from './admin/AdminPage'
import { useAuth } from './auth/AuthContext'
import AuthGate from './components/AuthGate'
import FriendsLobby from './components/FriendsLobby'
import LanguageGate from './components/LanguageGate'
import Home, { type HomeGameId } from './designs/design1/App'
import BookCricketGame from './games/bookCricket/BookCricketGame'
import DotsBoxesGame from './games/dotsBoxes/DotsBoxesGame'
import FingerCricketGame from './games/fingerCricket/FingerCricketGame'
import RajaRaniGame from './games/rajaRani/RajaRaniGame'
import { useLanguage } from './i18n/LanguageContext'
import type { Room } from './api/client'

type Screen =
  | 'home'
  | 'raja-rani'
  | 'finger-cricket'
  | 'book-cricket'
  | 'dots-boxes'
  | 'friends'
  | 'admin'

export default function App() {
  const { picked, t, setLang, lang, options } = useLanguage()
  const { user, ready, logout } = useAuth()
  const [screen, setScreen] = useState<Screen>('home')
  const [friendsMode, setFriendsMode] = useState<'menu' | 'create' | 'join'>('menu')
  const [rajaRoom, setRajaRoom] = useState<Room | null>(null)

  if (!picked) return <LanguageGate />
  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#ead7bc] text-sm font-bold text-[#594e60]">
        Loading…
      </div>
    )
  }
  if (!user) return <AuthGate />

  if (screen === 'raja-rani') {
    return (
      <RajaRaniGame
        initialRoom={rajaRoom}
        onExit={() => {
          setRajaRoom(null)
          setScreen('home')
        }}
      />
    )
  }
  if (screen === 'finger-cricket') return <FingerCricketGame onExit={() => setScreen('home')} />
  if (screen === 'book-cricket') return <BookCricketGame onExit={() => setScreen('home')} />
  if (screen === 'dots-boxes') return <DotsBoxesGame onExit={() => setScreen('home')} />
  if (screen === 'friends') {
    return (
      <FriendsLobby
        initialMode={friendsMode}
        onExit={() => setScreen('home')}
        onEnterRajaRani={(room) => {
          setRajaRoom(room)
          setScreen('raja-rani')
        }}
      />
    )
  }
  if (screen === 'admin') return <AdminPage onExit={() => setScreen('home')} />

  function playGame(id: HomeGameId) {
    setRajaRoom(null)
    setScreen(id)
  }

  function openFriends(mode: 'menu' | 'create' | 'join' = 'menu') {
    setFriendsMode(mode)
    setScreen('friends')
  }

  return (
    <>
      <div className="pointer-events-none fixed top-3 left-3 z-[100] flex flex-col gap-2 sm:top-5 sm:left-5">
        <div className="pointer-events-auto rounded-full border border-[#14213d22] bg-white/95 px-3 py-1.5 text-xs font-extrabold shadow-lg backdrop-blur-sm">
          {user.displayName}
          {user.isGuest && user.guestCode ? ` · #${user.guestCode}` : ''}
          {' · '}
          {user.points} {t('points')}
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
                {o.label}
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
      <Home onPlayGame={playGame} onOpenFriends={openFriends} />
    </>
  )
}
