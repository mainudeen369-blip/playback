import { useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { api, type Room } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { copyRoomLink, readRoomCode, roomJoinUrl, shareRoomInvite } from '../lib/roomLink'
import { play, unlockAudio } from '../lib/sound'
import { CATALOG } from './catalog'
import GameShell from './GameShell'
import LudoCanvas from './ludo/LudoCanvas'
import { MATCH_MAX_PLAYERS, minPlayersFor } from './matchLimits'
import Dice, { useDiceRoll } from './shared/Dice'
import SnakesCanvas from './snakesLadders/SnakesCanvas'

type Match = Record<string, unknown>

type Props = {
  room: Room
  onExit: () => void
  onSwitchRoom?: (room: Room) => void
}

function token() {
  try {
    return localStorage.getItem('playback.token')
  } catch {
    return null
  }
}

function gameName(id: string) {
  return CATALOG.find((game) => game.id === id)?.name || id
}

function secondsLeft(until?: number | null, now = Date.now()) {
  if (!until) return 0
  return Math.max(0, Math.ceil((until - now) / 1000))
}

function cleanCode(value: string) {
  return readRoomCode(value) || value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

export default function OnlineMatch({ room: initial, onExit, onSwitchRoom }: Props) {
  const { user } = useAuth()
  const [room, setRoom] = useState(initial)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())
  const [guess, setGuess] = useState('')
  const [word, setWord] = useState('')
  const [aim, setAim] = useState(50)
  const [power, setPower] = useState(60)
  const [timing, setTiming] = useState(50)
  const [shareNote, setShareNote] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [showJoin, setShowJoin] = useState(false)
  const diceRoll = useDiceRoll()
  const lastDiceKey = useRef('')
  const match = (room.payload.match || {}) as Match
  const maxPlayers = room.limits?.max || room.maxPlayers || MATCH_MAX_PLAYERS
  const minPlayers = room.limits?.min || minPlayersFor(room.game)
  const me = room.players.find((p) => p.userId === user?.id)
  const playing = room.status === 'playing'
  const finished = room.status === 'finished'
  const myTurn = playing && match.turnId === user?.id && !me?.lost
  const boardFocus = (playing || finished) && (room.game === 'ludo' || room.game === 'snakes-ladders')
  const enoughToStart = room.players.length >= minPlayers
  const turnName = room.players.find((p) => p.userId === match.turnId)?.displayName

  useEffect(() => {
    const face = room.game === 'ludo' ? Number(match.dice) : Number(match.lastRoll)
    const key = `${room.game}-${face}-${String(match.turnId || '')}-${String(match.message || '')}`
    if (!Number.isFinite(face) || face < 1) return
    if (lastDiceKey.current === key) return
    lastDiceKey.current = key
    diceRoll.landOn(face)
  }, [room.game, match.dice, match.lastRoll, match.turnId, match.message, diceRoll])

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(tick)
  }, [])

  useEffect(() => {
    let socket: Socket | null = io(api.base || window.location.origin, {
      transports: ['websocket', 'polling'],
      auth: { token: token() },
    })
    const join = () => socket?.emit('join-room', room.code)
    socket.on('connect', join)
    if (socket.connected) join()
    socket.on('room', (next: Room) => {
      if (next?.code === room.code) setRoom(next)
    })
    const poll = window.setInterval(() => {
      void api.getRoom(room.code).then((res) => setRoom(res.room)).catch(() => {})
    }, 1500)
    return () => {
      socket?.disconnect()
      socket = null
      window.clearInterval(poll)
    }
  }, [room.code])

  async function act(action: Record<string, unknown>) {
    setError('')
    unlockAudio()
    try {
      const res = await api.roomAction(room.code, action)
      setRoom(res.room)
      play('join')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Move failed')
    }
  }

  async function leave() {
    try {
      await api.leaveRoom(room.code)
    } catch {
      /* still exit */
    }
    onExit()
  }

  async function start() {
    setError('')
    try {
      const res = await api.startRoom(room.code)
      setRoom(res.room)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start')
    }
  }

  async function toggleReady() {
    setError('')
    try {
      const res = await api.setReady(room.code, !me?.ready)
      setRoom(res.room)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update ready')
    }
  }

  async function rematch() {
    setError('')
    setBusy(true)
    try {
      const res = await api.rematchRoom(room.code)
      setRoom(res.room)
      play('join')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rematch')
    } finally {
      setBusy(false)
    }
  }

  async function joinAnother(next = joinCode) {
    const cleaned = cleanCode(next)
    if (cleaned.length < 4) {
      setError('Enter the other room code')
      return
    }
    if (cleaned === room.code) {
      setError('You are already in this room')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { room: nextRoom } = await api.joinRoom(cleaned)
      if (room.status === 'lobby' || room.status === 'closed' || finished || room.status === 'result') {
        try {
          await api.leaveRoom(room.code)
        } catch {
          /* already in the new room */
        }
      }
      play('join')
      if (onSwitchRoom) onSwitchRoom(nextRoom)
      else setRoom(nextRoom)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join that room')
    } finally {
      setBusy(false)
    }
  }

  async function createNewRoom() {
    setBusy(true)
    setError('')
    try {
      if (room.status === 'lobby' || room.status === 'closed' || finished || room.status === 'result') {
        try {
          await api.leaveRoom(room.code)
        } catch {
          /* create anyway */
        }
      }
      const { room: nextRoom } = await api.createRoom(1, room.game)
      play('join')
      if (onSwitchRoom) onSwitchRoom(nextRoom)
      else setRoom(nextRoom)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create a new room')
    } finally {
      setBusy(false)
    }
  }

  async function pasteCode() {
    try {
      const text = await navigator.clipboard.readText()
      setJoinCode(cleanCode(text))
    } catch {
      setError('Paste the code into the box')
    }
  }

  const canSwitchRoom = room.status === 'lobby' || room.status === 'closed' || finished || room.status === 'result'

  function joinPanel() {
    if (!canSwitchRoom) return null
    return (
      <div className="rounded-[18px] border border-[#e5d8c5] bg-white p-3">
        <p className="mb-2 text-xs font-bold tracking-wide text-[#594e60] uppercase">Join a different room</p>
        <div className="flex gap-2">
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="ABCD"
            className="min-h-12 flex-1 rounded-[14px] border border-[#cbb896] bg-[#fffaf1] px-3 text-center font-mono text-lg tracking-[0.25em] uppercase"
          />
          <button type="button" disabled={busy || cleanCode(joinCode).length < 4} onClick={() => void joinAnother()} className="min-h-12 rounded-[14px] bg-[#006A61] px-4 text-sm font-extrabold text-white disabled:opacity-50">
            Join
          </button>
        </div>
        <button type="button" onClick={() => void pasteCode()} className="mt-2 min-h-11 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white">
          Paste code or link
        </button>
        <button type="button" disabled={busy} onClick={() => void createNewRoom()} className="mt-2 min-h-11 w-full rounded-[14px] border border-[#cbb896] bg-[#fff9ef] text-sm font-extrabold text-[#211e37] disabled:opacity-50">
          Create a new room
        </button>
      </div>
    )
  }

  const title = gameName(room.game)
  const gracePlayers = room.players.filter((p) => p.graceUntil && !p.lost)

  const board = useMemo(() => {
    if (!playing && !finished) return null
    return <PlayBoard room={room} match={match} myTurn={Boolean(myTurn)} userId={user?.id || ''} act={act} guess={guess} setGuess={setGuess} word={word} setWord={setWord} aim={aim} setAim={setAim} power={power} setPower={setPower} timing={timing} setTiming={setTiming} diceRoll={diceRoll} />
  }, [playing, finished, room, match, myTurn, user?.id, guess, word, aim, power, timing, diceRoll])

  return (
    <GameShell title={title} onExit={() => void leave()} points={user?.points} gameId={room.game} clockOn={playing} finished={finished} score={Number((match.scores as Record<string, number> | undefined)?.[user?.id || ''] || 0)} focus={boardFocus}>
      <section className={`pt-2 ${boardFocus ? 'space-y-3' : 'space-y-4'}`}>
        {boardFocus ? (
          <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[#211e37] px-3 py-2 text-[#fff7e8]">
            <div>
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#ffd27c] uppercase">{title} · online</p>
              <p className="font-display text-xl font-extrabold tracking-[0.18em]">{room.code}</p>
            </div>
            <button type="button" className="min-h-10 rounded-full bg-white/15 px-3 text-xs font-extrabold text-white" onClick={() => {
              void navigator.clipboard.writeText(room.code).then(() => setShareNote('Code copied'))
              window.setTimeout(() => setShareNote(''), 1600)
            }}>Copy code</button>
          </div>
        ) : (
          <div className="rounded-[18px] bg-[#211e37] text-center text-[#fff7e8] p-4">
            <p className="text-xs font-bold tracking-[0.14em] text-[#ffd27c] uppercase">{title} · online</p>
            <p className="font-display text-5xl font-extrabold tracking-[0.2em]">{room.code}</p>
            <p className="mt-2 break-all text-[11px] font-semibold text-[#ffd27c]">{roomJoinUrl(room.code)}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" className="min-h-10 rounded-full bg-[#ffa66e] px-4 text-sm font-extrabold text-[#2b2033]" onClick={() => {
                void shareRoomInvite(room.code).then((how) => {
                  setShareNote(how === 'shared' ? 'Share sheet opened' : 'Join link copied')
                  window.setTimeout(() => setShareNote(''), 2000)
                }).catch(() => { void copyRoomLink(room.code) })
              }}>Share link</button>
              <button type="button" className="min-h-10 rounded-full bg-white/15 px-4 text-sm font-extrabold text-white" onClick={() => {
                void navigator.clipboard.writeText(room.code).then(() => setShareNote('Code copied'))
              }}>Copy code</button>
              <button type="button" className="min-h-10 rounded-full bg-white/15 px-4 text-sm font-extrabold text-white" onClick={() => {
                void navigator.clipboard.writeText(`Join my Playback ${title} room ${room.code}: ${roomJoinUrl(room.code)}`).then(() => setShareNote('Invite copied'))
              }}>Copy invite</button>
            </div>
            {shareNote ? <p className="mt-2 text-xs font-bold text-[#ffd27c]">{shareNote}</p> : null}
          </div>
        )}
        {boardFocus && shareNote ? <p className="text-center text-xs font-bold text-[#9A5B00]">{shareNote}</p> : null}

        {room.status === 'lobby' ? (
          <div className="rounded-[18px] border border-[#f0c48a] bg-[#fff3d1] px-3 py-3">
            <p className="text-sm font-extrabold text-[#9A5B00]">
              {enoughToStart
                ? `${room.players.length} players are in. ${minPlayers} is enough — host can start ${title} now.`
                : `Waiting for ${minPlayers - room.players.length} more player${minPlayers - room.players.length === 1 ? '' : 's'}. ${title} starts with ${minPlayers}.`}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#594e60]">Share the code {room.code}. Friends can join until the host starts. Up to {maxPlayers} players.</p>
          </div>
        ) : playing ? (
          <p className="rounded-[16px] bg-[#fff3d1] px-3 py-2 text-center text-sm font-extrabold text-[#9A5B00]">
            {myTurn ? 'Your turn.' : `${turnName || 'Next player'} is playing.`} {String(match.message || '')}
          </p>
        ) : null}

        {room.status === 'lobby' ? (
          <div className="sticky bottom-0 z-10 space-y-2 rounded-[18px] bg-[#f4e6cf]/95 py-2 md:static md:bg-transparent md:py-0">
            {user?.id === room.hostId ? (
              <button type="button" disabled={!enoughToStart} onClick={() => void start()} className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-base font-extrabold text-white disabled:opacity-50">
                {enoughToStart ? `Start ${title}` : `Need ${minPlayers - room.players.length} more to start`}
              </button>
            ) : (
              <p className="rounded-[14px] bg-white px-3 py-3 text-center text-sm font-extrabold text-[#594e60]">
                {enoughToStart ? 'Enough players are in. Waiting for the host to start.' : `Waiting for ${minPlayers} players, then the host can start.`}
              </p>
            )}
            <button type="button" onClick={() => void toggleReady()} className="min-h-11 w-full rounded-[14px] bg-[#006A61] text-sm font-extrabold text-white">
              {me?.ready ? 'Ready · tap to undo' : 'I am ready'}
            </button>
          </div>
        ) : null}

        {playing || finished ? (
          <div className={`space-y-3 ${boardFocus ? '' : 'rounded-[18px] border border-[#d7c4a4] bg-[#fff9ef] p-4'}`}>
            {boardFocus ? null : <p className="text-sm font-extrabold">{String(match.message || (finished ? 'Match over' : 'Your move'))}</p>}
            {match.winnerId ? <p className="font-display text-2xl font-extrabold">{room.players.find((p) => p.userId === match.winnerId)?.displayName || 'Winner'} wins</p> : null}
            {board}
            {finished ? (
              user?.id === room.hostId ? (
                <button type="button" disabled={busy} onClick={() => void rematch()} className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white disabled:opacity-50">
                  Rematch same players
                </button>
              ) : (
                <p className="text-center text-sm font-semibold text-[#594e60]">Waiting for the host to start a rematch with the same players.</p>
              )
            ) : null}
          </div>
        ) : null}

        <ul className={`grid gap-2 ${boardFocus ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {room.players.map((p) => (
            <li key={p.userId} className={`rounded-xl border px-3 py-2 text-sm font-bold ${playing && p.userId === match.turnId ? 'border-[#f59e0b] bg-[#fff7e0]' : 'border-[#d7c4a4] bg-white'}`}>
              {p.displayName}
              {p.userId === user?.id ? ' (you)' : ''}
              {p.userId === room.hostId ? ' · host' : ''}
              {p.lost ? ` · lost${p.lostReason ? ` (${p.lostReason})` : ''}` : p.graceUntil ? ` · reconnect in ${secondsLeft(p.graceUntil, now)}s` : room.status === 'lobby' ? (p.ready || p.userId === room.hostId ? ' · ready' : ' · joined') : p.connected ? ' · playing' : ' · waiting'}
            </li>
          ))}
          {room.status === 'lobby' && !enoughToStart ? (
            <li className="rounded-xl border border-dashed border-[#d7c4a4] px-3 py-2 text-sm font-semibold text-[#8a7d6c]">Waiting for a friend to join…</li>
          ) : null}
        </ul>

        {gracePlayers.length ? (
          <div className="rounded-[16px] border border-[#f2b4ad] bg-[#ffe8e5] p-3 text-sm font-extrabold text-[#9f1239]" role="status">
            {gracePlayers.map((p) => (
              <p key={p.userId}>{p.displayName} disconnected. {secondsLeft(p.graceUntil, now)}s left to return, or they lose.</p>
            ))}
          </div>
        ) : null}

        {me?.lost ? <p className="rounded-xl bg-[#ffe8e5] px-3 py-2 text-sm font-extrabold text-[#9f1239]">You lost this match{me.lostReason ? ` because you ${me.lostReason === 'leave' ? 'left' : 'lost connection'}` : ''}.</p> : null}

        {room.status === 'closed' ? (
          <p className="rounded-xl bg-[#ffe8e5] px-3 py-2 text-sm font-extrabold text-[#9f1239]">The host left, so this room is closed. Ask them for a new link.</p>
        ) : null}

        {room.status === 'lobby' ? (
          <div className="space-y-2">
            <button type="button" onClick={() => setShowJoin((v) => !v)} className="min-h-11 w-full rounded-[14px] border border-[#cbb896] bg-white text-sm font-extrabold text-[#211e37]">
              {showJoin ? 'Hide join options' : 'Join a different room'}
            </button>
            {showJoin ? joinPanel() : null}
          </div>
        ) : null}

        {canSwitchRoom && room.status !== 'lobby' ? (
          <div className="space-y-2">
            <button type="button" onClick={() => setShowJoin((v) => !v)} className="min-h-11 w-full rounded-[14px] border border-[#cbb896] bg-white text-sm font-extrabold text-[#211e37]">
              {showJoin ? 'Hide join options' : 'Join a different room'}
            </button>
            {showJoin ? joinPanel() : null}
          </div>
        ) : null}

        <button type="button" onClick={() => void leave()} className="min-h-12 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-[#fff7e9]">
          {room.status === 'lobby' || room.status === 'closed' ? 'Leave room' : me?.lost || finished ? 'Back home' : 'Leave and lose'}
        </button>
        {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
      </section>
    </GameShell>
  )
}

function PlayBoard({
  room,
  match,
  myTurn,
  userId,
  act,
  guess,
  setGuess,
  word,
  setWord,
  aim,
  setAim,
  power,
  setPower,
  timing,
  setTiming,
  diceRoll,
}: {
  room: Room
  match: Match
  myTurn: boolean
  userId: string
  act: (action: Record<string, unknown>) => Promise<void>
  guess: string
  setGuess: (v: string) => void
  word: string
  setWord: (v: string) => void
  aim: number
  setAim: (v: number) => void
  power: number
  setPower: (v: number) => void
  timing: number
  setTiming: (v: number) => void
  diceRoll: ReturnType<typeof useDiceRoll>
}) {
  const game = room.game
  const disabled = !myTurn || room.status !== 'playing'
  const names = Object.fromEntries(room.players.map((p) => [p.userId, p.displayName]))

  if (game === 'finger-cricket') {
    const batter = match.batterId === userId
    const bowler = match.bowlerId === userId
    return (
      <div className="space-y-2">
        <p className="text-sm font-semibold">Batter {names[String(match.batterId)]} · Bowler {names[String(match.bowlerId)]}</p>
        <ScoreLine room={room} scores={match.scores as Record<string, number>} />
        <div className="grid grid-cols-6 gap-1.5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <button key={n} type="button" disabled={room.status !== 'playing' || (!batter && !bowler) || Boolean(match.myPick)} onClick={() => void act({ type: 'throw', n })} className="min-h-11 rounded-lg bg-[#fbe5a7] font-extrabold disabled:opacity-40">{n}</button>
          ))}
        </div>
      </div>
    )
  }

  if (game === 'book-cricket') {
    return (
      <div className="space-y-2">
        <ScoreLine room={room} scores={match.scores as Record<string, number>} />
        {match.lastPage ? <p className="text-sm font-bold">Last page {String(match.lastPage)}</p> : null}
        <button type="button" disabled={disabled} onClick={() => void act({ type: 'open' })} className="min-h-12 w-full rounded-[14px] bg-[#9A5B00] text-sm font-extrabold text-white disabled:opacity-40">Open page</button>
      </div>
    )
  }

  if (game === 'dots-boxes') {
    const dots = Number(match.dots || 4)
    const h = (match.h || []) as Array<Array<number | null>>
    const v = (match.v || []) as Array<Array<number | null>>
    return (
      <div className="space-y-2">
        <ScoreLine room={room} scores={match.scores as Record<string, number>} />
        {Array.from({ length: dots }).map((_, r) => (
          <div key={`h-${r}`} className="flex flex-wrap gap-1">
            {Array.from({ length: dots - 1 }).map((__, c) => (
              <button key={`h-${r}-${c}`} type="button" disabled={disabled || h[r]?.[c] != null} onClick={() => void act({ type: 'line', kind: 'h', r, c })} className="min-h-9 min-w-10 rounded bg-[#ffe8cc] text-xs font-extrabold disabled:bg-[#c2410c] disabled:text-white">—</button>
            ))}
          </div>
        ))}
        {Array.from({ length: dots - 1 }).map((_, r) => (
          <div key={`v-${r}`} className="flex flex-wrap gap-1">
            {Array.from({ length: dots }).map((__, c) => (
              <button key={`v-${r}-${c}`} type="button" disabled={disabled || v[r]?.[c] != null} onClick={() => void act({ type: 'line', kind: 'v', r, c })} className="min-h-9 min-w-8 rounded bg-[#e7faf6] text-xs font-extrabold disabled:bg-[#006A61] disabled:text-white">|</button>
            ))}
          </div>
        ))}
      </div>
    )
  }

  if (game === 'sps') {
    return (
      <div className="grid grid-cols-3 gap-2">
        {['stone', 'paper', 'scissors'].map((move) => (
          <button key={move} type="button" disabled={room.status !== 'playing'} onClick={() => void act({ type: 'throw', move })} className="min-h-12 rounded-[14px] bg-[#1D4ED8] text-sm font-extrabold text-white disabled:opacity-40">{move}</button>
        ))}
      </div>
    )
  }

  if (game === 'tic-tac-toe') {
    const size = Number(match.size || 3)
    const cells = (match.board || []) as Array<string | null>
    return (
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {cells.map((cell, i) => (
          <button key={i} type="button" disabled={disabled || Boolean(cell)} onClick={() => void act({ type: 'place', i })} className="min-h-12 rounded-lg bg-white text-lg font-extrabold disabled:opacity-70">{cell || ''}</button>
        ))}
      </div>
    )
  }

  if (game === 'game-21') {
    return (
      <div className="space-y-2">
        <p className="font-display text-3xl font-extrabold">Count {String(match.count ?? 0)}</p>
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => (
            <button key={n} type="button" disabled={disabled} onClick={() => void act({ type: 'add', n })} className="min-h-12 rounded-[14px] bg-[#9A5B00] text-sm font-extrabold text-white disabled:opacity-40">+{n}</button>
          ))}
        </div>
      </div>
    )
  }

  if (game === 'connect-four') {
    const grid = (match.grid || []) as Array<Array<string | null>>
    const cols = Number(match.cols || 7)
    return (
      <div className="space-y-2">
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((_, col) => (
            <button key={col} type="button" disabled={disabled} onClick={() => void act({ type: 'drop', col })} className="min-h-10 rounded bg-[#C2410C] text-xs font-extrabold text-white disabled:opacity-40">{col + 1}</button>
          ))}
        </div>
        {grid.map((row, r) => (
          <div key={r} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {row.map((cell, c) => (
              <div key={c} className="grid min-h-8 place-items-center rounded bg-[#211e37] text-xs font-extrabold text-[#fff7e8]">{cell || ''}</div>
            ))}
          </div>
        ))}
      </div>
    )
  }

  if (game === 'memory') {
    const cards = (match.cards || []) as Array<{ id: number; face: string | null }>
    return (
      <div className="grid grid-cols-4 gap-2">
        {cards.map((card) => (
          <button key={card.id} type="button" disabled={disabled} onClick={() => void act({ type: 'flip', i: card.id })} className="min-h-14 rounded-lg bg-white text-[10px] font-extrabold disabled:opacity-70">{card.face || '?'}</button>
        ))}
      </div>
    )
  }

  if (game === 'hangman') {
    const guessed = (match.guessed || []) as string[]
    return (
      <div className="space-y-2">
        <p className="font-display text-3xl font-extrabold tracking-[0.2em]">{String(match.mask || '')}</p>
        <p className="text-sm font-bold">Wrong {String(match.wrong ?? 0)}/6</p>
        <div className="grid grid-cols-7 gap-1">
          {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => (
            <button key={letter} type="button" disabled={disabled || guessed.includes(letter)} onClick={() => void act({ type: 'letter', letter })} className="min-h-9 rounded bg-white text-xs font-extrabold disabled:opacity-30">{letter}</button>
          ))}
        </div>
      </div>
    )
  }

  if (game === 'snakes-ladders') {
    const pos = (match.pos || {}) as Record<string, number>
    const positions = room.players.map((p) => Number(pos[p.userId] ?? 0))
    return (
      <div className="space-y-3 md:grid md:grid-cols-[minmax(0,1fr)_250px] md:items-start md:gap-5 md:space-y-0">
        <SnakesCanvas positions={positions} roomy />
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 md:block md:space-y-3">
            <div className="min-w-0 flex-1 space-y-1">
              {room.players.map((p) => (
                <p key={p.userId} className={`truncate rounded-xl px-3 py-1.5 text-sm font-extrabold ${match.turnId === p.userId ? 'bg-[#fff3d1] text-[#9A5B00]' : 'bg-white'}`}>
                  {p.displayName}: square {pos[p.userId] ?? 0}
                </p>
              ))}
            </div>
            <div className="flex shrink-0 justify-center [perspective:520px]">
              <Dice value={diceRoll.face} rolling={diceRoll.phase === 'rolling'} landing={diceRoll.phase === 'landing'} />
            </div>
          </div>
          <p className="text-center text-xs font-bold text-[#594e60]">Ladders climb. Snakes slide. Land exactly on 100.</p>
          <button type="button" disabled={disabled} onClick={() => void act({ type: 'roll' })} className="sticky bottom-2 z-10 min-h-12 w-full rounded-[14px] bg-[#15803D] text-sm font-extrabold text-white disabled:opacity-40 md:static">
            {disabled ? 'Wait for your turn' : 'Roll dice'}
          </button>
        </div>
      </div>
    )
  }

  if (game === 'ludo') {
    const tokens = (match.tokens || {}) as Record<string, number[]>
    const boardTokens = room.players.map((p) => (tokens[p.userId] || [-1, -1, -1, -1]).map((pos) => ({ pos })))
    const turn = Math.max(0, room.players.findIndex((p) => p.userId === match.turnId))
    const dice = match.dice == null ? null : Number(match.dice)
    const canPick = (player: number, index: number) => {
      if (!myTurn || dice == null) return false
      if (room.players[player]?.userId !== userId) return false
      const pos = tokens[userId]?.[index]
      if (pos == null || pos === 57) return false
      if (pos === -1) return dice === 6
      return pos + dice <= 57
    }
    return (
      <div className="space-y-3 md:grid md:grid-cols-[minmax(0,1fr)_250px] md:items-start md:gap-5 md:space-y-0">
        <LudoCanvas
          roomy
          tokens={boardTokens}
          turn={turn}
          canPick={canPick}
          onPick={(index) => {
            if (canPick(turn, index)) void act({ type: 'move', index })
          }}
        />
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 md:block md:space-y-3">
            <div className="min-w-0 flex-1 space-y-1">
              {room.players.map((p) => (
                <p key={p.userId} className={`truncate rounded-xl px-3 py-1.5 text-sm font-extrabold ${match.turnId === p.userId ? 'bg-[#fff3d1] text-[#9A5B00]' : 'bg-white'}`}>
                  {p.displayName}: {(tokens[p.userId] || []).filter((pos) => pos === 57).length}/4 home
                </p>
              ))}
            </div>
            <div className="flex shrink-0 justify-center [perspective:520px]">
              <Dice value={diceRoll.face} rolling={diceRoll.phase === 'rolling'} landing={diceRoll.phase === 'landing'} />
            </div>
          </div>
          <p className="text-center text-xs font-bold text-[#594e60]">Roll a 6 to leave the yard. Tap a glowing token, or tap a token button.</p>
          <div className="grid grid-cols-4 gap-2">
            {(tokens[userId] || [-1, -1, -1, -1]).map((pos, index) => (
              <button
                key={index}
                type="button"
                disabled={!canPick(turn, index)}
                onClick={() => void act({ type: 'move', index })}
                className="min-h-12 rounded-[14px] bg-white text-xs font-extrabold disabled:opacity-40"
              >
                Token {index + 1}
                <span className="block font-semibold text-[#594e60]">{pos === -1 ? 'Yard' : pos === 57 ? 'Home' : `Step ${pos}`}</span>
              </button>
            ))}
          </div>
          <button type="button" disabled={disabled || dice != null} onClick={() => void act({ type: 'roll' })} className="sticky bottom-2 z-10 min-h-12 w-full rounded-[14px] bg-[#1D4ED8] text-sm font-extrabold text-white disabled:opacity-40 md:static">
            {dice != null ? `Rolled ${dice}. Tap a token.` : disabled ? 'Wait for your turn' : 'Roll dice'}
          </button>
        </div>
      </div>
    )
  }

  if (game === 'charades') {
    const actor = match.actorId === userId
    return (
      <div className="space-y-2">
        <p className="text-sm font-bold">Actor: {names[String(match.actorId)]}</p>
        {actor ? <p className="font-display text-2xl font-extrabold">{String(match.word || '')}</p> : <p className="text-sm">Mime: {String(match.mime || '')}</p>}
        {actor ? (
          <button type="button" disabled={room.status !== 'playing'} onClick={() => void act({ type: 'skip' })} className="min-h-11 w-full rounded-[14px] bg-[#BE185D] text-sm font-extrabold text-white">Skip word</button>
        ) : (
          <div className="flex gap-2">
            <input value={guess} onChange={(e) => setGuess(e.target.value)} className="min-h-11 flex-1 rounded-[14px] border border-[#cbb896] px-3" placeholder="Guess" />
            <button type="button" onClick={() => { void act({ type: 'guess', text: guess }); setGuess('') }} className="min-h-11 rounded-[14px] bg-[#BE185D] px-4 text-sm font-extrabold text-white">Guess</button>
          </div>
        )}
      </div>
    )
  }

  if (game === 'paper-football') {
    return (
      <div className="space-y-2">
        <label className="block text-sm font-bold">Aim {aim}<input type="range" min={0} max={100} value={aim} onChange={(e) => setAim(Number(e.target.value))} className="w-full" /></label>
        <label className="block text-sm font-bold">Power {power}<input type="range" min={0} max={100} value={power} onChange={(e) => setPower(Number(e.target.value))} className="w-full" /></label>
        <button type="button" disabled={disabled} onClick={() => void act({ type: 'shoot', aim, power })} className="min-h-12 w-full rounded-[14px] bg-[#3F6212] text-sm font-extrabold text-white disabled:opacity-40">Shoot</button>
      </div>
    )
  }

  if (game === 'hopscotch') {
    const square = (match.square || {}) as Record<string, number>
    return (
      <div className="space-y-2">
        <p className="text-sm font-bold">You are on {square[userId] ?? 0}. Next is {(square[userId] ?? 0) + 1}.</p>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <button key={n} type="button" disabled={disabled} onClick={() => void act({ type: 'hop', n })} className="min-h-11 rounded-lg bg-[#fde68a] font-extrabold disabled:opacity-40">{n}</button>
          ))}
        </div>
      </div>
    )
  }

  if (game === 'lagori') {
    return (
      <div className="space-y-2">
        <label className="block text-sm font-bold">Timing {timing}<input type="range" min={0} max={100} value={timing} onChange={(e) => setTiming(Number(e.target.value))} className="w-full" /></label>
        <button type="button" disabled={disabled} onClick={() => void act({ type: 'throw', timing })} className="min-h-12 w-full rounded-[14px] bg-[#C2410C] text-sm font-extrabold text-white disabled:opacity-40">Throw</button>
      </div>
    )
  }

  if (game === 'kho-kho') {
    const seats = (match.seats || []) as string[]
    return (
      <div className="space-y-2">
        <p className="text-sm font-bold">Chaser {names[seats[Number(match.chaserSeat)]]} · Runner {names[seats[Number(match.runnerSeat)]]}</p>
        <div className="grid grid-cols-2 gap-2">
          {seats.map((id, seat) => (
            <button key={id} type="button" disabled={room.status !== 'playing'} onClick={() => void act({ type: 'kho', seat })} className="min-h-11 rounded-lg bg-white text-sm font-extrabold">Kho {names[id]}</button>
          ))}
        </div>
        <button type="button" disabled={room.status !== 'playing'} onClick={() => void act({ type: 'tag' })} className="min-h-12 w-full rounded-[14px] bg-[#3730A3] text-sm font-extrabold text-white">Tag runner</button>
      </div>
    )
  }

  if (game === 'antakshari') {
    return (
      <div className="space-y-2">
        <p className="text-sm font-bold">Last letter: {String(match.last || 'any').toUpperCase()}</p>
        <div className="flex gap-2">
          <input value={word} onChange={(e) => setWord(e.target.value)} className="min-h-11 flex-1 rounded-[14px] border border-[#cbb896] px-3" placeholder="Word" />
          <button type="button" disabled={disabled} onClick={() => { void act({ type: 'word', word }); setWord('') }} className="min-h-11 rounded-[14px] bg-[#A21CAF] px-4 text-sm font-extrabold text-white disabled:opacity-40">Play</button>
        </div>
        <button type="button" disabled={disabled} onClick={() => void act({ type: 'giveup' })} className="min-h-11 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white disabled:opacity-40">Cannot continue</button>
      </div>
    )
  }

  return <p className="text-sm font-semibold">This online board is ready.</p>
}

function ScoreLine({ room, scores }: { room: Room; scores?: Record<string, number> }) {
  if (!scores) return null
  return (
    <p className="text-sm font-bold">
      {room.players.map((p) => `${p.displayName} ${scores[p.userId] ?? 0}`).join(' · ')}
    </p>
  )
}
