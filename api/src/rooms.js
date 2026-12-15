import {
  addScoreEvent,
  getRoomPlayers,
  getRoomRow,
  getSetting,
  getUserById,
  saveRoomPlayer,
  saveRoomRow,
  upsertUser,
} from './db.js'

const ROLES = ['Raja', 'Rani', 'Chor', 'Sipahi']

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

export function createRoom(hostId, options = {}) {
  const code = roomCode()
  const roundsTotal = clampRounds(options.rounds ?? 1)
  saveRoomRow({
    code,
    host_id: hostId,
    game: 'raja-rani',
    status: 'lobby',
    payload: {
      turnIndex: 0,
      accusation: null,
      caught: null,
      roundsTotal,
      round: 1,
      roundResults: [],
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
  saveRoomRow({
    ...row,
    payload: {
      ...(row.payload || {}),
      roundsTotal,
      round: 1,
      roundResults: [],
    },
  })
  return { room: getRoom(room.code) }
}

export function joinRoom(code, userId) {
  const room = getRoomRow(code)
  if (!room) return { error: 'Room not found' }
  if (room.status !== 'lobby') return { error: 'Game already started' }
  const players = getRoomPlayers(room.code)
  if (players.find((p) => p.user_id === userId)) return { room: getRoom(room.code) }
  if (players.length >= 4) return { error: 'Room is full (4 players)' }
  saveRoomPlayer({
    room_code: room.code,
    user_id: userId,
    seat: players.length,
    role: null,
    opened: 0,
    points_earned: 0,
  })
  return { room: getRoom(room.code) }
}

export function getRoom(code) {
  const room = getRoomRow(code)
  if (!room) return null
  const players = getRoomPlayers(room.code).map((p) => {
    const u = getUserById(p.user_id)
    return {
      userId: p.user_id,
      displayName: u?.display_name || 'Player',
      isGuest: !!u?.is_guest,
      seat: p.seat,
      role: p.role,
      opened: !!p.opened,
      pointsEarned: p.points_earned || 0,
      totalPoints: u?.points || 0,
    }
  })
  return {
    code: room.code,
    hostId: room.host_id,
    game: room.game,
    status: room.status,
    payload: room.payload || {},
    players,
  }
}

export function startRoom(code, userId, options = {}) {
  const room = getRoom(code)
  if (!room) return { error: 'Room not found' }
  if (room.hostId !== userId) return { error: 'Only host can start' }
  if (room.players.length !== 4) return { error: 'Need exactly 4 players' }
  const row = getRoomRow(room.code)
  const roundsTotal =
    options.rounds != null ? clampRounds(options.rounds) : clampRounds(row.payload?.roundsTotal ?? 1)
  dealRound(room.code, {
    roundsTotal,
    round: 1,
    roundResults: [],
  })
  return { room: getRoom(room.code) }
}

function dealRound(code, basePayload) {
  const roles = shuffle(ROLES)
  getRoomPlayers(code).forEach((p, i) => {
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
  if (current.opened) return { room, points: 0 }

  const unfoldPoints = Number(getSetting('points_unfold', '10'))
  const rp = getRoomPlayers(room.code).find((p) => p.user_id === userId)
  saveRoomPlayer({ ...rp, opened: 1, points_earned: (rp.points_earned || 0) + unfoldPoints })
  const user = getUserById(userId)
  upsertUser({ ...user, points: (user.points || 0) + unfoldPoints })
  addScoreEvent({ user_id: userId, game: 'raja-rani', points: unfoldPoints, reason: 'unfold' })

  const row = getRoomRow(room.code)
  saveRoomRow({
    ...row,
    status: 'privateReveal',
    payload: { ...row.payload, lastUnfoldPoints: unfoldPoints },
  })
  return { room: getRoom(room.code), points: unfoldPoints, role: current.role }
}

export function passTurn(code, userId) {
  const room = getRoom(code)
  if (!room) return { error: 'Room not found' }
  const turn = room.payload.turnIndex ?? 0
  const current = room.players[turn]
  if (!current || current.userId !== userId) return { error: 'Not your turn' }
  if (!current.opened) return { error: 'Open your chit first' }

  const next = turn + 1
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
  if (!sipahi || sipahi.userId !== userId) return { error: 'Only Police can accuse the Thief' }
  if (!chor) return { error: 'Missing Thief' }

  const caught = targetUserId === chor.userId
  let awarded = 0
  if (caught) {
    awarded = Number(getSetting('points_sipahi_win', '50'))
    const u = getUserById(sipahi.userId)
    upsertUser({ ...u, points: (u.points || 0) + awarded })
    const rp = getRoomPlayers(room.code).find((p) => p.user_id === sipahi.userId)
    saveRoomPlayer({ ...rp, points_earned: (rp.points_earned || 0) + awarded })
    addScoreEvent({ user_id: sipahi.userId, game: 'raja-rani', points: awarded, reason: 'sipahi_win' })
  } else {
    awarded = Number(getSetting('points_chor_escape', '30'))
    const u = getUserById(chor.userId)
    upsertUser({ ...u, points: (u.points || 0) + awarded })
    const rp = getRoomPlayers(room.code).find((p) => p.user_id === chor.userId)
    saveRoomPlayer({ ...rp, points_earned: (rp.points_earned || 0) + awarded })
    addScoreEvent({ user_id: chor.userId, game: 'raja-rani', points: awarded, reason: 'chor_escape' })
  }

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
    return { room: getRoom(room.code), caught, awarded, nextRound: round + 1, roundsTotal }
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
  return { room: getRoom(room.code), caught, awarded, nextRound: null, roundsTotal }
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
