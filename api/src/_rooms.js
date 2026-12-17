import {
  addScoreEvent,
  getRoomPlayers,
  getRoomRow,
  getUserById,
  removeRoomPlayer,
  saveRoomPlayer,
  saveRoomRow,
  upsertUser,
} from './_db.js'
import { applyEngine, forfeitEngine, publicEngine, startEngine, tickEngine } from './_engines.js'
import { findReactionClip } from './_reactions.js'
import { DISCONNECT_GRACE_MS, isOnlineGame, limitsFor, MATCH_MAX_PLAYERS } from './_matchLimits.js'
import { touchPlayer } from './_presence.js'

const ROLE_POINTS = {
  Raja: 1000,
  Rani: 500,
  Mantri: 300,
  Sipahi: 200,
  Police: 100,
  Chor: 0,
}

let roomSweeper = null
let sweeping = false

export function setRoomSweeper(fn) {
  roomSweeper = fn
}

function rolesForCount(count) {
  if (count >= 6) return ['Raja', 'Rani', 'Mantri', 'Sipahi', 'Police', 'Chor']
  if (count === 5) return ['Raja', 'Rani', 'Sipahi', 'Police', 'Chor']
  return ['Raja', 'Rani', 'Sipahi', 'Chor']
}

function roundPoints(role, caught) {
  if (role === 'Chor') return caught ? 0 : ROLE_POINTS.Sipahi
  if (role === 'Sipahi' && !caught) return 0
  return ROLE_POINTS[role] ?? 0
}

function shuffle(items) {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

function roomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('')
  while (getRoomRow(code)) {
    code = Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('')
  }
  return code
}

function clampRounds(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 1
  return Math.min(10, Math.max(1, Math.round(n)))
}

function clampMemeLang(value, fallback = 'en') {
  if (value === 'en' || value === 'ta' || value === 'hi') return value
  if (fallback === 'en' || fallback === 'ta' || fallback === 'hi') return fallback
  return 'en'
}

function clipFitsMemeLang(clip, memeLang) {
  if (!clip) return false
  if (!memeLang || clip.lang === memeLang) return true
  return memeLang !== 'en' && clip.lang === 'en'
}

export function createRoom(hostId, options = {}) {
  const game = options.game && isOnlineGame(options.game) ? options.game : 'raja-rani'
  const code = roomCode()
  const roundsTotal = clampRounds(options.rounds ?? 1)
  const host = getUserById(hostId)
  const memeLang = clampMemeLang(options.memeLang, host?.preferred_lang)
  saveRoomRow({
    code,
    host_id: hostId,
    game,
    status: 'lobby',
    payload: {
      turnIndex: 0,
      accusation: null,
      caught: null,
      roundsTotal,
      memeLang,
      round: 1,
      roundResults: [],
      presence: {
        [hostId]: { connected: false, lost: false, left: false, graceUntil: null, reason: null, ready: false },
      },
    },
    created_at: new Date().toISOString(),
  })
  saveRoomPlayer({ room_code: code, user_id: hostId, seat: 0, role: null, opened: 0, points_earned: 0 })
  return getRoom(code)
}

export function updateRoomSettings(code, userId, settings = {}) {
  const room = getRoom(code)
  if (!room) return { error: 'Room not found' }
  if (room.hostId !== userId) return { error: 'Only host can change settings' }
  if (room.status !== 'lobby') return { error: 'Can only change settings in lobby' }
  const row = getRoomRow(room.code)
  const roundsTotal = settings.rounds != null ? clampRounds(settings.rounds) : clampRounds(row.payload?.roundsTotal ?? 1)
  const memeLang =
    settings.memeLang != null
      ? clampMemeLang(settings.memeLang, row.payload?.memeLang)
      : clampMemeLang(row.payload?.memeLang, 'en')
  saveRoomRow({
    ...row,
    payload: {
      ...(row.payload || {}),
      roundsTotal,
      memeLang,
      round: 1,
      roundResults: [],
    },
  })
  return { room: getRoom(room.code) }
}

export function joinRoom(code, userId) {
  const room = getRoomRow(code)
  if (!room) return { error: 'Room not found' }
  const players = getRoomPlayers(room.code)
  if (players.find((p) => p.user_id === userId)) {
    touchPlayer(room.code, userId)
    return { room: getRoom(room.code, userId) }
  }
  if (room.status === 'closed') return { error: 'Room closed because the host left' }
  if (room.status !== 'lobby') return { error: 'Game already started' }
  const { max } = limitsFor(room.game)
  if (players.length >= max) return { error: `Room is full (${max} players)` }
  saveRoomPlayer({
    room_code: room.code,
    user_id: userId,
    seat: players.length,
    role: null,
    opened: 0,
    points_earned: 0,
  })
  const row = getRoomRow(room.code)
  saveRoomRow({
    ...row,
    payload: {
      ...(row.payload || {}),
      presence: {
        ...(row.payload?.presence || {}),
        [userId]: { connected: false, lost: false, left: false, graceUntil: null, reason: null, ready: false },
      },
    },
  })
  return { room: getRoom(room.code) }
}

function lostPlayers(room) {
  return new Set(
    Object.entries(room.payload?.presence || {})
      .filter(([, seat]) => seat?.lost)
      .map(([id]) => id),
  )
}

export function getRoom(code, viewerId = null) {
  if (!sweeping && roomSweeper && code) {
    sweeping = true
    try {
      roomSweeper(code)
    } finally {
      sweeping = false
    }
  }
  const room = getRoomRow(code)
  if (!room) return null
  if (viewerId) touchPlayer(room.code, viewerId)
  const fresh = getRoomRow(code) || room
  const limits = limitsFor(fresh.game)
  const presence = fresh.payload?.presence || {}
  const players = getRoomPlayers(fresh.code).map((p) => {
    const u = getUserById(p.user_id)
    const seat = presence[p.user_id] || {}
    return {
      userId: p.user_id,
      displayName: u?.display_name || 'Player',
      isGuest: !!u?.is_guest,
      seat: p.seat,
      role: p.role,
      opened: !!p.opened,
      pointsEarned: p.points_earned || 0,
      totalPoints: u?.points || 0,
      connected: !seat.graceUntil && (seat.connected !== false || Boolean(seat.lastSeen)),
      lost: !!seat.lost,
      left: !!seat.left,
      graceUntil: seat.graceUntil || null,
      lostReason: seat.reason || null,
      ready: !!seat.ready,
    }
  })
  const payload = { ...(fresh.payload || {}) }
  if (fresh.game !== 'raja-rani') {
    payload.match = publicEngine(fresh.game, payload.match, viewerId)
  }
  return {
    code: fresh.code,
    hostId: fresh.host_id,
    game: fresh.game,
    status: fresh.status,
    payload,
    players,
    limits,
    disconnectGraceMs: DISCONNECT_GRACE_MS,
    maxPlayers: MATCH_MAX_PLAYERS,
    rev: fresh.payload?.rev || 0,
    serverNow: Date.now(),
  }
}

export function startRoom(code, userId, options = {}) {
  const room = getRoom(code)
  if (!room) return { error: 'Room not found' }
  if (room.hostId !== userId) return { error: 'Only host can start' }
  if (room.status !== 'lobby') return { error: 'Game already started' }
  const { min, max } = limitsFor(room.game)
  if (room.players.length < min) return { error: `Need at least ${min} players` }
  if (room.players.length > max) return { error: `Room is full (${max} players)` }
  const row = getRoomRow(room.code)
  if (room.game !== 'raja-rani') {
    const match = startEngine(room.game, room.players)
    saveRoomRow({
      ...row,
      status: 'playing',
      payload: { ...(row.payload || {}), match },
    })
    return { room: getRoom(room.code), started: true }
  }
  const roundsTotal =
    options.rounds != null ? clampRounds(options.rounds) : clampRounds(row.payload?.roundsTotal ?? 1)
  dealRound(room.code, {
    roundsTotal,
    round: 1,
    roundResults: [],
  })
  return { room: getRoom(room.code), started: true }
}

const REACT_EMOJIS = new Set(['😂', '😭', '😎', '😱', '🤩', '🔥', '👏', '😤', '🤣', '😅'])
const REACT_GAP_MS = 700

function applyReact(code, userId, action) {
  const room = getRoom(code, userId)
  if (!room) return { error: 'Room not found' }
  const me = room.players.find((p) => p.userId === userId)
  if (!me) return { error: 'Not in this room' }
  if (room.status === 'closed') return { error: 'Room is closed' }
  const row = getRoomRow(room.code)
  const now = Date.now()
  const lastAt = Number(row.payload?.reactAt?.[userId] || 0)
  if (now - lastAt < REACT_GAP_MS) return { room: getRoom(room.code, userId) }
  const emoji = String(action.emoji || '')
  const clipId = String(action.clipId || '')
  const clip = clipId ? findReactionClip(clipId) : null
  const memeLang = clampMemeLang(row.payload?.memeLang, 'en')
  if (clip && !clipFitsMemeLang(clip, memeLang)) return { error: 'That clip is not in this room meme pack' }
  if (!clip && !REACT_EMOJIS.has(emoji)) return { error: 'Pick an emoji or a saved clip' }
  const reacts = Array.isArray(row.payload?.reacts) ? row.payload.reacts : []
  const next = {
    seq: Number(row.payload?.reactSeq || 0) + 1,
    userId,
    name: me.displayName,
    emoji: clip ? '' : emoji,
    clipId: clip?.id || '',
    clipUrl: clip?.url || '',
    mime: clip?.mime || '',
    at: now,
  }
  saveRoomRow({
    ...row,
    payload: {
      ...(row.payload || {}),
      reactSeq: next.seq,
      reactAt: { ...(row.payload?.reactAt || {}), [userId]: now },
      reacts: [...reacts, next].slice(-16),
    },
  })
  return { room: getRoom(room.code, userId) }
}

export function applyRoomAction(code, userId, action) {
  if ((action || {}).type === 'react') return applyReact(code, userId, action || {})
  const room = getRoom(code, userId)
  if (!room) return { error: 'Room not found' }
  if (!room.players.some((p) => p.userId === userId)) return { error: 'Not in this room' }
  if (room.status !== 'playing') return { error: 'Match is not in play' }
  const me = room.players.find((p) => p.userId === userId)
  if (me?.lost) return { error: 'You already lost this match' }
  const row = getRoomRow(room.code)
  if (row.payload?.match && tickEngine(row.game, row.payload.match)) {
    saveRoomRow({
      ...row,
      status: row.payload.match.over ? 'finished' : row.status,
      payload: { ...(row.payload || {}), match: row.payload.match },
    })
  }
  const fresh = getRoomRow(room.code)
  const result = applyEngine(room.game, fresh.payload?.match, userId, action || {})
  if (result.error) return result
  saveRoomRow({
    ...fresh,
    status: result.state.over ? 'finished' : 'playing',
    payload: { ...(fresh.payload || {}), match: result.state },
  })
  return { room: getRoom(room.code, userId) }
}

function activeCount(code) {
  const room = getRoomRow(code)
  const presence = room?.payload?.presence || {}
  return getRoomPlayers(code).filter((p) => !presence[p.user_id]?.lost).length
}

function skipRajaTurn(code) {
  const room = getRoom(code)
  if (!room || room.game !== 'raja-rani') return
  if (room.status !== 'dealing' && room.status !== 'privateReveal') return
  const lost = lostPlayers(room)
  let turn = room.payload.turnIndex ?? 0
  let guard = 0
  while (guard < room.players.length && room.players[turn] && lost.has(room.players[turn].userId)) {
    turn += 1
    guard += 1
  }
  const row = getRoomRow(code)
  if (turn >= room.players.length) {
    saveRoomRow({ ...row, status: 'accuse', payload: { ...row.payload, turnIndex: Math.max(0, room.players.length - 1) } })
  } else if (turn !== (room.payload.turnIndex ?? 0)) {
    saveRoomRow({ ...row, status: 'dealing', payload: { ...row.payload, turnIndex: turn } })
  }
}

export function forfeitPlayer(code, userId, reason) {
  const row = getRoomRow(code)
  if (!row) return { error: 'Room not found' }
  if (row.status === 'lobby' || row.status === 'closed' || row.status === 'finished' || row.status === 'result' || row.payload?.matchComplete) {
    return { room: getRoom(code) }
  }
  const seat = row.payload?.presence?.[userId]
  if (!seat) return { error: 'Not in this room' }
  if (seat.lost) return { room: getRoom(code) }
  const presence = {
    ...(row.payload?.presence || {}),
    [userId]: { ...seat, lost: true, left: reason === 'leave', connected: false, graceUntil: null, reason },
  }
  let status = row.status
  let payload = { ...(row.payload || {}), presence }
  if (row.game === 'raja-rani') {
    if (status !== 'lobby' && status !== 'result') {
      const left = getRoomPlayers(row.code).filter((p) => !presence[p.user_id]?.lost)
      if (left.length < limitsFor('raja-rani').min) {
        status = 'result'
        payload = {
          ...payload,
          matchComplete: true,
          betweenRounds: false,
          forfeit: true,
          forfeitReason: reason,
        }
      }
    }
  } else if (status === 'playing' && payload.match) {
    payload.match = forfeitEngine(row.game, payload.match, userId, reason)
    if (payload.match.over) status = 'finished'
  }
  saveRoomRow({ ...row, status, payload })
  skipRajaTurn(row.code)
  if (row.game === 'raja-rani') {
    const fresh = getRoom(row.code)
    const sipahi = fresh.players.find((p) => p.role === 'Sipahi' && !p.lost)
    const chor = fresh.players.find((p) => p.role === 'Chor' && !p.lost)
    if (fresh.status === 'accuse' && (!sipahi || !chor)) {
      const latest = getRoomRow(row.code)
      saveRoomRow({
        ...latest,
        status: 'result',
        payload: {
          ...latest.payload,
          caught: Boolean(chor ? false : true),
          accusation: null,
          matchComplete: true,
          betweenRounds: false,
          forfeit: true,
          forfeitReason: reason,
        },
      })
    }
  }
  return { room: getRoom(code) }
}

export function setReady(code, userId, ready) {
  const row = getRoomRow(code)
  if (!row) return { error: 'Room not found' }
  if (row.status !== 'lobby') return { error: 'Ready is only for the lobby' }
  const players = getRoomPlayers(row.code)
  if (!players.some((p) => p.user_id === userId)) return { error: 'Not in this room' }
  const presence = {
    ...(row.payload?.presence || {}),
    [userId]: {
      ...(row.payload?.presence?.[userId] || {}),
      ready: Boolean(ready),
    },
  }
  saveRoomRow({ ...row, payload: { ...(row.payload || {}), presence } })
  return { room: getRoom(row.code, userId) }
}

export function rematchRoom(code, userId) {
  const row = getRoomRow(code)
  if (!row) return { error: 'Room not found' }
  if (row.host_id !== userId) return { error: 'Only host can start a rematch' }
  const finished = row.status === 'finished' || row.status === 'result' || row.payload?.matchComplete
  if (!finished) return { error: 'Rematch is available after the match ends' }
  const presence = {}
  for (const player of getRoomPlayers(row.code)) {
    const seat = row.payload?.presence?.[player.user_id] || {}
    presence[player.user_id] = {
      ...seat,
      lost: false,
      left: false,
      graceUntil: null,
      reason: null,
      ready: false,
    }
    saveRoomPlayer({ ...player, role: null, opened: 0 })
  }
  saveRoomRow({
    ...row,
    status: 'lobby',
    payload: {
      ...(row.payload || {}),
      presence,
      match: null,
      turnIndex: 0,
      accusation: null,
      caught: null,
      round: 1,
      roundResults: [],
      betweenRounds: false,
      matchComplete: false,
      forfeit: false,
      forfeitReason: null,
      resultPoints: null,
      lastUnfoldPoints: null,
    },
  })
  return { room: getRoom(row.code, userId) }
}

export function leaveRoom(code, userId) {
  const row = getRoomRow(code)
  if (!row) return { error: 'Room not found' }
  const players = getRoomPlayers(row.code)
  if (!players.some((p) => p.user_id === userId)) return { error: 'Not in this room' }
  if (row.status === 'finished' || row.status === 'result' || row.status === 'closed' || row.payload?.matchComplete) {
    return { room: getRoom(row.code), left: true, lobby: false }
  }
  if (row.status === 'lobby' && row.host_id === userId) {
    saveRoomRow({ ...row, status: 'closed' })
    return { room: getRoom(row.code), left: true, lobby: true, closed: true }
  }
  if (row.status === 'lobby') {
    removeRoomPlayer(row.code, userId)
    const presence = { ...(row.payload?.presence || {}) }
    delete presence[userId]
    const remaining = getRoomPlayers(row.code)
    const hostId = row.host_id === userId ? remaining[0]?.user_id || row.host_id : row.host_id
    saveRoomRow({ ...row, host_id: hostId, payload: { ...(row.payload || {}), presence } })
    return { room: getRoom(row.code), left: true, lobby: true }
  }
  return forfeitPlayer(row.code, userId, 'leave')
}

function dealRound(code, basePayload) {
  const seated = getRoomPlayers(code)
  const roles = shuffle(rolesForCount(seated.length))
  seated.forEach((p, i) => {
    saveRoomPlayer({ ...p, role: roles[i], opened: 0 })
  })
  const row = getRoomRow(code)
  saveRoomRow({
    ...row,
    status: 'dealing',
    payload: {
      ...(row.payload || {}),
      ...basePayload,
      turnIndex: 0,
      accusation: null,
      caught: null,
      lastUnfoldPoints: null,
      resultPoints: null,
    },
  })
}

export function openChit(code, userId) {
  const room = getRoom(code)
  if (!room) return { error: 'Room not found' }
  if (room.status !== 'dealing' && room.status !== 'privateReveal') return { error: 'Not dealing now' }
  const turn = room.payload.turnIndex ?? 0
  const current = room.players[turn]
  if (!current || current.userId !== userId) return { error: 'Not your turn' }
  if (current.lost) return { error: 'You already lost this match' }
  if (current.opened) return { room, points: 0 }

  const rolePoints = ROLE_POINTS[current.role] ?? 0
  const rp = getRoomPlayers(room.code).find((p) => p.user_id === userId)
  saveRoomPlayer({ ...rp, opened: 1 })

  const row = getRoomRow(room.code)
  saveRoomRow({
    ...row,
    status: 'privateReveal',
    payload: { ...row.payload, lastUnfoldPoints: rolePoints },
  })
  return { room: getRoom(room.code), points: rolePoints, role: current.role }
}

export function passTurn(code, userId) {
  const room = getRoom(code)
  if (!room) return { error: 'Room not found' }
  const turn = room.payload.turnIndex ?? 0
  const current = room.players[turn]
  if (!current || current.userId !== userId) return { error: 'Not your turn' }
  if (current.lost) return { error: 'You already lost this match' }
  if (!current.opened) return { error: 'Open your chit first' }

  let next = turn + 1
  while (next < room.players.length && room.players[next]?.lost) next += 1
  const row = getRoomRow(room.code)
  if (next >= room.players.length) {
    saveRoomRow({ ...row, status: 'accuse', payload: { ...row.payload, turnIndex: turn } })
  } else {
    saveRoomRow({ ...row, status: 'dealing', payload: { ...row.payload, turnIndex: next } })
  }
  return { room: getRoom(room.code) }
}

export function accuse(code, userId, targetUserId) {
  const room = getRoom(code)
  if (!room) return { error: 'Room not found' }
  if (room.status !== 'accuse') return { error: 'Not accusation phase' }
  const sipahi = room.players.find((p) => p.role === 'Sipahi')
  const chor = room.players.find((p) => p.role === 'Chor')
  if (sipahi?.lost) return { error: 'Sipahi already lost this match' }
  if (!sipahi || sipahi.userId !== userId) return { error: 'Only Police can accuse the Thief' }
  if (!chor) return { error: 'Missing Thief' }

  const caught = targetUserId === chor.userId
  const awards = room.players.map((player) => {
    const points = player.lost ? 0 : roundPoints(player.role, caught)
    if (points > 0) {
      const u = getUserById(player.userId)
      upsertUser({ ...u, points: (u.points || 0) + points })
      const rp = getRoomPlayers(room.code).find((p) => p.user_id === player.userId)
      saveRoomPlayer({ ...rp, points_earned: (rp.points_earned || 0) + points })
      addScoreEvent({ user_id: player.userId, game: 'raja-rani', points, reason: caught ? 'caught' : 'escaped' })
    }
    return { userId: player.userId, role: player.role, points }
  })
  const awarded = awards.find((item) => item.userId === userId)?.points ?? 0

  const row = getRoomRow(room.code)
  const roundsTotal = clampRounds(row.payload?.roundsTotal ?? 1)
  const round = Number(row.payload?.round || 1)
  const roundResults = [...(row.payload?.roundResults || []), { round, caught, sipahiId: sipahi.userId, chorId: chor.userId, awarded }]

  if (round < roundsTotal) {
    saveRoomRow({
      ...row,
      status: 'result',
      payload: {
        ...row.payload,
        accusation: targetUserId,
        caught,
        resultPoints: awarded,
        roundsTotal,
        round,
        roundResults,
        betweenRounds: true,
      },
    })
    return { room: getRoom(room.code), caught, awarded, awards, nextRound: round + 1, roundsTotal }
  }

  saveRoomRow({
    ...row,
    status: 'result',
    payload: {
      ...row.payload,
      accusation: targetUserId,
      caught,
      resultPoints: awarded,
      roundsTotal,
      round,
      roundResults,
      betweenRounds: false,
      matchComplete: true,
    },
  })
  return { room: getRoom(room.code), caught, awarded, awards, nextRound: null, roundsTotal }
}

export function nextRound(code, userId) {
  const room = getRoom(code)
  if (!room) return { error: 'Room not found' }
  if (room.hostId !== userId) return { error: 'Only host can continue' }
  if (room.status !== 'result') return { error: 'Round not finished' }
  if (!room.payload?.betweenRounds) return { error: 'No more rounds' }
  const roundsTotal = clampRounds(room.payload.roundsTotal ?? 1)
  const round = Number(room.payload.round || 1) + 1
  dealRound(room.code, {
    roundsTotal,
    round,
    roundResults: room.payload.roundResults || [],
    betweenRounds: false,
    matchComplete: false,
  })
  return { room: getRoom(room.code) }
}
