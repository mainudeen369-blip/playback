import { useEffect, useState } from 'react'
import { api, type Room } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { CATALOG } from '../games/catalog'
import GameShell from '../games/GameShell'
import { MATCH_MAX_PLAYERS, minPlayersFor } from '../games/matchLimits'
import { readRoomCode } from '../lib/roomLink'
import { play, unlockAudio } from '../lib/sound'
import { useLanguage } from '../i18n/LanguageContext'
import MemeLangPicker from './MemeLangPicker'
import type { Lang } from '../i18n/translations'

type Props = {
  onExit: () => void
  onEnterRoom: (room: Room) => void
  initialMode?: 'menu' | 'create' | 'join'
  initialCode?: string
  initialGame?: string
}

export default function FriendsLobby({
  onExit,
  onEnterRoom,
  initialMode = 'menu',
  initialCode = '',
  initialGame = 'raja-rani',
}: Props) {
  const { user } = useAuth()
  const { lang } = useLanguage()
  const [joinCode, setJoinCode] = useState(initialCode)
  const [game, setGame] = useState(initialGame)
  const [memeLang, setMemeLang] = useState<Lang>(lang)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(initialMode === 'join' && initialCode.trim().length >= 4)
  const [status, setStatus] = useState(
    initialMode === 'join' && initialCode.trim().length >= 4 ? 'Joining room…' : '',
  )
  const minPlayers = minPlayersFor(game)

  useEffect(() => {
    if (initialMode === 'join' && initialCode.trim().length >= 4) void joinAndEnter(initialCode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function createAndEnter(nextGame = game) {
    setBusy(true)
    setError('')
    setStatus('Creating your room…')
    try {
      const { room } = await api.createRoom(1, nextGame, memeLang)
      play('join')
      setStatus(`Room ${room.code} ready — entering…`)
      onEnterRoom(room)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create room')
      setStatus('')
    } finally {
      setBusy(false)
    }
  }

  async function joinAndEnter(code = joinCode) {
    const cleaned = readRoomCode(code)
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
      onEnterRoom(room)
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
            Pick any game, create a room, and share the link. Friends can join until the host starts or leaves. Start with {minPlayers} to {MATCH_MAX_PLAYERS} players.
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm font-semibold text-[#594e60]">
            <li>Choose a game and create or join</li>
            <li>Host plays too and waits for friends</li>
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
            <label className="block text-sm font-extrabold">
              Game
              <select
                value={game}
                onChange={(e) => setGame(e.target.value)}
                className="mt-1 min-h-12 w-full rounded-[14px] border border-[#cbb896] bg-white px-3 text-sm font-bold"
              >
                {CATALOG.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>

            <MemeLangPicker value={memeLang} onChange={setMemeLang} disabled={busy} />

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
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABCD"
                  className="min-h-12 flex-1 rounded-[14px] border border-[#cbb896] bg-[#fffaf1] px-3 text-center font-mono text-lg tracking-[0.25em] uppercase"
                />
                <button
                  type="button"
                  disabled={readRoomCode(joinCode).length < 4}
                  onClick={() => void joinAndEnter()}
                  className="min-h-12 rounded-[14px] bg-[#006A61] px-4 text-sm font-extrabold text-white disabled:opacity-50"
                >
                  Join & enter
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.readText().then((text) => setJoinCode(readRoomCode(text))).catch(() => setError('Paste the code into the box'))
                }}
                className="mt-2 min-h-11 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white"
              >
                Paste code or link
              </button>
            </div>
          </>
        )}

        {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
      </section>
    </GameShell>
  )
}
