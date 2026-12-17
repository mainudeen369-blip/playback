import bcrypt from 'bcryptjs'
import { nanoid } from 'nanoid'
import { db, findUser, setSetting, upsertUser } from './_db.js'

const reset = process.argv.includes('--reset')
if (reset) db.reset()

const adminUser = 'admin'
const adminPass = 'Playback@369'
const existing =
  findUser((u) => String(u.username || '').toLowerCase() === adminUser) ||
  findUser((u) => u.is_admin && !u.is_guest)
upsertUser({
  id: existing?.id || nanoid(),
  username: adminUser,
  email: existing?.email || 'admin@playback.local',
  password_hash: bcrypt.hashSync(adminPass, 10),
  display_name: existing?.display_name || 'Admin',
  is_guest: 0,
  is_admin: 1,
  points: existing?.points || 0,
  preferred_lang: existing?.preferred_lang || 'en',
  created_at: existing?.created_at || new Date().toISOString(),
})
console.log(existing ? 'Admin password updated' : `Admin created: ${adminUser}`)

setSetting('default_language', 'en')
console.log('Seed complete')
