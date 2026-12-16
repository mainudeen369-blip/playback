import { useEffect, useState, type ComponentType } from 'react'
import AdminPage from './admin/AdminPage'
import { useAuth } from './auth/AuthContext'
import AuthGate from './components/AuthGate'
import FriendsLobby from './components/FriendsLobby'
import LanguageGate from './components/LanguageGate'
import SessionBar from './components/SessionBar'
import Home, { type HomeGameId } from './designs/design1/App'
import AntakshariGame from './games/antakshari/AntakshariGame'
import BookCricketGame from './games/bookCricket/BookCricketGame'
import CharadesGame from './games/charades/CharadesGame'
import ConnectFourGame from './games/connectFour/ConnectFourGame'
import DotsBoxesGame from './games/dotsBoxes/DotsBoxesGame'
import FingerCricketGame from './games/fingerCricket/FingerCricketGame'
import Game21 from './games/game21/Game21'
import HangmanGame from './games/hangman/HangmanGame'
import HopscotchGame from './games/hopscotch/HopscotchGame'
import KhoKhoGame from './games/khoKho/KhoKhoGame'
import LagoriGame from './games/lagori/LagoriGame'
import LudoGame from './games/ludo/LudoGame'
import MemoryGame from './games/memory/MemoryGame'
import PaperFootballGame from './games/paperFootball/PaperFootballGame'
import RajaRaniGame from './games/rajaRani/RajaRaniGame'
import SnakesLaddersGame from './games/snakesLadders/SnakesLaddersGame'
import SpsGame from './games/sps/SpsGame'
import TicTacToeGame from './games/ticTacToe/TicTacToeGame'
import { useLanguage } from './i18n/LanguageContext'
import { clearJoinCodeFromUrl, readJoinCodeFromUrl } from './lib/roomLink'
import type { Room } from './api/client'

type Screen = 'home' | HomeGameId | 'friends' | 'admin'
type GameProps = { onExit: () => void }

const LOCAL_GAMES: Partial<Record<HomeGameId, ComponentType<GameProps>>> = {
  'finger-cricket': FingerCricketGame,
  'book-cricket': BookCricketGame,
  'dots-boxes': DotsBoxesGame,
  sps: SpsGame,
  'tic-tac-toe': TicTacToeGame,
  'game-21': Game21,
  'connect-four': ConnectFourGame,
  memory: MemoryGame,
  hangman: HangmanGame,
  'snakes-ladders': SnakesLaddersGame,
  ludo: LudoGame,
  charades: CharadesGame,
  'paper-football': PaperFootballGame,
  hopscotch: HopscotchGame,
  lagori: LagoriGame,
  'kho-kho': KhoKhoGame,
  antakshari: AntakshariGame,
}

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

  const LocalGame = LOCAL_GAMES[screen as HomeGameId]
  if (LocalGame) return <LocalGame onExit={() => setScreen('home')} />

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
