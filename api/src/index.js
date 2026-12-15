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
} from './auth.js'
import { getAllSettings, getSetting, getUserById, listUsers, setSetting, upsertUser } from './db.js'
import {
  accuse,
  createRoom,
  getRoom,
  joinRoom,
  nextRound,
  openChit,
  passTurn,
  startRoom,
  updateRoomSettings,
} from './rooms.js'
import './seed.js'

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

app.get('/health', (_req, res) => res.json({ ok: true }))

app.get('/api/settings/public', (_req, res) => {
  res.json({
    defaultLanguage: getSetting('default_language', 'ta'),
    availableLanguages: JSON.parse(getSetting('available_languages', '["ta","en","hi"]')),
    appName: getSetting('app_name', 'Playback'),
    pointsUnfold: Number(getSetting('points_unfold', '10')),
    pointsSipahiWin: Number(getSetting('points_sipahi_win', '50')),
    pointsChorEscape: Number(getSetting('points_chor_escape', '30')),
  })
})

app.post('/api/auth/guest', (req, res) => {
  const lang = req.body?.lang || getSetting('default_language', 'ta')
  const user = createGuest(req.body?.displayName, lang)
  res.json({ token: signToken(user), user: publicUser(user) })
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

app.post('/api/rooms', requireUser, (req, res) => {
  const room = createRoom(req.user.id, { rounds: req.body?.rounds })
  io.to(`room:${room.code}`).emit('room', room)
  res.json({ room })
})

app.patch('/api/rooms/:code/settings', requireUser, (req, res) => {
  const result = updateRoomSettings(req.params.code, req.user.id, { rounds: req.body?.rounds })
  if (result.error) return res.status(400).json(result)
  io.to(`room:${result.room.code}`).emit('room', result.room)
  res.json(result)
})

app.post('/api/rooms/:code/join', requireUser, (req, res) => {
  const result = joinRoom(req.params.code, req.user.id)
  if (result.error) return res.status(400).json(result)
  io.to(`room:${result.room.code}`).emit('room', result.room)
  res.json(result)
})

app.get('/api/rooms/:code', requireUser, (req, res) => {
  const room = getRoom(req.params.code)
  if (!room) return res.status(404).json({ error: 'Not found' })
  res.json({ room })
})

app.post('/api/rooms/:code/start', requireUser, (req, res) => {
  const result = startRoom(req.params.code, req.user.id, { rounds: req.body?.rounds })
  if (result.error) return res.status(400).json(result)
  io.to(`room:${result.room.code}`).emit('room', result.room)
  res.json(result)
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
  io.to(`room:${result.room.code}`).emit('points', {
    userId: result.caught
      ? result.room.players.find((p) => p.role === 'Sipahi')?.userId
      : result.room.players.find((p) => p.role === 'Chor')?.userId,
    points: result.awarded,
    reason: result.caught ? 'sipahi_win' : 'chor_escape',
  })
  res.json(result)
})

app.post('/api/rooms/:code/next-round', requireUser, (req, res) => {
  const result = nextRound(req.params.code, req.user.id)
  if (result.error) return res.status(400).json(result)
  io.to(`room:${result.room.code}`).emit('room', result.room)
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

io.on('connection', (socket) => {
  socket.on('join-room', (code) => {
    if (!code) return
    socket.join(`room:${String(code).toUpperCase()}`)
    const room = getRoom(code)
    if (room) socket.emit('room', room)
  })
})

const port = Number(process.env.PORT || 8787)
server.listen(port, () => {
  console.log(`Playback API on http://127.0.0.1:${port}`)
})
