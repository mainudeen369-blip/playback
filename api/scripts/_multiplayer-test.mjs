import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ONLINE_GAMES, limitsFor } from '../src/_matchLimits.js'

const require = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../app/package.json'))
const { io } = require('socket.io-client')

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = 8791
const base = `http://127.0.0.1:${port}`
const graceMs = 900
const dbDir = mkdtempSync(path.join(tmpdir(), 'playback-mp-'))
const dbPath = path.join(dbDir, 'playback.json')

const failures = []
function check(name, ok, detail = '') {
  if (ok) console.log(`PASS ${name}`)
  else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

async function req(pathname, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${base}${pathname}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

async function guest(name) {
  const { status, data } = await req('/api/auth/guest', { method: 'POST', body: { displayName: name, lang: 'en' } })
  if (status !== 200) throw new Error(`guest failed ${name}`)
  return data
}

function connect(token, code) {
  return new Promise((resolve, reject) => {
    const socket = io(base, { transports: ['websocket'], auth: { token } })
    const timer = setTimeout(() => reject(new Error('socket timeout')), 4000)
    socket.on('connect', () => {
      socket.emit('join-room', code)
    })
    socket.on('room', (room) => {
      if (room?.code === code) {
        clearTimeout(timer)
        resolve(socket)
      }
    })
    socket.on('connect_error', (err) => {
      clearTimeout(timer)
      reject(err)
    })
  })
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitHealth() {
  for (let i = 0; i < 400; i += 1) {
    try {
      const res = await fetch(`${base}/health`)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await sleep(150)
  }
  throw new Error('API did not start')
}

const child = spawn(process.execPath, ['src/index.js'], {
  cwd: root,
  env: {
    ...process.env,
    PORT: String(port),
    JSON_DB_PATH: dbPath,
    DISCONNECT_GRACE_MS: String(graceMs),
    LUDO_ROLL_MS: '8000',
    MATCH_MAX_PLAYERS: '6',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let serverLog = ''
child.stdout.on('data', (chunk) => {
  serverLog += chunk.toString()
})
child.stderr.on('data', (chunk) => {
  serverLog += chunk.toString()
})

try {
  await waitHealth()
  const settings = await req('/api/settings/public')
  check('max players is 6', settings.data.matchMaxPlayers === 6, JSON.stringify(settings.data.matchMaxPlayers))
  check('disconnect grace is published', settings.data.disconnectGraceMs === graceMs)

  const host = await guest('HostOne')
  const players = [host]
  for (let i = 2; i <= 8; i += 1) players.push(await guest(`Player${i}`))

  for (const game of ONLINE_GAMES) {
    const { min, max } = limitsFor(game)
    const created = await req('/api/rooms', { method: 'POST', token: host.token, body: { game } })
    check(`${game} create`, created.status === 200 && created.data.room?.game === game, created.data.error)
    const code = created.data.room.code
    const tooSoon = await req(`/api/rooms/${code}/start`, { method: 'POST', token: host.token, body: {} })
    check(`${game} start below min rejected`, tooSoon.status === 400, tooSoon.data.error)

    const second = await req(`/api/rooms/${code}/join`, { method: 'POST', token: players[1].token })
    check(`${game} second player joins`, second.status === 200 && second.data.room?.status === 'lobby', second.data.error)
    const third = await req(`/api/rooms/${code}/join`, { method: 'POST', token: players[2].token })
    check(`${game} lobby stays open after second player`, third.status === 200 && third.data.room?.status === 'lobby' && third.data.room.players.length === 3, third.data.error)

    for (let i = 3; i < max; i += 1) {
      const joined = await req(`/api/rooms/${code}/join`, { method: 'POST', token: players[i].token })
      check(`${game} join seat ${i + 1}`, joined.status === 200, joined.data.error)
    }
    const seventh = await req(`/api/rooms/${code}/join`, { method: 'POST', token: players[7].token })
    check(`${game} 7th player rejected`, seventh.status === 400 && /full/i.test(seventh.data.error || ''), seventh.data.error)

    const sockets = []
    for (let i = 0; i < max; i += 1) sockets.push(await connect(players[i].token, code))
    const started = await req(`/api/rooms/${code}/start`, { method: 'POST', token: host.token, body: {} })
    check(`${game} start at max`, started.status === 200 && started.data.room?.status !== 'lobby', started.data.error || started.data.room?.status)
    await sleep(graceMs + 400)
    const still = await req(`/api/rooms/${code}`, { token: host.token })
    check(`${game} stays in play after grace window while players remain`, still.data.room?.status !== 'finished' && still.data.room?.status !== 'result' && still.data.room?.players.every((p) => !p.lost), still.data.room?.status)

    if (game !== 'raja-rani') {
      const wrong = await req(`/api/rooms/${code}/action`, {
        method: 'POST',
        token: players[1].token,
        body: { type: 'roll' },
      })
      const turnId = started.data.room?.payload?.match?.turnId
      if (turnId && turnId !== players[1].user.id && ['snakes-ladders', 'ludo', 'game-21', 'tic-tac-toe', 'book-cricket'].includes(game)) {
        check(`${game} wrong player action rejected`, wrong.status === 400, wrong.data.error)
      } else {
        check(`${game} action endpoint responds`, wrong.status === 200 || wrong.status === 400)
      }
    }

    const leaver = players[1]
    const left = await req(`/api/rooms/${code}/leave`, { method: 'POST', token: leaver.token })
    const afterLeave = await req(`/api/rooms/${code}`, { token: host.token })
    const lost = afterLeave.data.room?.players.find((p) => p.userId === leaver.user.id)
    check(`${game} leave marks lost`, left.status === 200 && lost?.lost === true && lost?.lostReason === 'leave', JSON.stringify(lost))

    for (const socket of sockets) socket.disconnect()
  }

  const dropHost = await guest('DropHost')
  const dropGuest = await guest('DropGuest')
  const dropRoom = await req('/api/rooms', { method: 'POST', token: dropHost.token, body: { game: 'snakes-ladders' } })
  const dropCode = dropRoom.data.room.code
  await req(`/api/rooms/${dropCode}/join`, { method: 'POST', token: dropGuest.token })
  const hostSocket = await connect(dropHost.token, dropCode)
  let guestSocket = await connect(dropGuest.token, dropCode)
  const dropStart = await req(`/api/rooms/${dropCode}/start`, { method: 'POST', token: dropHost.token })
  check('snakes start for disconnect', dropStart.status === 200, dropStart.data.error)

  guestSocket.disconnect()
  await sleep(200)
  const early = await req(`/api/rooms/${dropCode}`, { token: dropHost.token })
  const earlySeat = early.data.room.players.find((p) => p.userId === dropGuest.user.id)
  check('brief drop while recently seen does not lose immediately', earlySeat?.lost !== true, JSON.stringify(earlySeat))

  guestSocket = await connect(dropGuest.token, dropCode)
  await req(`/api/rooms/${dropCode}`, { token: dropGuest.token })
  await sleep(150)
  const back = await req(`/api/rooms/${dropCode}`, { token: dropHost.token })
  const returned = back.data.room.players.find((p) => p.userId === dropGuest.user.id)
  check('reconnect inside grace stays in match', returned?.lost !== true && !returned?.graceUntil, JSON.stringify(returned))

  guestSocket.disconnect()
  await sleep(8500)
  const during = await req(`/api/rooms/${dropCode}`, { token: dropHost.token })
  const dropping = during.data.room.players.find((p) => p.userId === dropGuest.user.id)
  check('disconnect starts grace timer', Boolean(dropping?.graceUntil) && dropping.lost !== true, JSON.stringify(dropping))
  check('grace timer still in the future', (dropping?.graceUntil || 0) > Date.now() - 50)
  await sleep(graceMs + 700)
  const expired = await req(`/api/rooms/${dropCode}`, { token: dropHost.token })
  const gone = expired.data.room.players.find((p) => p.userId === dropGuest.user.id)
  check('disconnect past grace loses', gone?.lost === true && gone?.lostReason === 'disconnect', JSON.stringify(gone))
  check('remaining player wins after disconnect loss', expired.data.room.status === 'finished' && expired.data.room.payload?.match?.winnerId === dropHost.user.id, expired.data.room.status)
  hostSocket.disconnect()

  const rajaHost = await guest('RajaHost')
  const rajaFriends = []
  for (let i = 0; i < 3; i += 1) rajaFriends.push(await guest(`Raja${i}`))
  const raja = await req('/api/rooms', { method: 'POST', token: rajaHost.token, body: { game: 'raja-rani', rounds: 1 } })
  const rajaCode = raja.data.room.code
  await req(`/api/rooms/${rajaCode}/join`, { method: 'POST', token: rajaFriends[0].token })
  await req(`/api/rooms/${rajaCode}/join`, { method: 'POST', token: rajaFriends[1].token })
  const rajaEarly = await req(`/api/rooms/${rajaCode}/start`, { method: 'POST', token: rajaHost.token })
  check('raja start needs 4', rajaEarly.status === 400)
  await req(`/api/rooms/${rajaCode}/join`, { method: 'POST', token: rajaFriends[2].token })
  const rajaSockets = [await connect(rajaHost.token, rajaCode)]
  for (const friend of rajaFriends) rajaSockets.push(await connect(friend.token, rajaCode))
  const rajaStart = await req(`/api/rooms/${rajaCode}/start`, { method: 'POST', token: rajaHost.token })
  check('raja start with 4', rajaStart.status === 200 && rajaStart.data.room.status === 'dealing', rajaStart.data.error)
  const rajaLeave = await req(`/api/rooms/${rajaCode}/leave`, { method: 'POST', token: rajaFriends[0].token })
  const rajaAfter = await req(`/api/rooms/${rajaCode}`, { token: rajaHost.token })
  const rajaLost = rajaAfter.data.room.players.find((p) => p.userId === rajaFriends[0].user.id)
  check('raja leave marks lost', rajaLeave.status === 200 && rajaLost?.lost === true, JSON.stringify(rajaLost))
  check('raja match ends when fewer than 4 remain', rajaAfter.data.room.status === 'result' && rajaAfter.data.room.payload?.matchComplete, rajaAfter.data.room.status)
  for (const socket of rajaSockets) socket.disconnect()

  const lobbyHost = await guest('LobbyHost')
  const lobbyGuest = await guest('LobbyGuest')
  const lobby = await req('/api/rooms', { method: 'POST', token: lobbyHost.token, body: { game: 'ludo' } })
  await req(`/api/rooms/${lobby.data.room.code}/join`, { method: 'POST', token: lobbyGuest.token })
  const lobbyLeave = await req(`/api/rooms/${lobby.data.room.code}/leave`, { method: 'POST', token: lobbyGuest.token })
  const lobbyAfter = await req(`/api/rooms/${lobby.data.room.code}`, { token: lobbyHost.token })
  check('lobby leave removes player without a match loss', lobbyLeave.status === 200 && lobbyAfter.data.room.players.length === 1 && lobbyAfter.data.room.status === 'lobby')

  const openHost = await guest('OpenHost')
  const openA = await guest('OpenA')
  const openB = await guest('OpenB')
  const openRoom = await req('/api/rooms', { method: 'POST', token: openHost.token, body: { game: 'hangman' } })
  await req(`/api/rooms/${openRoom.data.room.code}/join`, { method: 'POST', token: openA.token })
  const openJoin = await req(`/api/rooms/${openRoom.data.room.code}/join`, { method: 'POST', token: openB.token })
  check('link join stays open after second player while host remains', openJoin.status === 200 && openJoin.data.room.status === 'lobby' && openJoin.data.room.players.length === 3, openJoin.data.error)
  const hostLeave = await req(`/api/rooms/${openRoom.data.room.code}/leave`, { method: 'POST', token: openHost.token })
  const late = await guest('LateFriend')
  const closedJoin = await req(`/api/rooms/${openRoom.data.room.code}/join`, { method: 'POST', token: late.token })
  check('host leave closes room to new link joins', hostLeave.status === 200 && closedJoin.status === 400, closedJoin.data.error)

  const liveHost = await guest('LiveHost')
  const liveGuest = await guest('LiveGuest')
  const liveRoom = await req('/api/rooms', { method: 'POST', token: liveHost.token, body: { game: 'tic-tac-toe' } })
  await req(`/api/rooms/${liveRoom.data.room.code}/join`, { method: 'POST', token: liveGuest.token })
  await req(`/api/rooms/${liveRoom.data.room.code}`, { token: liveHost.token })
  await req(`/api/rooms/${liveRoom.data.room.code}`, { token: liveGuest.token })
  const liveStart = await req(`/api/rooms/${liveRoom.data.room.code}/start`, { method: 'POST', token: liveHost.token })
  check('http players can start without a socket', liveStart.status === 200 && liveStart.data.room.status === 'playing', liveStart.data.error)
  const until = Date.now() + graceMs + 9000
  while (Date.now() < until) {
    await req(`/api/rooms/${liveRoom.data.room.code}`, { token: liveHost.token })
    await req(`/api/rooms/${liveRoom.data.room.code}`, { token: liveGuest.token })
    await sleep(700)
  }
  const liveAfter = await req(`/api/rooms/${liveRoom.data.room.code}`, { token: liveHost.token })
  check('polling players stay in the match past the old false forfeit', liveAfter.data.room.status === 'playing' && liveAfter.data.room.players.every((p) => !p.lost), JSON.stringify(liveAfter.data.room.players))

  const rematchHost = await guest('RematchHost')
  const rematchGuest = await guest('RematchGuest')
  const rematchRoom = await req('/api/rooms', { method: 'POST', token: rematchHost.token, body: { game: 'game-21' } })
  await req(`/api/rooms/${rematchRoom.data.room.code}/join`, { method: 'POST', token: rematchGuest.token })
  const ready = await req(`/api/rooms/${rematchRoom.data.room.code}/ready`, { method: 'POST', token: rematchGuest.token, body: { ready: true } })
  check('player can mark ready', ready.status === 200 && ready.data.room.players.find((p) => p.userId === rematchGuest.user.id)?.ready === true, ready.data.error)
  await req(`/api/rooms/${rematchRoom.data.room.code}`, { token: rematchHost.token })
  await req(`/api/rooms/${rematchRoom.data.room.code}`, { token: rematchGuest.token })
  await req(`/api/rooms/${rematchRoom.data.room.code}/start`, { method: 'POST', token: rematchHost.token })
  await req(`/api/rooms/${rematchRoom.data.room.code}/leave`, { method: 'POST', token: rematchGuest.token })
  const guestRematch = await req(`/api/rooms/${rematchRoom.data.room.code}/rematch`, { method: 'POST', token: rematchGuest.token })
  check('only host can rematch', guestRematch.status === 400, guestRematch.data.error)
  const again = await req(`/api/rooms/${rematchRoom.data.room.code}/rematch`, { method: 'POST', token: rematchHost.token })
  check('rematch returns same players to lobby', again.status === 200 && again.data.room.status === 'lobby' && again.data.room.players.length === 2 && again.data.room.players.every((p) => !p.lost), again.data.error || again.data.room?.status)
  const restart = await req(`/api/rooms/${rematchRoom.data.room.code}/start`, { method: 'POST', token: rematchHost.token })
  check('same room can start again after rematch', restart.status === 200 && restart.data.room.status === 'playing', restart.data.error)

  const below = await req('/api/rooms', { method: 'POST', token: lobbyHost.token, body: { game: 'tic-tac-toe' } })
  const belowStart = await req(`/api/rooms/${below.data.room.code}/start`, { method: 'POST', token: lobbyHost.token })
  check('two-player game cannot start alone', belowStart.status === 400)

  const ludoHost = await guest('LudoHost')
  const ludoGuest = await guest('LudoGuest')
  const ludoRoom = await req('/api/rooms', { method: 'POST', token: ludoHost.token, body: { game: 'ludo' } })
  await req(`/api/rooms/${ludoRoom.data.room.code}/join`, { method: 'POST', token: ludoGuest.token })
  const ludoStart = await req(`/api/rooms/${ludoRoom.data.room.code}/start`, { method: 'POST', token: ludoHost.token })
  check('ludo starts with 2 players', ludoStart.status === 200 && ludoStart.data.room.status === 'playing' && ludoStart.data.room.players.length === 2, ludoStart.data.error)
  const ludoCode = ludoRoom.data.room.code
  const firstTurn = ludoStart.data.room.payload.match.turnId
  check('ludo roll timer starts', Number(ludoStart.data.room.payload.match.rollUntil) > Date.now(), String(ludoStart.data.room.payload.match.rollUntil))
  const rolled = await req(`/api/rooms/${ludoCode}/action`, { method: 'POST', token: ludoHost.token, body: { type: 'roll' } })
  check('ludo roll before timeout stays in play', rolled.status === 200 && !String(rolled.data.room?.payload?.match?.message || '').includes('did not roll'), rolled.data.error || rolled.data.room?.payload?.match?.message)

  const idleHost = await guest('IdleHost')
  const idleGuest = await guest('IdleGuest')
  const idleRoom = await req('/api/rooms', { method: 'POST', token: idleHost.token, body: { game: 'ludo' } })
  await req(`/api/rooms/${idleRoom.data.room.code}/join`, { method: 'POST', token: idleGuest.token })
  const idleStart = await req(`/api/rooms/${idleRoom.data.room.code}/start`, { method: 'POST', token: idleHost.token })
  const idleTurn = idleStart.data.room.payload.match.turnId
  await sleep(8600)
  const idleAfter = await req(`/api/rooms/${idleRoom.data.room.code}`, { token: idleHost.token })
  const idleMatch = idleAfter.data.room?.payload?.match
  check(
    'ludo turn passes if nobody rolls in time',
    idleAfter.status === 200 && idleMatch?.turnId && idleMatch.turnId !== idleTurn && String(idleMatch.message || '').includes('did not roll'),
    `${idleMatch?.turnId} ${idleMatch?.message}`,
  )
  check('ludo first turn belonged to host', idleTurn === idleHost.user.id && firstTurn === ludoHost.user.id)

  const snakeHost = await guest('SnakeHost')
  const snakeGuest = await guest('SnakeGuest')
  const snakeRoom = await req('/api/rooms', { method: 'POST', token: snakeHost.token, body: { game: 'snakes-ladders' } })
  await req(`/api/rooms/${snakeRoom.data.room.code}/join`, { method: 'POST', token: snakeGuest.token })
  const snakeStart = await req(`/api/rooms/${snakeRoom.data.room.code}/start`, { method: 'POST', token: snakeHost.token })
  check('snakes starts with 2 players', snakeStart.status === 200 && snakeStart.data.room.status === 'playing' && snakeStart.data.room.players.length === 2, snakeStart.data.error)
} catch (err) {
  failures.push(err instanceof Error ? err.message : String(err))
  console.error(err)
  console.error(serverLog)
} finally {
  child.kill()
  try {
    rmSync(dbDir, { recursive: true, force: true })
  } catch {
    /* temp cleanup */
  }
}

if (failures.length) {
  console.error(`\n${failures.length} failure(s)`)
  process.exit(1)
}
console.log('\nAll multiplayer scenarios passed')
