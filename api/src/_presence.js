import { getRoomRow, saveRoomRow } from './_db.js'
import { DISCONNECT_GRACE_MS } from './_matchLimits.js'
import { getRoom, forfeitPlayer } from './_rooms.js'
import { tickEngine } from './_engines.js'

const HEARTBEAT_STALE_MS = 8_000
const socketsByRoom = new Map()

function roomSockets(code) {
  const key = String(code).toUpperCase()
  if (!socketsByRoom.has(key)) socketsByRoom.set(key, new Map())
  return socketsByRoom.get(key)
}

function presenceOf(row) {
  return { ...(row.payload?.presence || {}) }
}

function matchOpen(row) {
  return row && row.status !== 'lobby' && row.status !== 'finished' && row.status !== 'result' && row.status !== 'closed' && !row.payload?.matchComplete
}

export function seatConnected(code, userId) {
  const map = roomSockets(code)
  const set = map.get(userId)
  return Boolean(set && set.size)
}

export function playerAlive(code, userId, seat = null) {
  if (seatConnected(code, userId)) return true
  const seen = Number(seat?.lastSeen || 0)
  return seen > 0 && Date.now() - seen <= HEARTBEAT_STALE_MS
}

export function markSeat(code, userId, patch) {
  const row = getRoomRow(code)
  if (!row) return null
  const presence = presenceOf(row)
  presence[userId] = {
    connected: false,
    lost: false,
    left: false,
    graceUntil: null,
    reason: null,
    lastSeen: 0,
    ...(presence[userId] || {}),
    ...patch,
  }
  saveRoomRow({
    ...row,
    payload: { ...(row.payload || {}), presence },
  })
  return presence[userId]
}

export function touchPlayer(code, userId) {
  const key = String(code).toUpperCase()
  const row = getRoomRow(key)
  if (!row || !userId) return
  const seat = row.payload?.presence?.[userId]
  if (!seat || seat.lost || seat.left) return
  const aliveSocket = seatConnected(key, userId)
  markSeat(key, userId, {
    lastSeen: Date.now(),
    connected: true,
    graceUntil: null,
    reason: seat.reason === 'disconnect' ? null : seat.reason,
  })
  if (!aliveSocket) {
    markSeat(key, userId, { connected: true, lastSeen: Date.now(), graceUntil: null })
  }
}

export function noteSocketJoin(code, userId, socketId) {
  const key = String(code).toUpperCase()
  const map = roomSockets(key)
  if (!map.has(userId)) map.set(userId, new Set())
  map.get(userId).add(socketId)
  const row = getRoomRow(key)
  const current = row?.payload?.presence?.[userId]
  if (current?.lost) {
    markSeat(key, userId, { connected: true, graceUntil: null, lastSeen: Date.now() })
    return
  }
  markSeat(key, userId, { connected: true, graceUntil: null, left: false, lastSeen: Date.now(), reason: null })
}

export function noteSocketLeave(code, userId, socketId) {
  const key = String(code).toUpperCase()
  const map = roomSockets(key)
  const set = map.get(userId)
  if (set) {
    set.delete(socketId)
    if (!set.size) map.delete(userId)
  }
  if (seatConnected(key, userId)) return { room: getRoom(key) }
  const row = getRoomRow(key)
  if (!row) return { room: null }
  const seat = row.payload?.presence?.[userId]
  if (!seat || seat.lost || seat.left || !matchOpen(row)) {
    markSeat(key, userId, { connected: playerAlive(key, userId, seat), graceUntil: null })
    return { room: getRoom(key) }
  }
  if (playerAlive(key, userId, { ...seat, lastSeen: seat.lastSeen })) {
    markSeat(key, userId, { connected: true, graceUntil: null })
    return { room: getRoom(key) }
  }
  markSeat(key, userId, {
    connected: false,
    graceUntil: Date.now() + DISCONNECT_GRACE_MS,
    reason: 'disconnect',
  })
  return { room: getRoom(key) }
}

export function sweepRoom(code) {
  const key = String(code).toUpperCase()
  const row = getRoomRow(key)
  if (!row) return null
  if (row.status !== 'lobby' && row.game !== 'raja-rani' && row.payload?.match) {
    const match = { ...row.payload.match }
    if (tickEngine(row.game, match)) {
      const latest = getRoomRow(key)
      saveRoomRow({
        ...latest,
        status: match.over ? 'finished' : latest.status,
        payload: { ...(latest.payload || {}), match },
      })
    }
  }
  const latest = getRoomRow(key)
  if (!matchOpen(latest)) return getRoom(key)
  const presence = presenceOf(latest)
  const now = Date.now()
  for (const [userId, seat] of Object.entries(presence)) {
    if (!seat || seat.lost || seat.left) continue
    if (playerAlive(key, userId, seat)) {
      if (seat.graceUntil || seat.connected === false) {
        markSeat(key, userId, { connected: true, graceUntil: null, reason: seat.reason === 'disconnect' ? null : seat.reason })
      }
      continue
    }
    if (!seat.graceUntil) {
      markSeat(key, userId, {
        connected: false,
        graceUntil: now + DISCONNECT_GRACE_MS,
        reason: 'disconnect',
      })
      continue
    }
    if (seat.graceUntil <= now) forfeitPlayer(key, userId, 'disconnect')
  }
  return getRoom(key)
}

export function startMatchPresence(code) {
  const row = getRoomRow(code)
  if (!row) return
  const presence = presenceOf(row)
  const now = Date.now()
  for (const userId of Object.keys(presence)) {
    if (presence[userId]?.lost) continue
    if (playerAlive(code, userId, presence[userId])) {
      presence[userId] = { ...presence[userId], connected: true, graceUntil: null, lastSeen: presence[userId].lastSeen || now }
    } else {
      presence[userId] = {
        ...presence[userId],
        connected: false,
        graceUntil: now + DISCONNECT_GRACE_MS,
        reason: 'disconnect',
      }
    }
  }
  saveRoomRow({ ...row, payload: { ...(row.payload || {}), presence } })
}

export function sweepAll(emit) {
  const codes = new Set([...socketsByRoom.keys()])
  for (const code of codes) {
    const room = sweepRoom(code)
    if (room) emit?.(room)
  }
}
