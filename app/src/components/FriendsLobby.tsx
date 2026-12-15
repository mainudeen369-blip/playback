import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { api, type Room } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import GameShell from '../games/GameShell'

type Props = {
  onExit: () => void
  onEnterRajaRani: (room: Room) => void
  initialMode?: 'menu' | 'create' | 'join'
  initialCode?: string
}

export default function FriendsLobby({ onExit, onEnterRajaRani, initialMode = 'menu', initialCode = '' }: Props) {
  const { user } = useAuth()
  const [mode, setMode] = useState<'menu' | 'room'>(initialMode === 'menu' ? 'menu' : 'room')
  const [room, setRoom] = useState<Room | null>(null)
  const [joinCode, setJoinCode] = useState(initialCode)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (initialMode === 'create') void create()
    if (initialMode === 'join' && initialCode) void join(initialCode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!room?.code) return
    const s = io(api.base || window.location.origin, { transports: ['websocket', 'polling'] })
    s.emit('join-room', room.code)
    s.on('room', (next: Room) => setRoom(next))
    const poll = window.setInterval(() => {
      void api.getRoom(room.code).then((res) => setRoom(res.room)).catch(() => {})
    }, 2500)
    return () => {
      s.disconnect()
      window.clearInterval(poll)
    }
  }, [room?.code])

  async function create() {
    setBusy(true)
    setError('')
    try {
      const { room: next } = await api.createRoom()
      setRoom(next)
      setMode('room')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create room')
    } finally {
      setBusy(false)
    }
  }

  async function join(code = joinCode) {
    setBusy(true)
    setError('')
    try {
      const { room: next } = await api.joinRoom(code.trim().toUpperCase())
      setRoom(next)
      setMode('room')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join')
    } finally {
      setBusy(false)
    }
  }

  async function copyCode() {
    if (!room) return
    try {
      await navigator.clipboard.writeText(room.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setError('Copy failed — share the code manually')
    }
  }

  async function refresh() {
    if (!room) return
    try {
      const { room: next } = await api.getRoom(room.code)
      setRoom(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refresh failed')
    }
  }

  return (
    <GameShell title="Friends" onExit={onExit} points={user?.points}>
      <section className="space-y-4 pt-2">
        {mode === 'menu' && (
          <>
            <div className="rounded-[22px] border border-[#d7c4a4] bg-[#fff9ef] p-4 shadow-sm">
              <p className="font-display text-2xl font-extrabold">Round up the gang</p>
              <p className="mt-1 text-sm text-[#594e60]">
                Create a room, share the 4-letter code, wait for friends, then play Raja Rani online.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void create()}
              className="min-h-12 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-[#fff7e9] disabled:opacity-60"
            >
              {busy ? 'Creating…' : 'Create room'}
            </button>
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                placeholder="ROOM CODE"
                className="min-h-12 flex-1 rounded-[14px] border border-[#cbb896] bg-white px-3 text-center font-mono text-lg tracking-[0.2em] uppercase"
              />
              <button
                type="button"
                disabled={busy || joinCode.length < 4}
                onClick={() => void join()}
                className="min-h-12 rounded-[14px] bg-[#006A61] px-4 text-sm font-extrabold text-white disabled:opacity-60"
              >
                Join
              </button>
            </div>
            {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
          </>
        )}

        {mode === 'room' && room && (
          <>
            <div className="rounded-[20px] bg-[#211e37] p-5 text-center text-[#fff7e8] shadow-lg">
              <p className="text-xs font-bold tracking-[0.16em] text-[#ffd27c] uppercase">Share this code</p>
              <p className="mt-1 font-display text-5xl font-extrabold tracking-[0.22em]">{room.code}</p>
              <div className="mt-3 flex justify-center gap-2">
                <button type="button" onClick={() => void copyCode()} className="min-h-10 rounded-full bg-[#ffa66e] px-4 text-sm font-extrabold text-[#2b2033]">
                  {copied ? 'Copied!' : 'Copy code'}
                </button>
                <button type="button" onClick={() => void refresh()} className="min-h-10 rounded-full bg-white/10 px-4 text-sm font-extrabold text-white">
                  Refresh
                </button>
              </div>
              <p className="mt-3 text-sm text-[#d8cfc0]">Friends open Playback → Friends → Join with this code.</p>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-display text-xl font-extrabold">Players ({room.players.length}/4)</h2>
                <span className="text-xs font-bold text-[#594e60]">{room.players.length < 4 ? 'Waiting…' : 'Ready'}</span>
              </div>
              <ul className="space-y-2">
                {room.players.map((p, i) => (
                  <li key={p.userId} className="flex items-center justify-between rounded-xl border border-[#d7c4a4] bg-white px-3 py-2.5 text-sm font-bold">
                    <span>
                      {i + 1}. {p.displayName}
                      {p.userId === user?.id ? ' (you)' : ''}
                    </span>
                    {p.userId === room.hostId ? (
                      <span className="rounded-full bg-[#ffddc3] px-2 py-0.5 text-[11px] font-extrabold text-[#85371f]">Host</span>
                    ) : null}
                  </li>
                ))}
                {Array.from({ length: Math.max(0, 4 - room.players.length) }).map((_, i) => (
                  <li key={`empty-${i}`} className="rounded-xl border border-dashed border-[#d7c4a4] bg-[#fff9ef]/60 px-3 py-2.5 text-sm font-semibold text-[#8a7d6c]">
                    Empty seat
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onEnterRajaRani(room)}
              className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white"
            >
              Continue to Raja Rani
            </button>
            <p className="text-center text-xs font-semibold text-[#594e60]">
              Host starts the game inside Raja Rani when all 4 have joined.
            </p>
            {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
          </>
        )}
      </section>
    </GameShell>
  )
}
