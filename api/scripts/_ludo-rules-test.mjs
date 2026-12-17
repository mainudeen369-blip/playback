import { applyEngine, startEngine, tickEngine } from '../src/_engines.js'

const failures = []
function check(name, ok, detail = '') {
  if (ok) console.log(`PASS ${name}`)
  else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

const players = [
  { userId: 'red', displayName: 'Red' },
  { userId: 'green', displayName: 'Green' },
]

function fresh() {
  return startEngine('ludo', players)
}

function move(state, userId, index) {
  return applyEngine('ludo', state, userId, { type: 'move', index })
}

{
  const state = fresh()
  state.dice = 5
  const blocked = move(state, 'red', 0)
  check('yard token cannot leave without a 6', Boolean(blocked.error), blocked.error)
}

{
  const state = fresh()
  state.dice = 6
  const left = move(state, 'red', 0)
  check('a 6 leaves the yard onto the start square', !left.error && state.tokens.red[0] === 0, left.error || String(state.tokens.red[0]))
  check('a 6 keeps the turn', state.turnId === 'red' && /Roll again/.test(state.message), state.message)
}

{
  const state = fresh()
  state.tokens.red = [54, 57, 57, 57]
  state.dice = 4
  const over = move(state, 'red', 0)
  check('a token cannot overshoot home', Boolean(over.error), over.error)
}

{
  const state = fresh()
  state.tokens.red = [54, 57, 57, 57]
  state.dice = 3
  const home = move(state, 'red', 0)
  check('an exact roll brings a token home', !home.error && state.tokens.red[0] === 57, home.error || String(state.tokens.red[0]))
}

{
  const state = fresh()
  state.tokens.red = [3, -1, -1, -1]
  state.tokens.green = [31, -1, -1, -1]
  state.dice = 2
  const cut = move(state, 'red', 0)
  check(
    'landing on an opponent coin cuts it and sends it home',
    !cut.error && state.tokens.red[0] === 5 && state.tokens.green[0] === -1 && state.captured === true && /sent home/.test(state.message),
    `${cut.error || ''} ${state.tokens.red[0]} ${state.tokens.green[0]} ${state.message}`,
  )
}

{
  const state = fresh()
  state.tokens.red = [6, -1, -1, -1]
  state.tokens.green = [34, -1, -1, -1]
  state.dice = 2
  const safe = move(state, 'red', 0)
  check(
    'a star square does not cut the other coin',
    !safe.error && state.tokens.red[0] === 8 && state.tokens.green[0] === 34 && state.captured === false,
    `${safe.error || ''} ${state.tokens.red[0]} ${state.tokens.green[0]} ${state.captured}`,
  )
}

{
  const state = fresh()
  state.tokens.red = [2, 4, -1, -1]
  state.dice = 2
  const own = move(state, 'red', 0)
  check('landing on your own coin does not send it home', !own.error && state.tokens.red[0] === 4 && state.tokens.red[1] === 4, `${own.error || ''} ${state.tokens.red}`)
}

{
  const state = fresh()
  state.tokens.red = [52, -1, -1, -1]
  state.tokens.green = [10, -1, -1, -1]
  state.dice = 1
  const stretch = move(state, 'red', 0)
  check(
    'home stretch coins cannot be cut',
    !stretch.error && state.tokens.red[0] === 53 && state.tokens.green[0] === 10,
    `${stretch.error || ''} ${state.tokens.red[0]} ${state.tokens.green[0]}`,
  )
}

{
  const state = fresh()
  state.sixes = 2
  const rolled = applyEngine('ludo', state, 'red', { type: 'roll' })
  if (state.dice === 6 || rolled.state?.sixes >= 3 || /Three sixes/.test(state.message)) {
    check('three sixes lose the turn', /Three sixes/.test(state.message) && state.turnId === 'green', state.message)
  } else {
    state.sixes = 2
    state.dice = null
    let saw = false
    for (let i = 0; i < 40 && !saw; i += 1) {
      const next = fresh()
      next.sixes = 2
      applyEngine('ludo', next, 'red', { type: 'roll' })
      if (/Three sixes/.test(next.message)) {
        saw = next.turnId === 'green'
        break
      }
    }
    check('three sixes lose the turn', saw, 'no third six appeared in 40 rolls')
  }
}

{
  const state = fresh()
  state.tokens.red = [57, 57, 57, 54]
  state.dice = 3
  move(state, 'red', 3)
  check('all four coins home wins Ludo', state.over && state.winnerId === 'red', state.message)
}

{
  const state = fresh()
  state.rollUntil = Date.now() - 10
  const changed = tickEngine('ludo', state)
  check('missing the roll timer passes the turn', changed && state.turnId === 'green' && /did not roll/.test(state.message), state.message)
}

{
  const state = fresh()
  state.tokens.red = [3, -1, -1, -1]
  state.tokens.green = [31, 31, -1, -1]
  state.dice = 2
  move(state, 'red', 0)
  check('both opponent coins on that square go home', state.tokens.green[0] === -1 && state.tokens.green[1] === -1, JSON.stringify(state.tokens.green))
}

{
  const state = fresh()
  applyEngine('ludo', state, 'red', { type: 'roll' })
  check('a roll records the face and bumps rollSeq', state.rollSeq === 1 && state.lastDice >= 1 && state.lastDice <= 6, `${state.rollSeq} ${state.lastDice}`)
  if (state.dice != null) {
    check('picking time is armed after a roll with a legal move', Boolean(state.rollUntil), String(state.rollUntil))
  }
}

{
  const state = fresh()
  state.tokens.red = [10, -1, -1, -1]
  state.dice = 3
  state.rollUntil = Date.now() - 5
  const changed = tickEngine('ludo', state)
  check(
    'an unpicked move is played automatically when time is up',
    changed && state.tokens.red[0] === 13 && state.turnId === 'green' && state.dice == null && /Time up/.test(state.message),
    `${JSON.stringify(state.tokens.red)} ${state.turnId} ${state.message}`,
  )
}

{
  const state = fresh()
  state.tokens.red = [10, 20, 30, 40]
  state.dice = 6
  state.rollUntil = Date.now() - 5
  tickEngine('ludo', state)
  check('time-up auto move picks the most advanced coin and a 6 keeps the turn', state.tokens.red[3] === 46 && state.turnId === 'red', JSON.stringify(state.tokens.red))
}

{
  const state = fresh()
  state.tokens.red = [-1, -1, -1, -1]
  state.dice = 6
  state.rollUntil = Date.now() - 5
  tickEngine('ludo', state)
  check('time-up auto move on a 6 leaves the yard', state.tokens.red[0] === 0 && state.turnId === 'red', JSON.stringify(state.tokens.red))
}

{
  const state = fresh()
  state.tokens.red = [3, -1, -1, -1]
  state.tokens.green = [31, -1, -1, -1]
  state.dice = 2
  move(state, 'red', 0)
  const kinds = (state.fx?.events || []).map((e) => e.kind).join(',')
  check(
    'a cut emits winner and victim comedy reactions',
    kinds.includes('ludo.cut') && kinds.includes('ludo.cut_victim') && state.fx.seq >= 1,
    kinds,
  )
}

{
  const state = fresh()
  state.dice = 6
  move(state, 'red', 0)
  check(
    'leaving home emits a leave_home reaction on that coin',
    state.fx?.events?.some((e) => e.kind === 'ludo.leave_home' && e.tokenIndex === 0 && e.pos === 0),
    JSON.stringify(state.fx),
  )
}

if (failures.length) {
  console.error(`\n${failures.length} failure(s)`)
  process.exit(1)
}
console.log('\nAll Ludo rules passed')
