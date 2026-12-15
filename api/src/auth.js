import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { nanoid } from 'nanoid'
import { findUser, getUserById, upsertUser } from './db.js'

const JWT_SECRET = process.env.JWT_SECRET || 'playback-dev-secret-change-me'

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, admin: !!user.is_admin, guest: !!user.is_guest },
    JWT_SECRET,
    { expiresIn: '30d' },
  )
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
    req.user = getUserById(payload.sub)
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

export function createGuest(displayName, lang = 'en') {
  const id = nanoid()
  const shortId = id.slice(0, 6).toUpperCase()
  const raw = (displayName || '').trim().slice(0, 24)
  // Always unique guest label (never plain "Guest" / "Player")
  const isGeneric = !raw || /^guest(-[A-Z0-9]+)?$/i.test(raw) || /^player$/i.test(raw)
  const display_name = isGeneric ? `Guest-${shortId}` : `${raw}-${shortId}`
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

export function registerAccount({ username, email, password, displayName, lang = 'ta' }) {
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
  const key = usernameOrEmail.toLowerCase()
  const user = findUser((u) => !u.is_guest && (u.username === key || u.email === key))
  if (!user?.password_hash) return null
  if (!bcrypt.compareSync(password, user.password_hash)) return null
  return user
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
