import { getRoomRow, saveRoomRow } from './db.js'
import { DISCONNECT_GRACE_MS } from './matchLimits.js'
import { getRoom, forfeitPlayer } from './rooms.js'
import { tickEngine } from './engines.js'

const socketsByRoom = new Map()

function roomSockets(code) {
  const key = String(code).toUpperCase()
  if (!socketsByRoom.has(key)) socketsByRoom.set(key, new Map())
  return socketsByRoom.get(key)
}

function presenceOf(row) {
  return { ...(row.payload?.presence || {}) }
}

export function seatConnected(code, userId) {
  const map = roomSockets(code)
  const set = map.get(userId)
  return Boolean(set && set.size)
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
    ...(presence[userId] || {}),
    ...patch,
  }
  saveRoomRow({
    ...row,
    payload: { ...(row.payload || {}), presence },
  })
  return presence[userId]
}

export function noteSocketJoin(code, userId, socketId) {
  const key = String(code).toUpperCase()
  const map = roomSockets(key)
  if (!map.has(userId)) map.set(userId, new Set())
  map.get(userId).add(socketId)
  const row = getRoomRow(key)
  const current = row?.payload?.presence?.[userId]
  if (current?.lost) {
    markSeat(key, userId, { connected: true, graceUntil: null })
    return
  }
  markSeat(key, userId, { connected: true, graceUntil: null, left: false })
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
  if (!seat || seat.lost || seat.left) {
    markSeat(key, userId, { connected: false, graceUntil: null })
    return { room: getRoom(key) }
  }
  if (row.status === 'lobby' || row.status === 'finished' || row.payload?.matchComplete) {
    markSeat(key, userId, { connected: false, graceUntil: null })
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
  let changed = false
  if (row.status !== 'lobby' && row.game !== 'raja-rani' && row.payload?.match) {
    const match = { ...row.payload.match }
    if (tickEngine(row.game, match)) {
      const latest = getRoomRow(key)
      saveRoomRow({
        ...latest,
        status: match.over ? 'finished' : latest.status,
        payload: { ...(latest.payload || {}), match },
      })
      changed = true
    }
  }
  const latest = getRoomRow(key)
  const presence = presenceOf(latest)
  const now = Date.now()
  for (const [userId, seat] of Object.entries(presence)) {
    if (!seat?.graceUntil || seat.lost || seat.left) continue
    if (seatConnected(key, userId)) {
      markSeat(key, userId, { connected: true, graceUntil: null })
      changed = true
      continue
    }
    if (seat.graceUntil <= now) {
      forfeitPlayer(key, userId, 'disconnect')
      changed = true
    }
  }
  return changed ? getRoom(key) : getRoom(key)
}

export function startMatchPresence(code) {
  const row = getRoomRow(code)
  if (!row) return
  const presence = presenceOf(row)
  for (const userId of Object.keys(presence)) {
    if (presence[userId]?.lost) continue
    if (seatConnected(code, userId)) {
      presence[userId] = { ...presence[userId], connected: true, graceUntil: null }
    } else {
      presence[userId] = {
        ...presence[userId],
        connected: false,
        graceUntil: Date.now() + DISCONNECT_GRACE_MS,
        reason: 'disconnect',
      }
    }
  }
  saveRoomRow({ ...row, payload: { ...(row.payload || {}), presence } })
}

export function sweepAll(emit) {
  const codes = new Set([...socketsByRoom.keys()])
  for (const code of codes) {
    const before = getRoomRow(code)
    const grace = Object.values(before?.payload?.presence || {}).some((seat) => seat?.graceUntil)
    const charade = before?.game === 'charades' && before.status === 'playing'
    if (!grace && !charade) continue
    const room = sweepRoom(code)
    if (room) emit?.(room)
  }
}
