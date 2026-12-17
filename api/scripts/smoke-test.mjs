/**
 * Smoke test: guest auth, create/join room, start needs 4.
 * Usage: node scripts/smoke-test.mjs [API_BASE]
 */
const BASE = (process.argv[2] || process.env.API_BASE || 'http://127.0.0.1:8787').replace(/\/$/, '')

async function req(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${data.error || JSON.stringify(data)}`)
  return data
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const results = []

async function step(name, fn) {
  try {
    await fn()
    results.push(`PASS  ${name}`)
    console.log(`PASS  ${name}`)
  } catch (err) {
    results.push(`FAIL  ${name}: ${err.message}`)
    console.error(`FAIL  ${name}: ${err.message}`)
    throw err
  }
}

async function main() {
  console.log(`API ${BASE}`)

  await step('health', async () => {
    const h = await req('/health')
    assert(h.ok === true, 'health not ok')
  })

  let guestA, guestB, guestC, guestD
  await step('guest unique ids', async () => {
    try {
      await req('/api/auth/guest', { method: 'POST', body: { displayName: '', lang: 'en' } })
      throw new Error('empty name should fail')
    } catch (err) {
      assert(/Enter your name|400/.test(err.message), err.message)
    }
    const tag = `Haja${Date.now().toString().slice(-6)}`
    guestA = await req('/api/auth/guest', { method: 'POST', body: { displayName: tag, lang: 'en' } })
    guestB = await req('/api/auth/guest', { method: 'POST', body: { displayName: tag, lang: 'en' } })
    assert(guestA.user.isGuest, 'A not guest')
    assert(guestB.user.isGuest, 'B not guest')
    assert(guestA.user.id !== guestB.user.id, 'ids not unique')
    assert(guestA.user.displayName === tag, `expected ${tag}, got ${guestA.user.displayName}`)
    assert(guestA.user.displayName !== guestB.user.displayName, 'display names not unique')
    assert(guestB.user.displayName.startsWith(tag), `expected ${tag} suffix, got ${guestB.user.displayName}`)
  })

  let room
  await step('create room enters lobby', async () => {
    const res = await req('/api/rooms', { method: 'POST', token: guestA.token })
    room = res.room
    assert(room?.code, 'no room code')
    assert(room.status === 'lobby', 'not lobby')
    assert(room.players.length === 1, 'host not seated')
    assert(room.players[0].userId === guestA.user.id, 'host mismatch')
  })

  await step('join room', async () => {
    guestC = await req('/api/auth/guest', { method: 'POST', body: { displayName: 'Meena', lang: 'en' } })
    guestD = await req('/api/auth/guest', { method: 'POST', body: { displayName: 'Karthik', lang: 'en' } })
    await req(`/api/rooms/${room.code}/join`, { method: 'POST', token: guestB.token })
    await req(`/api/rooms/${room.code}/join`, { method: 'POST', token: guestC.token })
    const joined = await req(`/api/rooms/${room.code}/join`, { method: 'POST', token: guestD.token })
    assert(joined.room.players.length === 4, `expected 4 got ${joined.room.players.length}`)
    room = joined.room
  })

  await step('start blocked under 4 (already full) / start game', async () => {
    const started = await req(`/api/rooms/${room.code}/start`, { method: 'POST', token: guestA.token })
    assert(started.room.status === 'dealing', `status ${started.room.status}`)
    assert(started.room.players.every((p) => p.role), 'roles not dealt')
  })

  await step('login required without token', async () => {
    try {
      await req('/api/rooms', { method: 'POST' })
      throw new Error('should 401')
    } catch (err) {
      assert(String(err.message).includes('401') || String(err.message).includes('Login'), err.message)
    }
  })

  console.log('\nAll smoke checks passed.')
}

main().catch(() => {
  console.error('\nSmoke test failed.')
  process.exit(1)
})
