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
import OnlineMatch from './games/OnlineMatch'
import OnlineSetup from './games/OnlineSetup'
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
import { api, type Room } from './api/client'
import { clearPlaySession, readPlaySession, writePlaySession } from './lib/playSession'
import { clearJoinCodeFromUrl, readJoinCodeFromUrl } from './lib/roomLink'

type Screen = 'home' | HomeGameId | 'friends' | 'admin' | 'online' | 'online-setup'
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
  const [onlineRoom, setOnlineRoom] = useState<Room | null>(null)
  const [friendGame, setFriendGame] = useState('raja-rani')
  const [onlineGame, setOnlineGame] = useState<HomeGameId>('ludo')
  const [resumeBusy, setResumeBusy] = useState(() => {
    const saved = readPlaySession()
    return Boolean(saved?.screen && saved.screen !== 'home')
  })

  function enterRoom(room: Room) {
    if (room.game === 'raja-rani') {
      setRajaRoom(room)
      setOnlineRoom(null)
      setScreen('raja-rani')
      return
    }
    setOnlineRoom(room)
    setRajaRoom(null)
    setScreen('online')
  }

  function goHome() {
    clearPlaySession()
    setOnlineRoom(null)
    setRajaRoom(null)
    setJoinCode('')
    setFriendsMode('menu')
    setScreen('home')
  }

  useEffect(() => {
    if (!user) {
      setResumeBusy(false)
      return
    }
    const fromUrl = readJoinCodeFromUrl()
    if (fromUrl) {
      clearJoinCodeFromUrl()
      void api
        .joinRoom(fromUrl)
        .then(({ room }) => enterRoom(room))
        .catch(() => {
          setJoinCode(fromUrl)
          setFriendsMode('join')
          setScreen('friends')
        })
        .finally(() => setResumeBusy(false))
      return
    }
    const saved = readPlaySession()
    if (!saved?.screen || saved.screen === 'home') {
      if (user.isAdmin) setScreen('admin')
      setResumeBusy(false)
      return
    }
    if (saved.friendsMode) setFriendsMode(saved.friendsMode)
    if (saved.friendGame) setFriendGame(saved.friendGame)
    if (saved.onlineGame) setOnlineGame(saved.onlineGame as HomeGameId)
    if (saved.joinCode) setJoinCode(saved.joinCode)
    if (saved.roomCode) {
      const timeout = new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('resume timeout')), 5000))
      void Promise.race([api.getRoom(saved.roomCode), timeout])
        .then(({ room }) => enterRoom(room))
        .catch(() => {
          const next = saved.screen === 'online' || saved.screen === 'raja-rani' ? 'home' : (saved.screen as Screen)
          setScreen(next)
        })
        .finally(() => setResumeBusy(false))
      return
    }
    setScreen(saved.screen as Screen)
    setResumeBusy(false)
  }, [user?.id])

  useEffect(() => {
    if (resumeBusy || screen === 'home' || screen === 'admin') return
    writePlaySession({
      screen,
      roomCode: onlineRoom?.code || rajaRoom?.code || null,
      onlineGame,
      friendsMode,
      friendGame,
      joinCode,
    })
  }, [resumeBusy, screen, onlineRoom?.code, rajaRoom?.code, onlineGame, friendsMode, friendGame, joinCode])

  if (!picked) return <LanguageGate />
  if (!ready || resumeBusy) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#ead7bc] text-sm font-bold text-[#594e60]">
        Loading…
      </div>
    )
  }
  if (!user) return <AuthGate />

  if (screen === 'online-setup') {
    return (
      <OnlineSetup
        game={onlineGame}
        onExit={goHome}
        onEnterRoom={enterRoom}
      />
    )
  }

  if (screen === 'online' && onlineRoom) {
    return (
      <OnlineMatch
        key={onlineRoom.code}
        room={onlineRoom}
        onSwitchRoom={enterRoom}
        onExit={goHome}
      />
    )
  }

  if (screen === 'raja-rani') {
    return (
      <RajaRaniGame
        key={rajaRoom?.code || 'raja-menu'}
        initialRoom={rajaRoom}
        onSwitchRoom={enterRoom}
        onExit={goHome}
      />
    )
  }

  const LocalGame = LOCAL_GAMES[screen as HomeGameId]
  if (LocalGame) return <LocalGame onExit={goHome} />

  if (screen === 'friends') {
    return (
      <FriendsLobby
        initialMode={friendsMode}
        initialCode={joinCode}
        initialGame={friendGame}
        onExit={goHome}
        onEnterRoom={enterRoom}
      />
    )
  }
  if (screen === 'admin') return <AdminPage onExit={goHome} />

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
      onPlayOnline={(id) => {
        setOnlineGame(id)
        setScreen('online-setup')
      }}
      onOpenFriends={(mode = 'menu', game) => {
        if (game) setFriendGame(game)
        openFriends(mode)
      }}
      sessionBar={<SessionBar onAdmin={user.isAdmin ? () => setScreen('admin') : undefined} />}
      onAdmin={user.isAdmin ? () => setScreen('admin') : undefined}
    />
  )
}
