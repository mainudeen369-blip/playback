import cors from 'cors'
import express from 'express'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import {
  authMiddleware,
  createGuest,
  loginAccount,
  publicUser,
  registerAccount,
  requireAdmin,
  requireUser,
  signToken,
  userFromToken,
} from './_auth.js'
import { findUser, getAllSettings, getSetting, getUserById, listUsers, setSetting, upsertUser } from './_db.js'
import {
  addReactionClip,
  listReactionClips,
  moveReactionClip,
  publicReactionPack,
  reactionCatalog,
  reactionFile,
  removeReactionClip,
} from './_reactions.js'
import { publicLimits } from './_matchLimits.js'
import {
  noteSocketJoin,
  noteSocketLeave,
  startMatchPresence,
  sweepAll,
  sweepRoom,
  touchPlayer,
} from './_presence.js'
import {
  accuse,
  applyRoomAction,
  createRoom,
  getRoom,
  joinRoom,
  leaveRoom,
  rematchRoom,
  setReady,
  nextRound,
  openChit,
  passTurn,
  setRoomSweeper,
  startRoom,
  updateRoomSettings,
} from './_rooms.js'
import './_seed.js'

setRoomSweeper(sweepRoom)

const app = express()
const server = createServer(app)
const io = new Server(server, {
  cors: { origin: true, credentials: true },
})

app.use(cors({ origin: true, credentials: true }))
app.use(express.json())
app.use(authMiddleware)

app.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'playback-api',
    health: '/health',
    hint: 'Set VITE_API_URL on Vercel to this host, then use the web app.',
  })
})

app.get('/health', (_req, res) => {
  const admin = findUser((u) => String(u.username || '').toLowerCase() === 'admin')
  res.json({
    ok: true,
    adminReady: true,
    hasAdmin: Boolean(admin),
    adminIsAdmin: Boolean(admin?.is_admin),
    adminGuest: Boolean(admin?.is_guest),
    clipCount: listReactionClips().length,
  })
})

app.get('/api/settings/public', (_req, res) => {
  res.json({
    defaultLanguage: getSetting('default_language', 'ta'),
    availableLanguages: JSON.parse(getSetting('available_languages', '["ta","en","hi"]')),
    appName: getSetting('app_name', 'Playback'),
    pointsUnfold: Number(getSetting('points_unfold', '10')),
    pointsSipahiWin: Number(getSetting('points_sipahi_win', '50')),
    pointsChorEscape: Number(getSetting('points_chor_escape', '30')),
    ...publicLimits(),
  })
})

app.post('/api/auth/guest', (req, res) => {
  try {
    const lang = req.body?.lang || getSetting('default_language', 'ta')
    const user = createGuest(req.body?.displayName, lang)
    res.json({ token: signToken(user), user: publicUser(user) })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Enter your name' })
  }
})

app.post('/api/auth/register', (req, res) => {
  try {
    const { username, email, password, displayName, lang } = req.body || {}
    if (!username || !password || password.length < 6) {
      return res.status(400).json({ error: 'Username + password (min 6) required' })
    }
    const user = registerAccount({
      username,
      email,
      password,
      displayName,
      lang: lang || getSetting('default_language', 'ta'),
    })
    res.json({ token: signToken(user), user: publicUser(user) })
  } catch (err) {
    res.status(400).json({ error: err.message.includes('UNIQUE') ? 'Username/email taken' : err.message })
  }
})

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {}
  const user = loginAccount(username || '', password || '')
  if (!user) return res.status(401).json({ error: 'Invalid credentials' })
  res.json({ token: signToken(user), user: publicUser(user) })
})

app.get('/api/me', requireUser, (req, res) => {
  res.json({ user: publicUser(req.user) })
})

app.patch('/api/me', requireUser, (req, res) => {
  const { displayName, preferredLang } = req.body || {}
  const user = { ...req.user }
  if (displayName) user.display_name = String(displayName).slice(0, 32)
  if (preferredLang) user.preferred_lang = preferredLang
  upsertUser(user)
  res.json({ user: publicUser(getUserById(user.id)) })
})

function emitRoom(code, viewerId = null) {
  const room = getRoom(code, viewerId)
  if (room) io.to(`room:${room.code}`).emit('room', room)
  return room
}

app.post('/api/rooms', requireUser, (req, res) => {
  const room = createRoom(req.user.id, { rounds: req.body?.rounds, game: req.body?.game, memeLang: req.body?.memeLang })
  emitRoom(room.code)
  res.json({ room: getRoom(room.code, req.user.id) })
})

app.patch('/api/rooms/:code/settings', requireUser, (req, res) => {
  const result = updateRoomSettings(req.params.code, req.user.id, { rounds: req.body?.rounds, memeLang: req.body?.memeLang })
  if (result.error) return res.status(400).json(result)
  emitRoom(result.room.code)
  res.json({ room: getRoom(result.room.code, req.user.id) })
})

app.post('/api/rooms/:code/join', requireUser, (req, res) => {
  const result = joinRoom(req.params.code, req.user.id)
  if (result.error) return res.status(400).json(result)
  emitRoom(result.room.code)
  res.json({ room: getRoom(result.room.code, req.user.id) })
})

app.get('/api/rooms/:code', requireUser, (req, res) => {
  touchPlayer(req.params.code, req.user.id)
  const swept = sweepRoom(req.params.code)
  const room = swept ? getRoom(req.params.code, req.user.id) : null
  if (!room) return res.status(404).json({ error: 'Not found' })
  res.json({ room })
})

app.post('/api/rooms/:code/start', requireUser, (req, res) => {
  touchPlayer(req.params.code, req.user.id)
  const result = startRoom(req.params.code, req.user.id, { rounds: req.body?.rounds })
  if (result.error) return res.status(400).json(result)
  startMatchPresence(result.room.code)
  emitRoom(result.room.code)
  res.json({ room: getRoom(result.room.code, req.user.id) })
})

app.post('/api/rooms/:code/action', requireUser, (req, res) => {
  const result = applyRoomAction(req.params.code, req.user.id, req.body || {})
  if (result.error) return res.status(400).json(result)
  emitRoom(result.room.code)
  res.json({ room: getRoom(result.room.code, req.user.id) })
})

app.post('/api/rooms/:code/ready', requireUser, (req, res) => {
  const result = setReady(req.params.code, req.user.id, req.body?.ready !== false)
  if (result.error) return res.status(400).json(result)
  emitRoom(result.room.code)
  res.json({ room: getRoom(result.room.code, req.user.id) })
})

app.post('/api/rooms/:code/rematch', requireUser, (req, res) => {
  const result = rematchRoom(req.params.code, req.user.id)
  if (result.error) return res.status(400).json(result)
  emitRoom(result.room.code)
  res.json({ room: getRoom(result.room.code, req.user.id) })
})

app.post('/api/rooms/:code/leave', requireUser, (req, res) => {
  const result = leaveRoom(req.params.code, req.user.id)
  if (result.error) return res.status(400).json(result)
  emitRoom(req.params.code)
  res.json({ room: result.room ? getRoom(req.params.code, req.user.id) : null, left: true, lobby: !!result.lobby })
})

app.post('/api/rooms/:code/open', requireUser, (req, res) => {
  const result = openChit(req.params.code, req.user.id)
  if (result.error) return res.status(400).json(result)
  io.to(`room:${result.room.code}`).emit('room', result.room)
  if (result.points) {
    io.to(`room:${result.room.code}`).emit('points', {
      userId: req.user.id,
      points: result.points,
      reason: 'unfold',
    })
  }
  res.json(result)
})

app.post('/api/rooms/:code/pass', requireUser, (req, res) => {
  const result = passTurn(req.params.code, req.user.id)
  if (result.error) return res.status(400).json(result)
  io.to(`room:${result.room.code}`).emit('room', result.room)
  res.json(result)
})

app.post('/api/rooms/:code/accuse', requireUser, (req, res) => {
  const result = accuse(req.params.code, req.user.id, req.body?.targetUserId)
  if (result.error) return res.status(400).json(result)
  io.to(`room:${result.room.code}`).emit('room', result.room)
  for (const award of result.awards || []) {
    if (!award.points) continue
    io.to(`room:${result.room.code}`).emit('points', {
      userId: award.userId,
      points: award.points,
      reason: result.caught ? 'caught' : 'escaped',
    })
  }
  res.json(result)
})

app.post('/api/rooms/:code/next-round', requireUser, (req, res) => {
  const result = nextRound(req.params.code, req.user.id)
  if (result.error) return res.status(400).json(result)
  io.to(`room:${result.room.code}`).emit('room', result.room)
  res.json(result)
})

app.get('/api/reactions', (req, res) => {
  const lang = String(req.query.lang || 'en')
  res.json(publicReactionPack(lang))
})

app.get('/api/reactions/media/:id', (req, res) => {
  const file = reactionFile(req.params.id)
  if (!file) return res.status(404).json({ error: 'Not found' })
  res.setHeader('Content-Type', file.mime)
  res.setHeader('Cache-Control', 'public, max-age=86400')
  res.sendFile(file.filePath)
})

app.get('/api/admin/reactions', requireUser, requireAdmin, (_req, res) => {
  res.json({
    ...reactionCatalog(),
    clips: listReactionClips(),
  })
})

app.post(
  '/api/admin/reactions',
  requireUser,
  requireAdmin,
  express.raw({ type: '*/*', limit: '6mb' }),
  (req, res) => {
    const result = addReactionClip({
      lang: String(req.query.lang || ''),
      action: String(req.query.action || ''),
      mime: String(req.headers['content-type'] || ''),
      buffer: Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || []),
      originalName: decodeURIComponent(String(req.headers['x-file-name'] || 'clip')),
    })
    if (result.error) return res.status(400).json(result)
    res.json(result)
  },
)

app.patch('/api/admin/reactions/:id', requireUser, requireAdmin, (req, res) => {
  const result = moveReactionClip(req.params.id, String(req.body?.lang || ''))
  if (result.error) return res.status(result.error === 'Not found' ? 404 : 400).json(result)
  res.json(result)
})

app.delete('/api/admin/reactions/:id', requireUser, requireAdmin, (req, res) => {
  const result = removeReactionClip(req.params.id)
  if (result.error) return res.status(404).json(result)
  res.json(result)
})

app.get('/api/admin/settings', requireUser, requireAdmin, (_req, res) => {
  res.json({ settings: getAllSettings() })
})

app.put('/api/admin/settings', requireUser, requireAdmin, (req, res) => {
  const body = req.body || {}
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === 'object') setSetting(key, JSON.stringify(value))
    else setSetting(key, value)
  }
  res.json({ settings: getAllSettings() })
})

app.get('/api/admin/users', requireUser, requireAdmin, (_req, res) => {
  res.json({
    users: listUsers().map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.display_name,
      isGuest: !!u.is_guest,
      isAdmin: !!u.is_admin,
      points: u.points,
      preferredLang: u.preferred_lang,
      createdAt: u.created_at,
    })),
  })
})

io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token
  socket.user = userFromToken(typeof token === 'string' ? token : null)
  next()
})

io.on('connection', (socket) => {
  socket.on('join-room', (code) => {
    if (!code || !socket.user) return
    const key = String(code).toUpperCase()
    const room = getRoom(key, socket.user.id)
    if (!room || !room.players.some((p) => p.userId === socket.user.id)) return
    socket.join(`room:${key}`)
    socket.data.room = key
    noteSocketJoin(key, socket.user.id, socket.id)
    emitRoom(key, socket.user.id)
    socket.emit('room', getRoom(key, socket.user.id))
  })

  socket.on('leave-room', (code) => {
    if (!socket.user) return
    const key = String(code || socket.data.room || '').toUpperCase()
    if (!key) return
    leaveRoom(key, socket.user.id)
    noteSocketLeave(key, socket.user.id, socket.id)
    socket.leave(`room:${key}`)
    emitRoom(key)
  })

  socket.on('room-action', (payload) => {
    if (!socket.user || !payload?.code) return
    const result = applyRoomAction(payload.code, socket.user.id, payload)
    if (result.error) {
      socket.emit('room-error', result)
      return
    }
    emitRoom(payload.code)
  })

  socket.on('disconnect', () => {
    if (!socket.user || !socket.data.room) return
    noteSocketLeave(socket.data.room, socket.user.id, socket.id)
    emitRoom(socket.data.room)
  })
})

setInterval(() => {
  sweepAll((room) => io.to(`room:${room.code}`).emit('room', room))
}, 500)

const port = Number(process.env.PORT || 8787)
server.listen(port, () => {
  console.log(`Playback API on http://127.0.0.1:${port}`)
})
