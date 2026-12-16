import { useEffect, useMemo, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { api, type Room } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { copyRoomLink, readRoomCode, roomJoinUrl, shareRoomInvite } from '../lib/roomLink'
import { play, unlockAudio } from '../lib/sound'
import { CATALOG } from './catalog'
import GameShell from './GameShell'
import { MATCH_MAX_PLAYERS, minPlayersFor } from './matchLimits'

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
  const match = (room.payload.match || {}) as Match
  const maxPlayers = room.limits?.max || room.maxPlayers || MATCH_MAX_PLAYERS
  const minPlayers = room.limits?.min || minPlayersFor(room.game)
  const me = room.players.find((p) => p.userId === user?.id)
  const playing = room.status === 'playing'
  const finished = room.status === 'finished'
  const myTurn = playing && match.turnId === user?.id && !me?.lost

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
    return <PlayBoard room={room} match={match} myTurn={Boolean(myTurn)} userId={user?.id || ''} act={act} guess={guess} setGuess={setGuess} word={word} setWord={setWord} aim={aim} setAim={setAim} power={power} setPower={setPower} timing={timing} setTiming={setTiming} />
  }, [playing, finished, room, match, myTurn, user?.id, guess, word, aim, power, timing])

  return (
    <GameShell title={title} onExit={() => void leave()} points={user?.points} gameId={room.game} clockOn={playing} finished={finished} score={Number((match.scores as Record<string, number> | undefined)?.[user?.id || ''] || 0)}>
      <section className="space-y-4 pt-2">
        <div className="rounded-[18px] bg-[#211e37] p-4 text-center text-[#fff7e8]">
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

        <ul className="space-y-2">
          {room.players.map((p) => (
            <li key={p.userId} className="rounded-xl border border-[#d7c4a4] bg-white px-3 py-2 text-sm font-bold">
              {p.displayName}
              {p.userId === user?.id ? ' (you)' : ''}
              {p.userId === room.hostId ? ' · host' : ''}
              {p.lost ? ` · lost${p.lostReason ? ` (${p.lostReason})` : ''}` : p.graceUntil ? ` · reconnect in ${secondsLeft(p.graceUntil, now)}s` : room.status === 'lobby' ? (p.ready || p.userId === room.hostId ? ' · ready' : ' · not ready') : p.connected ? ' · connected' : ' · waiting'}
            </li>
          ))}
          {room.status === 'lobby'
            ? Array.from({ length: Math.max(0, maxPlayers - room.players.length) }).map((_, i) => (
                <li key={`empty-${i}`} className="rounded-xl border border-dashed border-[#d7c4a4] px-3 py-2 text-sm font-semibold text-[#8a7d6c]">Empty seat</li>
              ))
            : null}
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
          <div className="space-y-3">
            <p className="text-sm font-semibold text-[#594e60]">
              {room.players.length}/{maxPlayers} players. The link stays open until the host starts or leaves. Host taps Start game when {minPlayers} to {maxPlayers} friends are in.
            </p>
            {user?.id === room.hostId ? (
              <button type="button" disabled={room.players.length < minPlayers} onClick={() => void start()} className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white disabled:opacity-50">
                {room.players.length >= minPlayers ? 'Start game' : `Need ${minPlayers - room.players.length} more`}
              </button>
            ) : (
              <p className="text-center text-sm font-semibold text-[#594e60]">Waiting for the host to start.</p>
            )}
            <button type="button" onClick={() => void toggleReady()} className="min-h-12 w-full rounded-[14px] bg-[#006A61] text-sm font-extrabold text-white">
              {me?.ready ? 'Ready · tap to undo' : 'I am ready'}
            </button>
            {joinPanel()}
          </div>
        ) : null}

        {canSwitchRoom && room.status !== 'lobby' ? joinPanel() : null}

        {playing || finished ? (
          <div className="space-y-3 rounded-[18px] border border-[#d7c4a4] bg-[#fff9ef] p-4">
            <p className="text-sm font-extrabold">{String(match.message || (finished ? 'Match over' : 'Your move'))}</p>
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
    return (
      <div className="space-y-2">
        {room.players.map((p) => <p key={p.userId} className="text-sm font-bold">{p.displayName}: {pos[p.userId] ?? 0}</p>)}
        {match.lastRoll ? <p className="text-sm font-extrabold">Last roll {String(match.lastRoll)}</p> : null}
        <button type="button" disabled={disabled} onClick={() => void act({ type: 'roll' })} className="min-h-12 w-full rounded-[14px] bg-[#15803D] text-sm font-extrabold text-white disabled:opacity-40">Roll</button>
      </div>
    )
  }

  if (game === 'ludo') {
    const tokens = (match.tokens || {}) as Record<string, number[]>
    const mine = tokens[userId] || []
    return (
      <div className="space-y-2">
        {room.players.map((p) => <p key={p.userId} className="text-sm font-bold">{p.displayName}: {(tokens[p.userId] || []).join(', ')}</p>)}
        <button type="button" disabled={disabled || match.dice != null} onClick={() => void act({ type: 'roll' })} className="min-h-12 w-full rounded-[14px] bg-[#1D4ED8] text-sm font-extrabold text-white disabled:opacity-40">Roll{match.dice != null ? ` · ${String(match.dice)}` : ''}</button>
        <div className="grid grid-cols-4 gap-2">
          {mine.map((pos, index) => (
            <button key={index} type="button" disabled={!myTurn || match.dice == null} onClick={() => void act({ type: 'move', index })} className="min-h-12 rounded-[14px] bg-white text-sm font-extrabold disabled:opacity-40">T{index + 1} · {pos}</button>
          ))}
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
