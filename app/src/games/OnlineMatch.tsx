import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { api, type Room } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { copyRoomLink, readRoomCode, roomJoinUrl, shareRoomInvite } from '../lib/roomLink'
import { useLanguage } from '../i18n/LanguageContext'
import { isTurnVoiceOff, play, setTurnVoiceOff, speak, stopSpeech, unlockAudio } from '../lib/sound'
import { CATALOG } from './catalog'
import GameShell from './GameShell'
import PlayerReactPanel, { type LiveReact } from '../components/PlayerReact'
import MemeLangPicker from '../components/MemeLangPicker'
import { ReactionLangProvider } from '../reactions/ReactionLangContext'
import { isMemeLang, memePackLabel } from '../reactions/memeLang'
import type { Lang } from '../i18n/translations'
import WinnerCelebration from '../components/WinnerCelebration'
import type { ReactionFx } from '../reactions/types'
import LudoTable from './ludo/LudoTable'
import useShownLudoTokens from './ludo/useShownLudoTokens'
import { MATCH_MAX_PLAYERS, minPlayersFor } from './matchLimits'
import Dice, { useDiceRoll } from './shared/Dice'
import SnakesTable from './snakesLadders/SnakesTable'
import { DICE_STRIP_H } from './shared/fitBoard'
import { WALK_DELAY_MS } from './snakesLadders/path'
import useShownSnakes from './snakesLadders/useShownSnakes'

type Match = Record<string, unknown>

type Props = {
  room: Room
  onExit: () => void
  onSwitchRoom?: (room: Room) => void
}

let lastCutAt = 0

function playCutSound() {
  const now = Date.now()
  if (now - lastCutAt < 500) return
  lastCutAt = now
  play('capture')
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
  const { lang, t } = useLanguage()
  const [room, setRoom] = useState(initial)
  const skew = useRef(initial.serverNow ? initial.serverNow - Date.now() : 0)
  const actBusy = useRef(false)
  const lastReactAt = useRef(0)
  const lastSeq = useRef<number | null>(null)
  const autoKey = useRef('')
  const [turnAlert, setTurnAlert] = useState('')
  const [turnVoiceOff, setTurnVoiceOffState] = useState(() => isTurnVoiceOff())
  const wasMyTurn = useRef(false)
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
  const lastLudoTokens = useRef('')
  const match = (room.payload.match || {}) as Match
  const maxPlayers = room.limits?.max || room.maxPlayers || MATCH_MAX_PLAYERS
  const minPlayers = room.limits?.min || minPlayersFor(room.game)
  const me = room.players.find((p) => p.userId === user?.id)
  const playing = room.status === 'playing'
  const finished = room.status === 'finished'
  const myTurn = playing && match.turnId === user?.id && !me?.lost
  const boardFocus = (playing || finished) && (room.game === 'ludo' || room.game === 'snakes-ladders')
  const ludoFit = (playing || finished) && room.game === 'ludo'
  const snakesFit = (playing || finished) && room.game === 'snakes-ladders'
  const boardFit = ludoFit || snakesFit
  const [snakesWalkAt, setSnakesWalkAt] = useState(0)
  const snakesLandSeq = useRef<number | null>(null)
  const lastTurnId = useRef<string | null>(null)
  const lastRollerId = useRef<string | null>(null)
  const seenRollSeq = useRef<number | null>(null)
  const enoughToStart = room.players.length >= minPlayers
  const turnName = room.players.find((p) => p.userId === match.turnId)?.displayName

  // Every server roll bumps rollSeq, so the dice animates once per roll, even when the same number repeats.
  const rollSeq = Number(match.rollSeq || 0)
  if (seenRollSeq.current == null) seenRollSeq.current = rollSeq
  else if (rollSeq !== seenRollSeq.current) {
    lastRollerId.current = lastTurnId.current || String(match.turnId || '')
    seenRollSeq.current = rollSeq
  }
  lastTurnId.current = String(match.turnId || '')
  const rollerName = room.players.find((p) => p.userId === lastRollerId.current)?.displayName || turnName
  const snakesCanWalk =
    room.game !== 'snakes-ladders' ||
    ((lastSeq.current == null || rollSeq === lastSeq.current) && diceRoll.phase === 'idle' && now >= snakesWalkAt)
  const rolledFace = room.game === 'ludo' ? Number(match.lastDice) : Number(match.lastRoll)
  useEffect(() => {
    if (room.game !== 'ludo' && room.game !== 'snakes-ladders') return
    if (lastSeq.current == null || rollSeq < lastSeq.current) {
      lastSeq.current = rollSeq
      if (Number.isFinite(rolledFace) && rolledFace >= 1) diceRoll.show(rolledFace)
      return
    }
    if (rollSeq === lastSeq.current) return
    lastSeq.current = rollSeq
    if (!Number.isFinite(rolledFace) || rolledFace < 1) {
      diceRoll.cancel()
      return
    }
    diceRoll.landOn(rolledFace)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.game, rollSeq, rolledFace])

  useEffect(() => {
    if (room.game !== 'snakes-ladders') {
      snakesLandSeq.current = null
      setSnakesWalkAt(0)
      return
    }
    if (diceRoll.phase !== 'idle') {
      setSnakesWalkAt(Number.POSITIVE_INFINITY)
      return
    }
    if (snakesLandSeq.current == null) {
      snakesLandSeq.current = rollSeq
      setSnakesWalkAt(0)
      return
    }
    if (snakesLandSeq.current !== rollSeq) snakesLandSeq.current = rollSeq
    setSnakesWalkAt((prev) => (prev === Number.POSITIVE_INFINITY ? Date.now() + WALK_DELAY_MS : prev))
  }, [room.game, diceRoll.phase, rollSeq])

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now() + skew.current), 250)
    return () => window.clearInterval(tick)
  }, [])

  useEffect(() => {
    if (!error) return
    const timer = window.setTimeout(() => setError(''), 4000)
    return () => window.clearTimeout(timer)
  }, [error])

  const applyRoom = useCallback((next: Room) => {
    if (next.serverNow) skew.current = next.serverNow - Date.now()
    setRoom((prev) => (prev.code === next.code && next.rev != null && prev.rev != null && next.rev < prev.rev ? prev : next))
  }, [])

  // Only one legal coin to move: play it for the player after a short beat.
  const myTokensKey = user?.id ? JSON.stringify((match.tokens as Record<string, number[]> | undefined)?.[user.id] ?? null) : ''
  useEffect(() => {
    if (room.game !== 'ludo' || !myTurn || !user?.id || match.dice == null || diceRoll.phase !== 'idle') return
    const dice = Number(match.dice)
    const mine = (match.tokens as Record<string, number[]> | undefined)?.[user.id]
    if (!mine) return
    const seen = new Set<number>()
    const options: number[] = []
    mine.forEach((pos, index) => {
      const ok = pos === 57 ? false : pos === -1 ? dice === 6 : pos + dice <= 57
      if (ok && !seen.has(pos)) {
        seen.add(pos)
        options.push(index)
      }
    })
    if (options.length !== 1) return
    const key = `${room.code}-${rollSeq}-${options[0]}`
    const timer = window.setTimeout(() => {
      if (autoKey.current === key) return
      autoKey.current = key
      void act({ type: 'move', index: options[0] })
    }, 1100)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.game, room.code, myTurn, match.dice, rollSeq, myTokensKey, user?.id, diceRoll.phase])

  useEffect(() => {
    if (room.game !== 'ludo' || room.status !== 'playing') {
      lastLudoTokens.current = ''
      return
    }
    const tokens = (match.tokens || {}) as Record<string, number[]>
    const key = JSON.stringify(tokens)
    const prev = lastLudoTokens.current
    lastLudoTokens.current = key
    if (!prev || prev === key) return
    const before = JSON.parse(prev) as Record<string, number[]>
    const cut = Object.keys(tokens).some((id) =>
      (tokens[id] || []).some((pos, index) => pos === -1 && Number(before[id]?.[index]) >= 0),
    )
    if (cut) playCutSound()
  }, [room.game, room.status, match.tokens, match.captured])

  useEffect(() => {
    if (room.game !== 'ludo' || !playing) {
      wasMyTurn.current = false
      setTurnAlert('')
      return
    }
    if (!myTurn) {
      wasMyTurn.current = false
      setTurnAlert('')
      return
    }
    const who = user?.displayName || 'You'
    const dice = match.dice == null ? null : Number(match.dice)
    const words = dice === 6 ? t('playPlease') : `${who}, ${t('yourTurn')}`
    setTurnAlert(words)
    if (!wasMyTurn.current) {
      play('join')
      if (!turnVoiceOff) speak(dice === 6 ? `${who}, ${t('playPlease')}` : words, lang)
    }
    wasMyTurn.current = true
  }, [room.game, playing, myTurn, lang, t, turnVoiceOff, user?.displayName, match.dice])

  function muteTurnVoice() {
    setTurnVoiceOff(true)
    setTurnVoiceOffState(true)
    stopSpeech()
  }

  useEffect(() => {
    let socket: Socket | null = io(api.base || window.location.origin, {
      transports: ['websocket', 'polling'],
      auth: { token: token() },
    })
    const join = () => socket?.emit('join-room', room.code)
    socket.on('connect', join)
    if (socket.connected) join()
    socket.on('room', (next: Room) => {
      if (next?.code === room.code) applyRoom(next)
    })
    const poll = window.setInterval(() => {
      void api.getRoom(room.code).then((res) => applyRoom(res.room)).catch(() => {})
    }, 1500)
    return () => {
      socket?.disconnect()
      socket = null
      window.clearInterval(poll)
    }
  }, [room.code, applyRoom])

  async function act(action: Record<string, unknown>) {
    const isRoll = action.type === 'roll'
    if (actBusy.current && (room.game === 'ludo' || room.game === 'snakes-ladders')) return
    actBusy.current = true
    setError('')
    unlockAudio()
    const before = Number(match.rollSeq || 0)
    const timeout = new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error('Slow connection. Please try again.')), 12000)
    })
    try {
      const res = await Promise.race([api.roomAction(room.code, action), timeout])
      applyRoom(res.room)
      const nextMatch = (res.room.payload.match || {}) as Match
      if (isRoll && Number(nextMatch.rollSeq || 0) === before) {
        diceRoll.cancel()
        setSnakesWalkAt(0)
      }
      if (res.room.game === 'ludo' && nextMatch.captured && !isRoll) playCutSound()
      else if (!isRoll) play('join')
    } catch (err) {
      if (isRoll) {
        diceRoll.cancel()
        setSnakesWalkAt(0)
      }
      setError(err instanceof Error ? err.message : 'Move failed')
      // Pull the latest state so the board matches the server after a rejected move.
      void api.getRoom(room.code).then((res) => applyRoom(res.room)).catch(() => {})
    } finally {
      actBusy.current = false
    }
  }

  function rollDice() {
    if (actBusy.current) return
    diceRoll.begin()
    void act({ type: 'roll' })
  }

  async function sendReact(payload: { emoji?: string; clipId?: string }) {
    if (Date.now() - lastReactAt.current < 700) return
    lastReactAt.current = Date.now()
    try {
      const res = await api.roomAction(room.code, { type: 'react', ...payload })
      applyRoom(res.room)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reaction failed')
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
      const { room: nextRoom } = await api.createRoom(1, room.game, room.payload.memeLang || lang)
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
  const celebrated = useRef(false)

  useEffect(() => {
    if (!finished) {
      celebrated.current = false
      return
    }
    if (celebrated.current) return
    celebrated.current = true
    play('win')
  }, [finished, room.code])

  const board = useMemo(() => {
    if (!playing && !finished) return null
    return <PlayBoard room={room} match={match} myTurn={Boolean(myTurn)} userId={user?.id || ''} act={act} rollDice={rollDice} guess={guess} setGuess={setGuess} word={word} setWord={setWord} aim={aim} setAim={setAim} power={power} setPower={setPower} timing={timing} setTiming={setTiming} diceRoll={diceRoll} turnAlert={turnAlert} now={now} turnVoiceOff={turnVoiceOff} onMuteVoice={muteTurnVoice} muteLabel={t('turnOffVoice')} voiceOffLabel={t('voiceOff')} playPleaseLabel={t('playPlease')} snakesCanWalk={snakesCanWalk} rollerName={rollerName} celebration={finished && (room.game === 'ludo' || room.game === 'snakes-ladders') ? {
      title: t('congrats'),
      detail: `${room.players.find((p) => p.userId === match.winnerId)?.displayName || 'Winner'} wins ${gameName(room.game)}`,
      actionLabel: user?.id === room.hostId ? t('rematchSame') : undefined,
      onAction: user?.id === room.hostId ? () => void rematch() : undefined,
      waiting: user?.id === room.hostId ? undefined : t('waitingRematch'),
    } : null} />
  }, [playing, finished, room, match, myTurn, user?.id, guess, word, aim, power, timing, diceRoll, turnAlert, now, turnVoiceOff, t, snakesCanWalk, rollerName])

  const roomMemeLang: Lang = isMemeLang(room.payload.memeLang) ? room.payload.memeLang : lang

  async function saveMemeLang(nextLang: Lang) {
    if (user?.id !== room.hostId || room.status !== 'lobby') return
    setError('')
    try {
      const { room: next } = await api.updateRoomSettings(room.code, room.payload.roundsTotal ?? 1, nextLang)
      setRoom(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change meme images')
    }
  }

  return (
    <ReactionLangProvider lang={room.payload.memeLang}>
    <GameShell title={title} onExit={() => void leave()} points={user?.points} gameId={room.game} clockOn={playing} finished={finished} score={Number((match.scores as Record<string, number> | undefined)?.[user?.id || ''] || 0)} focus={boardFocus} fit={boardFit} reactOn={false}>
      <section className={`${boardFit ? 'relative flex min-h-0 flex-1 flex-col' : `pt-2 ${boardFocus ? 'space-y-3' : 'space-y-4'}`}`}>
        {boardFit ? null : boardFocus ? (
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
        ) : playing && !boardFit ? (
          <p className="rounded-[16px] bg-[#fff3d1] px-3 py-2 text-center text-sm font-extrabold text-[#9A5B00]">
            {room.game === 'ludo'
              ? diceRoll.phase !== 'idle'
                ? `${myTurn ? user?.displayName || 'You' : turnName || 'Next player'} is rolling the dice.`
                : match.dice != null
                  ? `${myTurn ? user?.displayName || 'You' : turnName || 'Next player'} is moving a coin.`
                  : myTurn
                    ? `${user?.displayName || 'You'}, your turn. Roll the dice.`
                    : `${turnName || 'Next player'} is playing.`
              : room.game === 'snakes-ladders'
                ? diceRoll.phase !== 'idle'
                  ? `${rollerName || 'Next player'} is rolling the dice.`
                  : now < snakesWalkAt
                    ? `${rollerName || 'Next player'} rolled ${Number(match.lastRoll) || ''}. Watch the coin.`
                    : myTurn
                      ? `${user?.displayName || 'You'}, your turn. Tap the dice.`
                      : `${turnName || 'Next player'} is playing.`
                : myTurn
                  ? `${user?.displayName || 'You'}, your turn.`
                  : `${turnName || 'Next player'} is playing.`}{' '}
            {String(match.message || '')}
          </p>
        ) : null}

        {boardFit && gracePlayers.length ? (
          <p className="pointer-events-none absolute inset-x-2 top-1 z-30 text-center text-[11px] font-extrabold text-[#9f1239]">
            {gracePlayers[0].displayName} disconnected. {secondsLeft(gracePlayers[0].graceUntil, now)}s left.
          </p>
        ) : null}

        {room.status === 'lobby' ? (
          <div className="sticky bottom-0 z-10 space-y-2 rounded-[18px] bg-[#f4e6cf]/95 py-2 md:static md:bg-transparent md:py-0">
            {user?.id === room.hostId ? (
              <MemeLangPicker value={roomMemeLang} onChange={(next) => void saveMemeLang(next)} />
            ) : (
              <p className="rounded-[14px] bg-white px-3 py-2 text-center text-sm font-extrabold text-[#594e60]">
                Meme images: {memePackLabel(roomMemeLang)}
              </p>
            )}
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
          <div className={`${boardFit ? 'relative flex min-h-0 flex-1 flex-col' : `space-y-3 ${boardFocus ? '' : 'rounded-[18px] border border-[#d7c4a4] bg-[#fff9ef] p-4'}`}`}>
            {boardFocus || boardFit ? null : <p className="text-sm font-extrabold">{String(match.message || (finished ? 'Match over' : 'Your move'))}</p>}
            {board}
            {boardFit ? (
              <div className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-2" style={{ bottom: DICE_STRIP_H }}>
                <div className="pointer-events-auto w-full max-w-[360px]">
                  <PlayerReactPanel
                    reacts={(room.payload.reacts || []) as LiveReact[]}
                    onReact={(payload) => void sendReact(payload)}
                    disabled={Boolean(me?.lost)}
                  />
                </div>
              </div>
            ) : (
              <PlayerReactPanel
                reacts={(room.payload.reacts || []) as LiveReact[]}
                onReact={(payload) => void sendReact(payload)}
                disabled={Boolean(me?.lost)}
              />
            )}
            {finished && room.game !== 'ludo' && !snakesFit ? (
              <WinnerCelebration
                title={t('congrats')}
                detail={`${room.players.find((p) => p.userId === match.winnerId)?.displayName || 'Winner'} wins ${title}`}
                actionLabel={user?.id === room.hostId ? t('rematchSame') : undefined}
                onAction={user?.id === room.hostId ? () => void rematch() : undefined}
                waiting={user?.id === room.hostId ? undefined : t('waitingRematch')}
              />
            ) : null}
          </div>
        ) : null}

        {boardFit ? null : (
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
        )}

        {gracePlayers.length && !boardFit ? (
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

        {canSwitchRoom && room.status !== 'lobby' && !boardFit ? (
          <div className="space-y-2">
            <button type="button" onClick={() => setShowJoin((v) => !v)} className="min-h-11 w-full rounded-[14px] border border-[#cbb896] bg-white text-sm font-extrabold text-[#211e37]">
              {showJoin ? 'Hide join options' : 'Join a different room'}
            </button>
            {showJoin ? joinPanel() : null}
          </div>
        ) : null}

        {boardFit && playing && !finished && !me?.lost ? null : (
          <button type="button" onClick={() => void leave()} className={`${boardFit ? 'min-h-9 shrink-0 text-xs' : 'min-h-12 text-sm'} w-full rounded-[14px] bg-[#211e37] font-extrabold text-[#fff7e9]`}>
            {room.status === 'lobby' || room.status === 'closed' ? 'Leave room' : me?.lost || finished ? 'Back home' : 'Leave and lose'}
          </button>
        )}
        {error ? (
          <p role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-sm rounded-2xl bg-[#9f1239] px-4 py-3 text-center text-sm font-extrabold text-white shadow-[0_10px_28px_#211e3744]">
            {error}
          </p>
        ) : null}
      </section>
    </GameShell>
    </ReactionLangProvider>
  )
}

function PlayBoard({
  room,
  match,
  myTurn,
  userId,
  act,
  rollDice,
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
  turnAlert = '',
  now = Date.now(),
  turnVoiceOff = false,
  onMuteVoice,
  muteLabel,
  voiceOffLabel,
  playPleaseLabel = 'Play please',
  celebration = null,
  snakesCanWalk = true,
  rollerName = '',
}: {
  room: Room
  match: Match
  myTurn: boolean
  userId: string
  act: (action: Record<string, unknown>) => Promise<void>
  rollDice: () => void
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
  turnAlert?: string
  now?: number
  turnVoiceOff?: boolean
  onMuteVoice?: () => void
  muteLabel?: string
  voiceOffLabel?: string
  playPleaseLabel?: string
  celebration?: {
    title: string
    detail: string
    actionLabel?: string
    onAction?: () => void
    waiting?: string
  } | null
  snakesCanWalk?: boolean
  rollerName?: string
}) {
  const game = room.game
  const disabled = !myTurn || room.status !== 'playing'
  const names = Object.fromEntries(room.players.map((p) => [p.userId, p.displayName]))
  const ludoTarget = room.players.map((p) =>
    (((match.tokens || {}) as Record<string, number[]>)[p.userId] || [-1, -1, -1, -1]).map((pos) => ({ pos })),
  )
  const ludoShown = useShownLudoTokens(ludoTarget, `${room.code}-${room.status}`)
  const snakesTarget = room.players.map((p) => Number(((match.pos || {}) as Record<string, number>)[p.userId] ?? 0))
  const snakesShown = useShownSnakes(snakesTarget, `${room.code}-${room.status}`, snakesCanWalk)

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
    const turnName = names[String(match.turnId)] || 'Next player'
    const selfName = names[userId] || 'You'
    const walking = snakesShown.join(',') !== snakesTarget.join(',')
    const canRoll = myTurn && room.status === 'playing' && diceRoll.phase === 'idle' && snakesCanWalk && !walking
    const lastRoll = Number(match.lastRoll)
    const mover = rollerName || turnName
    const watching = !snakesCanWalk && lastRoll >= 1
    const hint =
      room.status === 'finished'
        ? `${room.players.find((p) => p.userId === match.winnerId)?.displayName || 'Winner'} reached 100.`
        : diceRoll.phase !== 'idle'
          ? `${mover} is rolling`
          : watching
            ? `${mover} rolled ${lastRoll}. Watch the coin.`
            : walking
              ? `${mover} is walking`
              : canRoll
                ? `${selfName}, tap the dice to roll.`
                : `${turnName} is playing`
    const alert =
      room.status === 'finished'
        ? ''
        : diceRoll.phase !== 'idle'
          ? `${mover} rolling`
          : watching
            ? `${mover} rolled ${lastRoll}`
            : walking
              ? `${mover} walking`
              : canRoll
                ? 'Your turn'
                : `${turnName} playing`
    return (
      <SnakesTable
        seats={room.players.map((p, index) => ({
          name: p.displayName,
          square: snakesShown[index] ?? Number(pos[p.userId] ?? 0),
          active: match.turnId === p.userId,
        }))}
        positions={snakesShown}
        diceFace={diceRoll.face}
        dicePhase={diceRoll.phase}
        canRoll={canRoll}
        onRoll={() => {
          if (canRoll) rollDice()
        }}
        hint={hint}
        alert={alert || turnAlert}
        fx={(match.fx as ReactionFx | undefined) || null}
        playerIds={room.players.map((p) => p.userId)}
        celebration={celebration}
      />
    )
  }

  if (game === 'ludo') {
    const tokens = (match.tokens || {}) as Record<string, number[]>
    const turn = Math.max(0, room.players.findIndex((p) => p.userId === match.turnId))
    const dice = match.dice == null ? null : Number(match.dice)
    const turnName = names[String(match.turnId)] || 'Next player'
    const selfName = names[userId] || 'You'
    const canPick = (player: number, index: number) => {
      if (dice == null || diceRoll.phase !== 'idle' || room.status !== 'playing') return false
      const pid = room.players[player]?.userId
      if (!pid || pid !== match.turnId) return false
      const pos = tokens[pid]?.[index]
      if (pos == null || pos === 57) return false
      if (pos === -1) return dice === 6
      return pos + dice <= 57
    }
    const needPlay = dice === 6 && [0, 1, 2, 3].some((i) => canPick(turn, i))
    const rollLeft = match.rollUntil ? Math.min(15, secondsLeft(Number(match.rollUntil), now)) : null
    const canRoll = myTurn && dice == null && diceRoll.phase === 'idle' && room.status === 'playing'
    const status =
      room.status === 'finished'
        ? ''
        : diceRoll.phase !== 'idle'
          ? `${myTurn ? selfName : turnName} rolling`
          : dice != null
            ? myTurn
              ? dice === 6
                ? playPleaseLabel
                : 'Tap a glowing coin'
              : `${turnName} moving`
            : myTurn
              ? 'Your turn'
              : `${turnName} playing`
    const hint = room.status === 'finished'
      ? ''
      : diceRoll.phase !== 'idle'
        ? `${myTurn ? selfName : turnName} is rolling`
        : !myTurn
          ? `${turnName} is playing`
          : dice != null
            ? dice === 6
              ? `${selfName}, ${playPleaseLabel}`
              : `${selfName} rolled ${dice}. Tap a glowing coin.`
            : `${selfName}, tap the dice to roll.`
    return (
      <LudoTable
        seats={room.players.map((p) => ({
          name: p.displayName,
          home: (tokens[p.userId] || []).filter((pos) => pos === 57).length,
          active: match.turnId === p.userId,
          you: p.userId === userId,
        }))}
        tokens={ludoShown}
        turn={turn}
        canPick={canPick}
        onPick={(index) => {
          if (myTurn && canPick(turn, index)) void act({ type: 'move', index })
        }}
        diceFace={diceRoll.face}
        dicePhase={diceRoll.phase}
        canRoll={canRoll}
        onRoll={() => {
          if (canRoll) rollDice()
        }}
        hint={hint}
        alert={status || turnAlert}
        timer={room.status === 'finished' ? null : diceRoll.phase !== 'idle' ? null : rollLeft}
        timerLabel={dice != null ? 'to move' : 'to roll'}
        voiceOff={turnVoiceOff}
        muteLabel={muteLabel}
        voiceOffLabel={voiceOffLabel}
        onMuteVoice={onMuteVoice}
        celebration={celebration}
        fx={(match.fx as ReactionFx | undefined) || null}
        playerIds={room.players.map((p) => p.userId)}
        playPlease={needPlay}
        playPleaseLabel={playPleaseLabel}
      />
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
