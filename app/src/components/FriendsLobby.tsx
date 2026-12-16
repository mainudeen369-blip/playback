import { useEffect, useState } from 'react'
import { api, type Room } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import GameShell from '../games/GameShell'
import { play, unlockAudio } from '../lib/sound'

type Props = {
  onExit: () => void
  /** Called as soon as a room is created or joined — enters Raja Rani lobby */
  onEnterRajaRani: (room: Room) => void
  initialMode?: 'menu' | 'create' | 'join'
  initialCode?: string
}

export default function FriendsLobby({ onExit, onEnterRajaRani, initialMode = 'menu', initialCode = '' }: Props) {
  const { user } = useAuth()
  const [joinCode, setJoinCode] = useState(initialCode)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(
    initialMode === 'create' || (initialMode === 'join' && initialCode.trim().length >= 4),
  )
  const [status, setStatus] = useState(
    initialMode === 'create'
      ? 'Creating your room…'
      : initialMode === 'join' && initialCode.trim().length >= 4
        ? 'Joining room…'
        : '',
  )

  useEffect(() => {
    if (initialMode === 'create') void createAndEnter()
    else if (initialMode === 'join' && initialCode.trim().length >= 4) void joinAndEnter(initialCode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function createAndEnter() {
    setBusy(true)
    setError('')
    setStatus('Creating your room…')
    try {
      const { room } = await api.createRoom()
      play('join')
      setStatus(`Room ${room.code} ready — entering…`)
      onEnterRajaRani(room)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create room')
      setStatus('')
    } finally {
      setBusy(false)
    }
  }

  async function joinAndEnter(code = joinCode) {
    const cleaned = code.trim().toUpperCase()
    if (cleaned.length < 4) {
      setError('Enter the 4-character room code')
      return
    }
    setBusy(true)
    setError('')
    setStatus('Joining room…')
    try {
      const { room } = await api.joinRoom(cleaned)
      unlockAudio()
      play('join')
      setStatus(`Joined ${room.code} — entering…`)
      onEnterRajaRani(room)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join')
      setStatus('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <GameShell title="Friends" onExit={onExit} points={user?.points}>
      <section className="space-y-4 pt-2">
        <div className="rounded-[22px] border border-[#d7c4a4] bg-[#fff9ef] p-4 shadow-sm">
          <p className="font-display text-2xl font-extrabold">Play with friends</p>
          <p className="mt-1 text-sm text-[#594e60]">
            Create a room, sit as a player, share the code, then start when 4 to 6 friends are in.
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm font-semibold text-[#594e60]">
            <li>Create or join</li>
            <li>Host plays too and waits for 4 to 6 players</li>
            <li>Host taps Start game</li>
          </ol>
        </div>

        {busy ? (
          <div className="rounded-[18px] bg-[#211e37] p-5 text-center text-[#fff7e8]">
            <p className="font-display text-xl font-extrabold">{status || 'Working…'}</p>
            <p className="mt-2 text-sm text-[#d8cfc0]">You will enter the room lobby automatically.</p>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void createAndEnter()}
              className="min-h-12 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-[#fff7e9]"
            >
              Create room & enter
            </button>

            <div className="rounded-[18px] border border-[#e5d8c5] bg-white p-3">
              <p className="mb-2 text-xs font-bold tracking-wide text-[#594e60] uppercase">Have a code?</p>
              <div className="flex gap-2">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                  placeholder="ABCD"
                  maxLength={6}
                  className="min-h-12 flex-1 rounded-[14px] border border-[#cbb896] bg-[#fffaf1] px-3 text-center font-mono text-lg tracking-[0.25em] uppercase"
                />
                <button
                  type="button"
                  disabled={joinCode.length < 4}
                  onClick={() => void joinAndEnter()}
                  className="min-h-12 rounded-[14px] bg-[#006A61] px-4 text-sm font-extrabold text-white disabled:opacity-50"
                >
                  Join & enter
                </button>
              </div>
            </div>
          </>
        )}

        {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
      </section>
    </GameShell>
  )
}
