import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(__dirname, '../data')
fs.mkdirSync(dataDir, { recursive: true })
export const dbPath = process.env.JSON_DB_PATH || path.join(dataDir, 'playback.json')
fs.mkdirSync(path.dirname(dbPath), { recursive: true })

const defaults = {
  default_language: 'en',
  available_languages: JSON.stringify(['en', 'ta', 'hi']),
  points_unfold: '10',
  points_sipahi_win: '50',
  points_chor_escape: '30',
  app_name: 'Playback',
}

function emptyDb() {
  return {
    users: [],
    settings: { ...defaults },
    rooms: [],
    room_players: [],
    score_events: [],
    reactions: [],
  }
}

function load() {
  try {
    if (!fs.existsSync(dbPath)) return emptyDb()
    return { ...emptyDb(), ...JSON.parse(fs.readFileSync(dbPath, 'utf8')) }
  } catch {
    return emptyDb()
  }
}

let state = load()
if (!Array.isArray(state.reactions)) state.reactions = []

function save() {
  fs.writeFileSync(dbPath, JSON.stringify(state, null, 2))
}

export const db = {
  getState: () => state,
  save,
  reset() {
    state = emptyDb()
    save()
  },
}

for (const [key, value] of Object.entries(defaults)) {
  if (state.settings[key] == null) state.settings[key] = value
}
save()

export function getSetting(key, fallback = null) {
  return state.settings[key] ?? fallback
}

export function setSetting(key, value) {
  state.settings[key] = String(value)
  save()
}

export function getAllSettings() {
  return { ...state.settings }
}

export function findUser(predicate) {
  return state.users.find(predicate) || null
}

export function getUserById(id) {
  return state.users.find((u) => u.id === id) || null
}

export function upsertUser(user) {
  const idx = state.users.findIndex((u) => u.id === user.id)
  if (idx >= 0) state.users[idx] = user
  else state.users.push(user)
  save()
  return user
}

export function listUsers(limit = 200) {
  return [...state.users]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, limit)
}

export function getRoomRow(code) {
  return state.rooms.find((r) => r.code === code.toUpperCase()) || null
}

export function saveRoomRow(next) {
  const idx = state.rooms.findIndex((r) => r.code === next.code)
  const rev = ((idx >= 0 ? state.rooms[idx].payload?.rev : 0) || 0) + 1
  const room = { ...next, payload: { ...(next.payload || {}), rev } }
  if (idx >= 0) state.rooms[idx] = room
  else state.rooms.push(room)
  save()
}

export function getRoomPlayers(code) {
  return state.room_players
    .filter((p) => p.room_code === code.toUpperCase())
    .sort((a, b) => a.seat - b.seat)
}

export function saveRoomPlayer(player) {
  const idx = state.room_players.findIndex(
    (p) => p.room_code === player.room_code && p.user_id === player.user_id,
  )
  if (idx >= 0) state.room_players[idx] = player
  else state.room_players.push(player)
  save()
}

export function removeRoomPlayer(code, userId) {
  const key = code.toUpperCase()
  state.room_players = state.room_players.filter((p) => !(p.room_code === key && p.user_id === userId))
  const left = state.room_players.filter((p) => p.room_code === key).sort((a, b) => a.seat - b.seat)
  left.forEach((p, i) => {
    p.seat = i
  })
  save()
}

export function addScoreEvent(event) {
  state.score_events.push({ id: state.score_events.length + 1, created_at: new Date().toISOString(), ...event })
  save()
}
