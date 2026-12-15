import { useEffect, useState } from 'react'
import AdminPage from './admin/AdminPage'
import { useAuth } from './auth/AuthContext'
import AuthGate from './components/AuthGate'
import FriendsLobby from './components/FriendsLobby'
import LanguageGate from './components/LanguageGate'
import SessionBar from './components/SessionBar'
import Home, { type HomeGameId } from './designs/design1/App'
import BookCricketGame from './games/bookCricket/BookCricketGame'
import DotsBoxesGame from './games/dotsBoxes/DotsBoxesGame'
import FingerCricketGame from './games/fingerCricket/FingerCricketGame'
import RajaRaniGame from './games/rajaRani/RajaRaniGame'
import { useLanguage } from './i18n/LanguageContext'
import { clearJoinCodeFromUrl, readJoinCodeFromUrl } from './lib/roomLink'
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
  const { picked } = useLanguage()
  const { user, ready } = useAuth()
  const [screen, setScreen] = useState<Screen>('home')
  const [friendsMode, setFriendsMode] = useState<'menu' | 'create' | 'join'>('menu')
  const [joinCode, setJoinCode] = useState('')
  const [rajaRoom, setRajaRoom] = useState<Room | null>(null)

  useEffect(() => {
    if (!user) return
    const code = readJoinCodeFromUrl()
    if (!code) return
    clearJoinCodeFromUrl()
    setJoinCode(code)
    setFriendsMode('join')
    setScreen('friends')
  }, [user])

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
        initialCode={joinCode}
        onExit={() => {
          setJoinCode('')
          setFriendsMode('menu')
          setScreen('home')
        }}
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
    if (mode !== 'join') setJoinCode('')
    setScreen('friends')
  }

  return (
    <Home
      onPlayGame={playGame}
      onOpenFriends={openFriends}
      sessionBar={<SessionBar onAdmin={() => setScreen('admin')} />}
    />
  )
}
