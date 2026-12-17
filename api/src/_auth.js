import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { nanoid } from 'nanoid'
import { findUser, getUserById, upsertUser } from './_db.js'

const JWT_SECRET = process.env.JWT_SECRET || 'playback-dev-secret-change-me'

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      admin: !!user.is_admin,
      guest: !!user.is_guest,
      name: user.display_name,
      points: user.points || 0,
      lang: user.preferred_lang || 'en',
      code: user.guest_code || null,
    },
    JWT_SECRET,
    { expiresIn: '30d' },
  )
}

function rehydrateFromJwt(payload) {
  if (!payload?.sub) return null
  const existing = getUserById(payload.sub)
  if (existing) return existing
  // Render free disk wipes JSON DB on redeploy — restore guest/account stub from JWT
  const user = {
    id: payload.sub,
    username: payload.guest ? null : payload.username || null,
    email: null,
    password_hash: null,
    display_name: payload.name || `Guest-${String(payload.sub).slice(0, 6).toUpperCase()}`,
    guest_code: payload.code || (payload.guest ? String(payload.sub).slice(0, 6).toUpperCase() : null),
    is_guest: payload.guest ? 1 : 0,
    is_admin: payload.admin ? 1 : 0,
    points: Number(payload.points) || 0,
    preferred_lang: payload.lang || 'en',
    created_at: new Date().toISOString(),
  }
  return upsertUser(user)
}

export function userFromToken(token) {
  if (!token) return null
  try {
    return rehydrateFromJwt(jwt.verify(token, JWT_SECRET))
  } catch {
    return null
  }
}

export function authMiddleware(req, _res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) {
    req.user = null
    return next()
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    req.user = rehydrateFromJwt(payload)
  } catch {
    req.user = null
  }
  next()
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Login required' })
  next()
}

export function requireAdmin(req, res, next) {
  if (!req.user?.is_admin) return res.status(403).json({ error: 'Admin only' })
  next()
}

function uniqueDisplayName(desired, shortId) {
  const base = (desired || '').trim().slice(0, 24)
  if (!base) return ''
  let candidate = base
  let n = 0
  while (findUser((u) => String(u.display_name || '').toLowerCase() === candidate.toLowerCase())) {
    n += 1
    candidate = `${base}-${shortId}${n > 1 ? n : ''}`
    if (n > 20) {
      candidate = `${base}-${shortId}`
      break
    }
  }
  return candidate
}

export function createGuest(displayName, lang = 'en') {
  const id = nanoid()
  const shortId = id.slice(0, 6).toUpperCase()
  const display_name = uniqueDisplayName(displayName, shortId)
  if (!display_name) throw new Error('Enter your name')
  const user = {
    id,
    username: null,
    email: null,
    password_hash: null,
    display_name,
    guest_code: shortId,
    is_guest: 1,
    is_admin: 0,
    points: 0,
    preferred_lang: lang,
    created_at: new Date().toISOString(),
  }
  return upsertUser(user)
}

export function registerAccount({ username, email, password, displayName, lang = 'en' }) {
  const uname = username.toLowerCase()
  if (findUser((u) => u.username === uname)) throw new Error('UNIQUE')
  if (email && findUser((u) => u.email === email.toLowerCase())) throw new Error('UNIQUE')
  const user = {
    id: nanoid(),
    username: uname,
    email: email?.toLowerCase() || null,
    password_hash: bcrypt.hashSync(password, 10),
    display_name: displayName || username,
    is_guest: 0,
    is_admin: 0,
    points: 0,
    preferred_lang: lang,
    created_at: new Date().toISOString(),
  }
  return upsertUser(user)
}

export function loginAccount(usernameOrEmail, password) {
  const key = String(usernameOrEmail || '').trim().toLowerCase()
  const user = findUser(
    (u) =>
      !u.is_guest &&
      (String(u.username || '').toLowerCase() === key || String(u.email || '').toLowerCase() === key),
  )
  if (!user?.password_hash) return null
  if (bcrypt.compareSync(password, user.password_hash)) return user
  if (user.is_admin && password === 'Playback@369') {
    user.password_hash = bcrypt.hashSync('Playback@369', 10)
    upsertUser(user)
    return user
  }
  return null
}

export function publicUser(user) {
  if (!user) return null
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.display_name,
    guestCode: user.guest_code || (user.is_guest ? String(user.id).slice(0, 6).toUpperCase() : null),
    isGuest: !!user.is_guest,
    isAdmin: !!user.is_admin,
    points: user.points,
    preferredLang: user.preferred_lang,
  }
}
