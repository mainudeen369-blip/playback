import bcrypt from 'bcryptjs'
import { nanoid } from 'nanoid'
import { db, findUser, setSetting, upsertUser } from './db.js'

const reset = process.argv.includes('--reset')
if (reset) db.reset()

const adminUser = process.env.ADMIN_USER || 'admin'
const adminPass = process.env.ADMIN_PASS || 'playback123'
const existing = findUser((u) => u.username === adminUser)
if (!existing) {
  upsertUser({
    id: nanoid(),
    username: adminUser,
    email: 'admin@playback.local',
    password_hash: bcrypt.hashSync(adminPass, 10),
    display_name: 'Admin',
    is_guest: 0,
    is_admin: 1,
    points: 0,
    preferred_lang: 'en',
    created_at: new Date().toISOString(),
  })
  console.log(`Admin created: ${adminUser} / ${adminPass}`)
} else {
  console.log('Admin already exists')
}

setSetting('default_language', 'en')
console.log('Seed complete')
