import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = 8792
const base = `http://127.0.0.1:${port}`
const dbPath = path.join(mkdtempSync(path.join(tmpdir(), 'playback-ludo-')), 'playback.json')
const ROLL_MS = 1500

const failures = []
function check(name, ok, detail = '') {
  if (ok) console.log(`PASS ${name}`)
  else {
    failures.push(name)
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function req(pathname, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${base}${pathname}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  return { status: res.status, data: await res.json().catch(() => ({})) }
}

const child = spawn(process.execPath, ['src/index.js'], {
  cwd: root,
  env: { ...process.env, PORT: String(port), JSON_DB_PATH: dbPath, DISCONNECT_GRACE_MS: '600000', LUDO_ROLL_MS: String(ROLL_MS), MATCH_MAX_PLAYERS: '6' },
  stdio: 'ignore',
})

async function main() {
  for (let i = 0; i < 400; i += 1) {
    try {
      if ((await fetch(`${base}/health`)).ok) break
    } catch {
      /* retry */
    }
    await sleep(150)
  }

  const names = ['Ann', 'Ben', 'Cy', 'Di']
  const players = []
  for (const name of names) {
    const { data } = await req('/api/auth/guest', { method: 'POST', body: { displayName: name, lang: 'en' } })
    players.push({ ...data, name })
  }
  const host = players[0]
  const created = await req('/api/rooms', { method: 'POST', token: host.token, body: { game: 'ludo' } })
  const code = created.data.room.code
  for (const p of players.slice(1)) await req(`/api/rooms/${code}/join`, { method: 'POST', token: p.token })
  const started = await req(`/api/rooms/${code}/start`, { method: 'POST', token: host.token, body: {} })
  check('4-player Ludo starts', started.status === 200 && started.data.room.status === 'playing')

  const byId = Object.fromEntries(players.map((p) => [p.user.id, p]))
  const alive = async () => {
    await Promise.all(players.map((p) => req(`/api/rooms/${code}`, { token: p.token })))
  }

  let lastRev = 0
  let revOk = true
  let clockOk = true
  let rollsOk = true
  let movesOk = true
  let rolls = 0
  let moves = 0
  let cuts = 0
  const noteRoom = (room) => {
    if (room.rev < lastRev) revOk = false
    lastRev = Math.max(lastRev, room.rev)
    if (Math.abs(room.serverNow - Date.now()) > 3000) clockOk = false
  }

  const end = Date.now() + 70_000
  while (Date.now() < end) {
    await alive()
    const { data } = await req(`/api/rooms/${code}`, { token: host.token })
    noteRoom(data.room)
    const match = data.room.payload.match
    if (data.room.status === 'finished') break
    const actor = byId[match.turnId]
    if (match.dice == null) {
      const before = match.rollSeq || 0
      const res = await req(`/api/rooms/${code}/action`, { method: 'POST', token: actor.token, body: { type: 'roll' } })
      if (res.status !== 200) {
        rollsOk = false
        console.error('roll failed', res.status, res.data)
        continue
      }
      noteRoom(res.data.room)
      const next = res.data.room.payload.match
      rolls += 1
      if (!(next.rollSeq > before && next.lastDice >= 1 && next.lastDice <= 6)) rollsOk = false
    } else {
      const mine = match.tokens[match.turnId]
      const legal = mine.map((pos, i) => (pos === 57 ? -1 : pos === -1 ? (match.dice === 6 ? i : -1) : pos + match.dice <= 57 ? i : -1)).filter((i) => i >= 0)
      if (!legal.length) {
        movesOk = false
        console.error('dice set but nothing legal', match)
        break
      }
      const res = await req(`/api/rooms/${code}/action`, { method: 'POST', token: actor.token, body: { type: 'move', index: legal[Math.floor(Math.random() * legal.length)] } })
      if (res.status !== 200) {
        movesOk = false
        console.error('move failed', res.status, res.data)
        continue
      }
      noteRoom(res.data.room)
      moves += 1
      if (res.data.room.payload.match.captured) cuts += 1
    }
  }
  console.log(`played ${rolls} rolls, ${moves} moves, ${cuts} cuts`)
  check('every roll returned a face and a new rollSeq', rollsOk)
  check('every legal move was accepted', movesOk)
  check('room revision never goes backwards', revOk)
  check('server clock is sent with every room', clockOk)
  check('a long game plays without errors', rolls + moves > 40, `${rolls + moves} actions`)

  // Stall scenarios: nobody acts, the server must keep the game moving.
  const room0 = (await req(`/api/rooms/${code}`, { token: host.token })).data.room
  if (room0.status === 'playing') {
    const match0 = room0.payload.match
    await sleep(ROLL_MS + 500)
    await alive()
    const room1 = (await req(`/api/rooms/${code}`, { token: host.token })).data.room
    const match1 = room1.payload.match
    check('an idle turn is passed or auto-played by the server', match1.turnId !== match0.turnId || (match1.rollSeq || 0) !== (match0.rollSeq || 0) || match1.message !== match0.message, match1.message)
  }

  // Roll then do nothing: the move is played for the player after the timer.
  const fresh = (await req(`/api/rooms/${code}`, { token: host.token })).data.room
  if (fresh.status === 'playing') {
    let tries = 0
    let stalled = false
    while (tries < 40 && !stalled) {
      tries += 1
      await alive()
      const room = (await req(`/api/rooms/${code}`, { token: host.token })).data.room
      const match = room.payload.match
      const actor = byId[match.turnId]
      if (match.dice != null) {
        stalled = true
        break
      }
      const roll = await req(`/api/rooms/${code}/action`, { method: 'POST', token: actor.token, body: { type: 'roll' } })
      if (roll.status === 200 && roll.data.room.payload.match.dice != null) {
        const snapshot = JSON.stringify(roll.data.room.payload.match.tokens)
        await sleep(ROLL_MS + 600)
        await alive()
        const after = (await req(`/api/rooms/${code}`, { token: host.token })).data.room.payload.match
        check('a rolled-but-unplayed move is auto-played after the timer', after.dice == null && JSON.stringify(after.tokens) !== snapshot, after.message)
        stalled = true
      }
    }
  }
}

try {
  await main()
} finally {
  child.kill()
}

if (failures.length) {
  console.error(`\n${failures.length} failure(s)`)
  process.exit(1)
}
console.log('\nOnline Ludo simulation passed')
process.exit(0)

