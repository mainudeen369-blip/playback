import { useState } from 'react'
import { api, type Room } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { readRoomCode } from '../lib/roomLink'
import { CATALOG } from './catalog'
import GameShell from './GameShell'
import { MATCH_MAX_PLAYERS, minPlayersFor } from './matchLimits'
import { play, unlockAudio } from '../lib/sound'
import { useLanguage } from '../i18n/LanguageContext'
import MemeLangPicker from '../components/MemeLangPicker'
import type { Lang } from '../i18n/translations'

type Props = {
  game: string
  onExit: () => void
  onEnterRoom: (room: Room) => void
}

function cleanCode(value: string) {
  return readRoomCode(value) || value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

export default function OnlineSetup({ game, onExit, onEnterRoom }: Props) {
  const { user } = useAuth()
  const { lang } = useLanguage()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [memeLang, setMemeLang] = useState<Lang>(lang)
  const title = CATALOG.find((item) => item.id === game)?.name || 'Online'
  const minPlayers = minPlayersFor(game)

  async function createRoom() {
    setBusy(true)
    setError('')
    unlockAudio()
    try {
      const { room } = await api.createRoom(1, game, memeLang)
      play('join')
      onEnterRoom(room)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create room')
    } finally {
      setBusy(false)
    }
  }

  async function joinRoom(next = code) {
    const cleaned = cleanCode(next)
    if (cleaned.length < 4) {
      setError('Enter the room code from your friend')
      return
    }
    setBusy(true)
    setError('')
    unlockAudio()
    try {
      const { room } = await api.joinRoom(cleaned)
      play('join')
      onEnterRoom(room)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join that room')
    } finally {
      setBusy(false)
    }
  }

  async function pasteCode() {
    try {
      const text = await navigator.clipboard.readText()
      const cleaned = cleanCode(text)
      setCode(cleaned)
      if (cleaned.length >= 4) setError('')
    } catch {
      setError('Paste the code into the box')
    }
  }

  return (
    <GameShell title={title} onExit={onExit} points={user?.points}>
      <section className="space-y-4 pt-2">
        <div className="rounded-[22px] border border-[#d7c4a4] bg-[#fff9ef] p-4 shadow-sm">
          <p className="font-display text-2xl font-extrabold">Play online</p>
          <p className="mt-1 text-sm text-[#594e60]">
            Create a {title} room and share the code, or type a friend’s code to join their room. {minPlayers === 2 ? 'Two players is enough to start.' : `Need ${minPlayers} players to start.`} Up to {MATCH_MAX_PLAYERS} can join.
          </p>
        </div>

        <MemeLangPicker value={memeLang} onChange={setMemeLang} disabled={busy} />

        <button
          type="button"
          disabled={busy}
          onClick={() => void createRoom()}
          className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white disabled:opacity-50"
        >
          Create room
        </button>

        <div className="rounded-[18px] border border-[#e5d8c5] bg-white p-3">
          <p className="mb-2 text-xs font-bold tracking-wide text-[#594e60] uppercase">Join with a code</p>
          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABCD"
              className="min-h-12 flex-1 rounded-[14px] border border-[#cbb896] bg-[#fffaf1] px-3 text-center font-mono text-lg tracking-[0.25em] uppercase"
            />
            <button
              type="button"
              disabled={busy || code.length < 4}
              onClick={() => void joinRoom()}
              className="min-h-12 rounded-[14px] bg-[#006A61] px-4 text-sm font-extrabold text-white disabled:opacity-50"
            >
              Join
            </button>
          </div>
          <button type="button" onClick={() => void pasteCode()} className="mt-2 min-h-11 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white">
            Paste code or link
          </button>
        </div>

        {error ? <p className="text-sm font-semibold text-[#b91c1c]">{error}</p> : null}
      </section>
    </GameShell>
  )
}
