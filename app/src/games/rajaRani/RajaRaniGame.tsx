import { useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { api, type Room } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Leaderboard from '../../components/Leaderboard'
import PlayerReactPanel, { type LiveReact, useLocalReacts } from '../../components/PlayerReact'
import MemeLangPicker from '../../components/MemeLangPicker'
import { ReactionLangProvider } from '../../reactions/ReactionLangContext'
import { isMemeLang, memePackLabel } from '../../reactions/memeLang'
import PointsPopup from '../../components/PointsPopup'
import { useLanguage } from '../../i18n/LanguageContext'
import { roleHint, roleLabel, type Lang } from '../../i18n/translations'
import { listBoard, recordBoard, type BoardEntry } from '../../lib/leaderboard'
import { copyRoomLink, readRoomCode, roomJoinUrl, shareRoomInvite } from '../../lib/roomLink'
import { play, unlockAudio } from '../../lib/sound'
import { useMatchClock } from '../shared/clock'
import { accuserRole, dealPlayers, findByRole } from './logic'
import PaperChit from './PaperChit'
import { MAX_PLAYERS, MIN_PLAYERS, ROLE_POINTS, roundPoints, type Phase, type Player, type Role } from './types'

type Props = { onExit: () => void; initialRoom?: Room | null; onSwitchRoom?: (room: Room) => void }
type Mode = 'menu' | 'local' | 'online'

export default function RajaRaniGame({ onExit, initialRoom = null, onSwitchRoom }: Props) {
  const { user, refresh } = useAuth()
  const { lang, t } = useLanguage()
  const [mode, setMode] = useState<Mode>(initialRoom ? 'online' : 'menu')
  const [phase, setPhase] = useState<Phase>(initialRoom ? 'lobby' : 'lobby')
  const [names, setNames] = useState(['Player 1', 'Player 2', 'Player 3', 'Player 4'])
  const [playerCount, setPlayerCount] = useState(4)
  const [roundAwards, setRoundAwards] = useState<Record<string, number>>({})
  const [players, setPlayers] = useState<Player[]>([])
  const [turnIndex, setTurnIndex] = useState(0)
  const [coverOn, setCoverOn] = useState(false)
  const [accusation, setAccusation] = useState<string | null>(null)
  const [caught, setCaught] = useState<boolean | null>(null)
  const [popupPoints, setPopupPoints] = useState<number | null>(null)
  const [room, setRoom] = useState<Room | null>(initialRoom)
  const [joinCode, setJoinCode] = useState('')
  const [error, setError] = useState('')
  const [socket, setSocket] = useState<Socket | null>(null)
  const [copied, setCopied] = useState(false)
  const [shareNote, setShareNote] = useState('')
  const [roundsTotal, setRoundsTotal] = useState(1)
  const [memeLang, setMemeLang] = useState<Lang>(lang)
  const [localRound, setLocalRound] = useState(1)
  const [now, setNow] = useState(Date.now())

  const turnPlayer = players[turnIndex]
  const sipahi = useMemo(() => findByRole(players, accuserRole(players)), [players])
  const chor = useMemo(() => findByRole(players, 'Chor'), [players])
  const playing = mode !== 'menu' && phase !== 'lobby'
  const matchRound = mode === 'online' ? (room?.payload.round ?? 1) + (phase === 'lobby' ? 0 : 0) : localRound
  const seconds = useMatchClock(playing, phase === 'result', matchRound)
  const lastReactAt = useRef(0)
  const localReact = useLocalReacts({
    selfName: names[turnIndex] || user?.displayName || 'You',
    currentName: names[turnIndex] || user?.displayName || 'You',
    resetKey: localRound,
  })
  const [boardRows, setBoardRows] = useState<BoardEntry[]>(() => listBoard('raja-rani'))
  const savedRound = useRef<string>('')

  useEffect(() => {
    if (phase !== 'result') return
    const key = `${mode}-${matchRound}-${room?.code ?? 'local'}`
    if (savedRound.current === key) return
    savedRound.current = key
    setBoardRows(
      recordBoard('raja-rani', {
        name: user?.displayName || 'Player',
        seconds: Math.max(1, seconds),
        score:
          mode === 'online'
            ? roundAwards[user?.id || ''] ?? 0
            : roundAwards[players[0]?.id || ''] ?? 0,
      }),
    )
  }, [phase, matchRound, mode, room?.code, seconds, caught, user?.displayName, user?.id, roundAwards, players])

  useEffect(() => {
    if (initialRoom) {
      applyOnlineRoom(initialRoom)
      setRoundsTotal(initialRoom.payload.roundsTotal ?? 1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(tick)
  }, [])

  useEffect(() => {
    if (mode !== 'online' || !room?.code) return
    let authToken: string | null = null
    try {
      authToken = localStorage.getItem('playback.token')
    } catch {
      authToken = null
    }
    const s = io(api.base || window.location.origin, { transports: ['websocket', 'polling'], auth: { token: authToken } })
    const join = () => s.emit('join-room', room.code)
    s.on('connect', join)
    if (s.connected) join()
    s.on('room', (next: Room) => applyOnlineRoom(next))
    s.on('points', (payload: { userId: string; points: number }) => {
      if (payload.userId === user?.id) {
        setPopupPoints(payload.points)
        void refresh()
      }
    })
    setSocket(s)
    const poll = window.setInterval(() => {
      void api
        .getRoom(room.code)
        .then((res) => applyOnlineRoom(res.room))
        .catch(() => {})
    }, 2000)
    return () => {
      s.disconnect()
      setSocket(null)
      window.clearInterval(poll)
    }
  }, [mode, room?.code, user?.id])

  function applyOnlineRoom(next: Room) {
    setRoom(next)
    if (next.payload.roundsTotal) setRoundsTotal(next.payload.roundsTotal)
    setPhase(
      next.status === 'lobby'
        ? 'lobby'
        : next.status === 'dealing'
          ? 'dealing'
          : next.status === 'privateReveal'
            ? 'privateReveal'
            : next.status === 'accuse'
              ? 'accuse'
              : next.status === 'result'
                ? 'result'
                : 'lobby',
    )
    setTurnIndex(next.payload.turnIndex ?? 0)
    setAccusation(next.payload.accusation ?? null)
    setCaught(next.payload.caught ?? null)
    if (next.status === 'result') {
      const awards: Record<string, number> = {}
      next.players.forEach((p) => {
        if (p.role) awards[p.userId] = roundPoints(p.role as Role, Boolean(next.payload.caught))
      })
      setRoundAwards(awards)
    }
    setPlayers(
      next.players.map((p, index) => ({
        id: p.userId,
        name: p.displayName,
        role: (p.role as Role) || 'Raja',
        opened: p.opened,
        seat: index,
      })),
    )
  }

  function startLocalDeal() {
    unlockAudio()
    play('deal')
    const dealt = dealPlayers(names)
    setPlayers(dealt)
    setTurnIndex(0)
    setAccusation(null)
    setCaught(null)
    setRoundAwards({})
    setCoverOn(false)
    setPhase('dealing')
    setMode('local')
  }

  function openMyChitLocal() {
    if (!turnPlayer || turnPlayer.opened) return
    unlockAudio()
    play('unfold')
    setPlayers((prev) => prev.map((p, i) => (i === turnIndex ? { ...p, opened: true } : p)))
    setPopupPoints(ROLE_POINTS[turnPlayer.role])
    setPhase('privateReveal')
  }

  function hideAndPassLocal() {
    setCoverOn(true)
    window.setTimeout(() => {
      setCoverOn(false)
      const next = turnIndex + 1
      if (next >= players.length) setPhase('accuse')
      else {
        setTurnIndex(next)
        setPhase('dealing')
      }
    }, 700)
  }

  function accuseLocal(playerId: string) {
    if (!chor || accusation) return
    const win = playerId === chor.id
    play(win ? 'win' : 'lose')
    setAccusation(playerId)
    setCaught(win)
    const awards = Object.fromEntries(players.map((player) => [player.id, roundPoints(player.role, win)]))
    setRoundAwards(awards)
    setPopupPoints(win ? ROLE_POINTS.Sipahi : ROLE_POINTS.Sipahi)
    setPhase('result')
  }

  function continueLocalRound() {
    if (localRound >= roundsTotal) {
      setMode('menu')
      setPhase('lobby')
      setPlayers([])
      setLocalRound(1)
      return
    }
    setLocalRound((r) => r + 1)
    const dealt = dealPlayers(names)
    setPlayers(dealt)
    setTurnIndex(0)
    setAccusation(null)
    setCaught(null)
    setRoundAwards({})
    setCoverOn(false)
    setPhase('dealing')
  }

  function changePlayerCount(nextCount: number) {
    const count = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, nextCount))
    setPlayerCount(count)
    setNames((prev) => {
      const next = [...prev]
      while (next.length < count) next.push(`Player ${next.length + 1}`)
      return next.slice(0, count)
    })
  }

  async function leaveOnline() {
    if (room?.code) {
      try {
        await api.leaveRoom(room.code)
      } catch {
        /* still leave the screen */
      }
    }
    socket?.disconnect()
    onExit()
  }

  async function createOnline() {
    setError('')
    try {
      const { room: next } = await api.createRoom(1, 'raja-rani', memeLang)
      setMode('online')
      applyOnlineRoom(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function joinOnline(nextCode = joinCode) {
    setError('')
    const code = readRoomCode(nextCode)
    if (code.length < 4) {
      setError('Enter the room code from your friend')
      return
    }
    try {
      const { room: next } = await api.joinRoom(code)
      if (room?.code && room.code !== next.code && (room.status === 'lobby' || room.status === 'closed' || room.status === 'result')) {
        try {
          await api.leaveRoom(room.code)
        } catch {
          /* already in the new room */
        }
      }
      if (next.game !== 'raja-rani' && onSwitchRoom) {
        onSwitchRoom(next)
        return
      }
      setMode('online')
      applyOnlineRoom(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function pasteJoinCode() {
    try {
      const text = await navigator.clipboard.readText()
      setJoinCode(readRoomCode(text))
    } catch {
      setError('Paste the code into the box')
    }
  }

  async function toggleReady() {
    if (!room) return
    setError('')
    try {
      const me = room.players.find((p) => p.userId === user?.id)
      const { room: next } = await api.setReady(room.code, !me?.ready)
      applyOnlineRoom(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function rematchOnline() {
    if (!room) return
    setError('')
    try {
      const { room: next } = await api.rematchRoom(room.code)
      applyOnlineRoom(next)
      setPopupPoints(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function saveRounds(nextRounds: number) {
    setRoundsTotal(nextRounds)
    if (!room || user?.id !== room.hostId) return
    try {
      const { room: next } = await api.updateRoomSettings(room.code, nextRounds, room.payload.memeLang)
      applyOnlineRoom(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function saveMemeLang(nextLang: Lang) {
    setMemeLang(nextLang)
    if (!room || user?.id !== room.hostId) return
    try {
      const { room: next } = await api.updateRoomSettings(room.code, room.payload.roundsTotal ?? roundsTotal, nextLang)
      applyOnlineRoom(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function startOnline() {
    if (!room) return
    setError('')
    try {
      const { room: next } = await api.startRoom(room.code, roundsTotal)
      applyOnlineRoom(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function continueOnlineRound() {
    if (!room) return
    setError('')
    try {
      const { room: next } = await api.nextRound(room.code)
      applyOnlineRoom(next)
      setPopupPoints(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function openOnline() {
    if (!room) return
    try {
      unlockAudio()
      play('unfold')
      const res = await api.openChit(room.code)
      setPopupPoints(res.points)
      applyOnlineRoom(res.room)
      void refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function passOnline() {
    if (!room) return
    setCoverOn(true)
    try {
      const res = await api.passTurn(room.code)
      window.setTimeout(() => {
        setCoverOn(false)
        applyOnlineRoom(res.room)
      }, 700)
    } catch (err) {
      setCoverOn(false)
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function accuseOnline(targetUserId: string) {
    if (!room) return
    try {
      const res = await api.accuse(room.code, targetUserId)
      play(res.caught ? 'win' : 'lose')
      const mine = res.awards?.find((item) => item.userId === user?.id)?.points ?? res.awarded
      setPopupPoints(mine)
      if (res.awards) setRoundAwards(Object.fromEntries(res.awards.map((item) => [item.userId, item.points])))
      applyOnlineRoom(res.room)
      void refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  const myOnlineTurn =
    mode === 'online' && room && user
      ? room.players[room.payload.turnIndex ?? 0]?.userId === user.id
      : false

  async function sendOnlineReact(payload: { emoji?: string; clipId?: string }) {
    if (!room?.code || Date.now() - lastReactAt.current < 700) return
    lastReactAt.current = Date.now()
    try {
      const res = await api.roomAction(room.code, { type: 'react', ...payload })
      applyOnlineRoom(res.room)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reaction failed')
    }
  }

  return (
    <ReactionLangProvider lang={mode === 'online' ? room?.payload.memeLang : undefined}>
    <div className="flex min-h-dvh justify-center bg-[#e8dcc8] sm:items-center sm:p-6 md:items-stretch md:p-6 lg:p-8">
      <PointsPopup points={popupPoints} label={t('plusPoints')} />
      <div className="relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,#fff6e6_0%,#f4e6cf_55%,#ead7bc_100%)] text-[#211e37] sm:h-[min(860px,calc(100dvh-48px))] sm:rounded-[30px] sm:shadow-[0_24px_80px_#35263b33] sm:ring-1 sm:ring-[#211e3714] md:h-auto md:min-h-[calc(100dvh-3rem)] md:max-w-6xl md:overflow-visible md:rounded-[24px]">
        <header className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
          <button type="button" onClick={() => (mode === 'online' ? void leaveOnline() : onExit())} className="rounded-full bg-[#211e37]/08 px-3 py-2 text-sm font-extrabold">
            ← {t('lobby')}
          </button>
          <div className="text-center">
            <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#913a22] uppercase">{t('appName')}</p>
            <h1 className="font-display text-xl font-extrabold tracking-tight">Raja Rani</h1>
          </div>
          <div className="min-w-[72px] text-right text-xs font-extrabold text-[#c2410c]">
            {playing || phase === 'result' ? <div>{seconds}s</div> : null}
            {user?.points ?? 0} {t('points')}
          </div>
        </header>

        <main className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-8 md:pb-8">
          {mode !== 'menu' ? (
            <div className="mb-3 space-y-3 lg:mb-5">
              {playing || phase === 'result' ? (
                <p className="text-center text-xs font-extrabold text-[#c2410c]">This round · {seconds}s</p>
              ) : null}
              <Leaderboard gameId="raja-rani" rows={boardRows} />
            </div>
          ) : null}
          {mode === 'menu' && (
            <section className="space-y-3 pt-2">
              <div className="rounded-[22px] border border-[#d7c4a4] bg-[#fff9ef] p-4 shadow-sm">
                <p className="font-display text-2xl font-extrabold tracking-tight">{t('foldPassAccuse')}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#594e60]">{t('rajaRaniHelp')}</p>
              </div>
              <button type="button" onClick={() => setMode('local')} className="min-h-12 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-[#fff7e9]">
                {t('localPassPlay')}
              </button>
              <MemeLangPicker value={memeLang} onChange={setMemeLang} />
              <button type="button" onClick={() => void createOnline()} className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white">
                {t('createRoom')}
              </button>
              <div className="flex gap-2">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={t('roomCode')}
                  className="min-h-12 flex-1 rounded-[14px] border border-[#cbb896] bg-white px-3 font-mono text-sm tracking-widest uppercase"
                />
                <button type="button" onClick={() => void joinOnline()} className="min-h-12 rounded-[14px] bg-[#006A61] px-4 text-sm font-extrabold text-white">
                  {t('joinRoom')}
                </button>
              </div>
              <button type="button" onClick={() => void pasteJoinCode()} className="min-h-11 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white">
                Paste code or link
              </button>
              {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
            </section>
          )}

          {mode === 'local' && phase === 'lobby' && (
            <section className="space-y-4 pt-2">
              <div className="rounded-[16px] border border-[#e5d8c5] bg-white p-3">
                <p className="mb-2 text-sm font-extrabold">Players</p>
                <div className="grid grid-cols-3 gap-2">
                  {[4, 5, 6].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => changePlayerCount(count)}
                      className={`min-h-11 rounded-xl text-sm font-extrabold ${playerCount === count ? 'bg-[#211e37] text-[#fff7e9]' : 'bg-[#f4e6cf] text-[#211e37]'}`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs font-semibold text-[#594e60]">
                  Raja 1000 · Rani 500{playerCount >= 6 ? ' · Mantri 300' : ''} · Sipahi 200
                  {playerCount >= 5 ? ' · Police 100' : ''} · Thief 0
                </p>
              </div>
              {names.map((name, index) => (
                <label key={index} className="block">
                  <span className="mb-1 block text-xs font-bold uppercase">Seat {index + 1}</span>
                  <input
                    value={name}
                    onChange={(e) => {
                      const next = [...names]
                      next[index] = e.target.value
                      setNames(next)
                    }}
                    className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-[#fffaf1] px-3 text-sm font-semibold"
                  />
                </label>
              ))}
              <label className="block rounded-[16px] border border-[#e5d8c5] bg-white p-3">
                <span className="mb-1 flex justify-between text-sm font-extrabold">
                  Rounds <span className="text-[#c2410c]">{roundsTotal}</span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={roundsTotal}
                  onChange={(e) => {
                    setRoundsTotal(Number(e.target.value))
                    setLocalRound(1)
                  }}
                  className="w-full"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setLocalRound(1)
                  startLocalDeal()
                }}
                className="min-h-12 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-[#fff7e9]"
              >
                {t('startGame')}
              </button>
            </section>
          )}

          {mode === 'online' && phase === 'lobby' && room && (
            <section className="space-y-4 pt-2">
              <div className="rounded-[18px] bg-[#211e37] p-4 text-center text-[#fff7e8]">
                <p className="text-xs font-bold tracking-[0.14em] text-[#ffd27c] uppercase">You are in the room</p>
                <p className="mt-1 text-xs font-bold tracking-[0.14em] text-[#d8cfc0] uppercase">{t('roomCode')}</p>
                <p className="font-display text-5xl font-extrabold tracking-[0.2em]">{room.code}</p>
                <p className="mt-2 break-all rounded-xl bg-white/10 px-2 py-2 text-left text-[11px] font-semibold leading-snug text-[#ffd27c]">
                  {roomJoinUrl(room.code)}
                </p>
                <p className="mt-2 text-sm text-[#d8cfc0]">Share the link — friends open it and join automatically.</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    className="min-h-10 rounded-full bg-[#ffa66e] px-4 text-sm font-extrabold text-[#2b2033]"
                    onClick={() => {
                      void shareRoomInvite(room.code)
                        .then((how) => {
                          setShareNote(how === 'shared' ? 'Share sheet opened' : 'Join link copied')
                          window.setTimeout(() => setShareNote(''), 2000)
                        })
                        .catch(() => {
                          void copyRoomLink(room.code).then(() => {
                            setShareNote('Join link copied')
                            window.setTimeout(() => setShareNote(''), 2000)
                          })
                        })
                    }}
                  >
                    Share link
                  </button>
                  <button
                    type="button"
                    className="min-h-10 rounded-full bg-white/15 px-4 text-sm font-extrabold text-white"
                    onClick={() => {
                      void copyRoomLink(room.code).then(() => {
                        setShareNote('Join link copied')
                        window.setTimeout(() => setShareNote(''), 2000)
                      })
                    }}
                  >
                    Copy link
                  </button>
                  <button
                    type="button"
                    className="min-h-10 rounded-full bg-white/15 px-4 text-sm font-extrabold text-white"
                    onClick={() => {
                      void navigator.clipboard.writeText(room.code).then(() => {
                        setCopied(true)
                        window.setTimeout(() => setCopied(false), 1500)
                      })
                    }}
                  >
                    {copied ? 'Code copied!' : 'Copy code'}
                  </button>
                </div>
                {shareNote ? <p className="mt-2 text-xs font-bold text-[#ffd27c]">{shareNote}</p> : null}
              </div>
              <div>
                <p className="mb-2 text-sm font-extrabold">
                  Players {room.players.length}/{MAX_PLAYERS}{' '}
                  {room.players.length < MIN_PLAYERS ? '· waiting for friends' : '· host can start'}
                </p>
                <ul className="space-y-2">
                  {room.players.map((p) => (
                    <li key={p.userId} className="rounded-xl border border-[#d7c4a4] bg-white px-3 py-2 text-sm font-bold">
                      {p.displayName}
                      {p.userId === user?.id ? ' (you)' : ''}
                      {p.userId === room.hostId ? ` · ${t('host')}` : ''}
                      {p.lost ? ' · lost' : p.graceUntil ? ` · reconnect in ${Math.max(0, Math.ceil((p.graceUntil - now) / 1000))}s` : p.ready || p.userId === room.hostId ? ' · ready' : ' · not ready'}
                    </li>
                  ))}
                  {room.players.length < MIN_PLAYERS ? (
                    <li className="rounded-xl border border-dashed border-[#d7c4a4] px-3 py-2 text-sm font-semibold text-[#8a7d6c]">
                      Waiting for {MIN_PLAYERS - room.players.length} more player(s). Raja Rani starts at 4.
                    </li>
                  ) : null}
                  <p className="pt-1 text-xs font-semibold text-[#594e60]">
                    Raja 1000 · Rani 500{room.players.length >= 6 ? ' · Mantri 300' : ''} · Sipahi 200
                    {room.players.length >= 5 ? ' · Police 100' : ''} · Thief 0. Start with 4 to 6 players.
                  </p>
                </ul>
              </div>
              <div className="rounded-[16px] border border-[#e5d8c5] bg-white p-3">
                <p className="mb-1 flex justify-between text-sm font-extrabold">
                  Rounds to play
                  <span className="text-[#c2410c]">{room.payload.roundsTotal ?? roundsTotal}</span>
                </p>
                {user?.id === room.hostId ? (
                  <>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={room.payload.roundsTotal ?? roundsTotal}
                      onChange={(e) => void saveRounds(Number(e.target.value))}
                      className="w-full"
                    />
                    <p className="text-xs text-[#594e60]">Host sets how many Raja Rani rounds before the match ends.</p>
                  </>
                ) : (
                    <p className="text-xs text-[#594e60]">Host chose {room.payload.roundsTotal ?? 1} round(s).</p>
                )}
              </div>
              {user?.id === room.hostId ? (
                <MemeLangPicker
                  value={isMemeLang(room.payload.memeLang) ? room.payload.memeLang : memeLang}
                  onChange={(next) => void saveMemeLang(next)}
                />
              ) : (
                <p className="rounded-[14px] bg-white px-3 py-2 text-center text-sm font-extrabold text-[#594e60]">
                  Meme images: {memePackLabel(isMemeLang(room.payload.memeLang) ? room.payload.memeLang : 'en')}
                </p>
              )}
              {user?.id === room.hostId ? (
                <>
                  <button
                    type="button"
                    disabled={room.players.length < MIN_PLAYERS}
                    onClick={() => void startOnline()}
                    className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white disabled:opacity-50"
                  >
                    {room.players.length >= MIN_PLAYERS ? t('startGame') : `Need ${MIN_PLAYERS - room.players.length} more player(s)`}
                  </button>
                  <p className="text-center text-xs font-semibold text-[#594e60]">You created this room and you play too. Start when 4 to 6 players are in.</p>
                </>
              ) : (
                <p className="rounded-xl bg-[#fff3d1] px-3 py-2 text-center text-sm font-semibold text-[#9A5B00]">
                  Waiting for the host to start once 4 to 6 players are in…
                </p>
              )}
              <button type="button" onClick={() => void toggleReady()} className="min-h-12 w-full rounded-[14px] bg-[#006A61] text-sm font-extrabold text-white">
                {room.players.find((p) => p.userId === user?.id)?.ready ? 'Ready · tap to undo' : 'I am ready'}
              </button>
              <div className="rounded-[18px] border border-[#e5d8c5] bg-white p-3">
                <p className="mb-2 text-xs font-bold tracking-wide text-[#594e60] uppercase">Join a different room</p>
                <div className="flex gap-2">
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="ABCD"
                    className="min-h-12 flex-1 rounded-[14px] border border-[#cbb896] bg-[#fffaf1] px-3 text-center font-mono text-lg tracking-[0.25em] uppercase"
                  />
                  <button type="button" disabled={readRoomCode(joinCode).length < 4} onClick={() => void joinOnline()} className="min-h-12 rounded-[14px] bg-[#006A61] px-4 text-sm font-extrabold text-white disabled:opacity-50">
                    Join
                  </button>
                </div>
                <button type="button" onClick={() => void pasteJoinCode()} className="mt-2 min-h-11 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white">
                  Paste code or link
                </button>
              </div>
              <button type="button" onClick={() => void leaveOnline()} className="min-h-12 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-[#fff7e9]">
                Leave room
              </button>
              {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
            </section>
          )}

          {mode === 'online' && room && phase !== 'lobby' ? (
            <div className="mb-3 space-y-2">
              {room.players.filter((p) => p.graceUntil && !p.lost).map((p) => (
                <p key={p.userId} className="rounded-xl bg-[#ffe8e5] px-3 py-2 text-sm font-extrabold text-[#9f1239]" role="status">
                  {p.displayName} disconnected. {Math.max(0, Math.ceil(((p.graceUntil || 0) - now) / 1000))}s left to return, or they lose.
                </p>
              ))}
              {room.players.find((p) => p.userId === user?.id)?.lost ? (
                <p className="rounded-xl bg-[#ffe8e5] px-3 py-2 text-sm font-extrabold text-[#9f1239]">You lost this match.</p>
              ) : null}
              {phase !== 'result' ? (
                <button type="button" onClick={() => void leaveOnline()} className="min-h-11 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white">
                  Leave and lose
                </button>
              ) : null}
            </div>
          ) : null}

          {(phase === 'dealing' || phase === 'privateReveal') && (mode === 'local' ? turnPlayer : room) && (
            <section className="flex flex-col items-center gap-5 pt-3">
              <div className="w-full rounded-[18px] bg-[#211e37] px-4 py-3 text-center text-[#fff7e8]">
                <p className="text-xs font-bold tracking-[0.14em] text-[#ffd27c] uppercase">{t('passPhone')}</p>
                <p className="font-display text-2xl font-extrabold tracking-tight">
                  {mode === 'local' ? turnPlayer?.name : room?.players[turnIndex]?.displayName} · {t('yourTurn')}
                </p>
                <p className="text-sm text-[#d8cfc0]">{phase === 'dealing' ? t('openPaper') : t('memorize')}</p>
              </div>

              {(mode === 'local' || myOnlineTurn || phase === 'privateReveal') && (
                <PaperChit
                  role={(mode === 'local' ? turnPlayer?.role : room?.players[turnIndex]?.role) as Role}
                  open={phase === 'privateReveal' && (mode === 'local' || myOnlineTurn || !!room?.players[turnIndex]?.opened)}
                  label={mode === 'local' ? turnPlayer?.name : room?.players[turnIndex]?.displayName}
                  size="lg"
                  lang={lang}
                  pointsAwarded={
                    phase === 'privateReveal'
                      ? ROLE_POINTS[
                          (mode === 'local' ? turnPlayer?.role : room?.players[turnIndex]?.role) as Role
                        ] ?? popupPoints
                      : null
                  }
                  onToggle={
                    phase === 'dealing' && (mode === 'local' || myOnlineTurn)
                      ? mode === 'local'
                        ? openMyChitLocal
                        : () => void openOnline()
                      : undefined
                  }
                />
              )}

              {phase === 'privateReveal' && (mode === 'local' || myOnlineTurn) && (
                <div className="w-full space-y-3">
                  <p className="text-center text-sm font-semibold text-[#594e60]">
                    {t('youAre')}{' '}
                    <span className="font-extrabold">
                      {roleLabel(lang, (mode === 'local' ? turnPlayer?.role : room?.players.find((p) => p.userId === user?.id)?.role) as Role)}
                    </span>
                    . {t('keepSecret')}
                  </p>
                  <p className="text-center text-xs text-[#594e60]">
                    {roleHint(lang, (mode === 'local' ? turnPlayer?.role : room?.players.find((p) => p.userId === user?.id)?.role) as Role)}
                  </p>
                  <button
                    type="button"
                    onClick={mode === 'local' ? hideAndPassLocal : () => void passOnline()}
                    className="flex min-h-12 w-full items-center justify-center rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white"
                  >
                    {t('foldPass')}
                  </button>
                </div>
              )}
            </section>
          )}

          {phase === 'accuse' && (
            <section className="space-y-4 pt-2">
              <div className="rounded-[18px] border border-[#9ad7cf] bg-[#e7faf6] p-4">
                <p className="text-xs font-extrabold tracking-[0.14em] text-[#0f766e] uppercase">{t('accusation')}</p>
                <h2 className="font-display text-2xl font-extrabold tracking-tight">
                  {mode === 'local'
                    ? sipahi?.name
                    : room?.players.find((p) => p.role === (room.players.some((x) => x.role === 'Sipahi') ? 'Sipahi' : 'Police'))?.displayName}{' '}
                  · {roleLabel(lang, mode === 'local' ? accuserRole(players) : room?.players.some((p) => p.role === 'Sipahi') ? 'Sipahi' : 'Police')}
                </h2>
                <p className="mt-1 text-sm font-semibold text-[#0f766e]">{t('onlyPoliceAccuse')}</p>
                {mode === 'local' ? (
                  <p className="mt-1 text-xs font-bold text-[#594e60]">Pass the phone to Sipahi only.</p>
                ) : null}
              </div>
              {mode === 'online' &&
              room?.players.find((x) => x.role === (room.players.some((p) => p.role === 'Sipahi') ? 'Sipahi' : 'Police'))?.userId !== user?.id ? (
                <p className="rounded-xl bg-[#fff3d1] px-3 py-2 text-center text-sm font-semibold text-[#9A5B00]">
                  {t('onlyPoliceAccuse')} — waiting…
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-3">
                {(mode === 'local' ? players : room?.players || [])
                  .filter((p) =>
                    mode === 'local'
                      ? (p as Player).role !== accuserRole(players)
                      : (p as Room['players'][number]).role !== 'Sipahi' && (p as Room['players'][number]).role !== (room?.players.some((x) => x.role === 'Sipahi') ? 'Sipahi' : 'Police'),
                  )
                  .map((p) => {
                    const id = mode === 'local' ? (p as Player).id : (p as Room['players'][number]).userId
                    const name = mode === 'local' ? (p as Player).name : (p as Room['players'][number]).displayName
                    const canAccuse =
                      mode === 'local' ||
                      room?.players.find((x) => x.role === (room.players.some((p) => p.role === 'Sipahi') ? 'Sipahi' : 'Police'))?.userId === user?.id
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!canAccuse}
                        onClick={() => (mode === 'local' ? accuseLocal(id) : void accuseOnline(id))}
                        className="rounded-[18px] border border-[#d7c4a4] bg-[#fff9ef] p-4 text-left shadow-sm disabled:opacity-50"
                      >
                        <span className="font-display text-lg font-extrabold">{name}</span>
                        <span className="mt-1 block text-xs font-bold tracking-wide text-[#913a22] uppercase">{t('accuseAsChor')}</span>
                      </button>
                    )
                  })}
              </div>
            </section>
          )}

          {phase === 'result' && (
            <section className="space-y-4 pt-2">
              <p className="text-center text-sm font-extrabold text-[#913a22]">
                Round {mode === 'online' ? room?.payload.round ?? 1 : localRound} /{' '}
                {mode === 'online' ? room?.payload.roundsTotal ?? 1 : roundsTotal}
              </p>
              <div className={`rounded-[22px] p-4 text-center ${caught ? 'border border-[#86d5b0] bg-[#e7f8ef]' : 'border border-[#f2b4ad] bg-[#ffe8e5]'}`}>
                <p className="text-xs font-extrabold tracking-[0.14em] uppercase">{caught ? t('caught') : t('escaped')}</p>
                <h2 className="font-display text-3xl font-extrabold tracking-tight">
                  {caught
                    ? roleLabel(lang, mode === 'local' ? accuserRole(players) : room?.players.some((p) => p.role === 'Sipahi') ? 'Sipahi' : 'Police')
                    : roleLabel(lang, 'Chor')}
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(mode === 'local' ? players : room?.players || []).map((p) => {
                  const role = (mode === 'local' ? (p as Player).role : (p as Room['players'][number]).role) as Role
                  const name = mode === 'local' ? (p as Player).name : (p as Room['players'][number]).displayName
                  const id = mode === 'local' ? (p as Player).id : (p as Room['players'][number]).userId
                  const pts = roundAwards[id] ?? roundPoints(role, Boolean(caught))
                  return (
                    <div key={name + role} className="flex flex-col items-center gap-2 rounded-[18px] border border-[#d7c4a4] bg-[#fff9ef] p-3">
                      <PaperChit role={role} open label={name} lang={lang} pointsAwarded={pts} />
                    </div>
                  )
                })}
              </div>
              {mode === 'online' && room?.payload.betweenRounds && user?.id === room.hostId ? (
                <button
                  type="button"
                  onClick={() => void continueOnlineRound()}
                  className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white"
                >
                  Start round {(room.payload.round ?? 1) + 1}
                </button>
              ) : null}
              {mode === 'online' && room?.payload.betweenRounds && user?.id !== room.hostId ? (
                <p className="text-center text-sm font-semibold text-[#594e60]">Waiting for host to start the next round…</p>
              ) : null}
              {mode === 'local' && localRound < roundsTotal ? (
                <button
                  type="button"
                  onClick={continueLocalRound}
                  className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white"
                >
                  Start round {localRound + 1}
                </button>
              ) : null}
              {mode === 'online' && room?.payload.matchComplete && user?.id === room?.hostId ? (
                <button
                  type="button"
                  onClick={() => void rematchOnline()}
                  className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white"
                >
                  Rematch same players
                </button>
              ) : null}
              {mode === 'online' && room?.payload.matchComplete && user?.id !== room?.hostId ? (
                <p className="text-center text-sm font-semibold text-[#594e60]">Waiting for the host to start a rematch with the same players.</p>
              ) : null}
              {(mode === 'local' ? localRound >= roundsTotal : Boolean(room?.payload.matchComplete)) && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('menu')
                    setPhase('lobby')
                    setRoom(null)
                    setPlayers([])
                    setLocalRound(1)
                    socket?.disconnect()
                  }}
                  className="min-h-12 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-[#fff7e9]"
                >
                  {t('playAgain')}
                </button>
              )}
              {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
            </section>
          )}
          {playing ? (
            <div className="pt-3">
              {mode === 'online' && room ? (
                <PlayerReactPanel
                  reacts={(room.payload.reacts || []) as LiveReact[]}
                  onReact={(payload) => void sendOnlineReact(payload)}
                />
              ) : (
                <PlayerReactPanel reacts={localReact.reacts} onReact={localReact.onReact} />
              )}
            </div>
          ) : null}
        </main>

        {coverOn && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#211e37]/92 px-8 text-center text-[#fff7e8]">
            <div>
              <p className="font-display text-3xl font-extrabold tracking-tight">{t('passPhone')}</p>
            </div>
          </div>
        )}
      </div>
    </div>
    </ReactionLangProvider>
  )
}
