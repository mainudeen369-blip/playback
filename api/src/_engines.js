import { ONLINE_GAMES } from './_matchLimits.js'

const HANGMAN_WORDS = [
  'KITE', 'CHALK', 'MARBLE', 'LADDER', 'SNAKE', 'PAPER', 'MEMORY', 'POLICE',
  'CRICKET', 'CHARADE', 'LAGORI', 'LUDO', 'HANGMAN', 'TERRACE',
]
const CHARADE_WORDS = [
  { word: 'Kite', mime: 'Hold a string and look up' },
  { word: 'Book Cricket', mime: 'Open a book and count runs' },
  { word: 'Hopscotch', mime: 'Hop on one foot' },
  { word: 'Ludo', mime: 'Roll a dice and walk tokens' },
  { word: 'Lagori', mime: 'Throw at a stone tower' },
  { word: 'Marbles', mime: 'Flick with a thumb' },
  { word: 'Paper Football', mime: 'Flick a folded triangle' },
  { word: 'Memory', mime: 'Flip two cards' },
  { word: 'Charades', mime: 'Wave arms, no talking' },
]
const SNAKES = {
  4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91,
  17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78,
}
const LUDO_START = [0, 26, 13, 39, 8, 34]
const LUDO_ROLL_MS = Math.max(1000, Number(process.env.LUDO_ROLL_MS || 15000))

function armLudoRoll(state) {
  state.rollUntil = Date.now() + LUDO_ROLL_MS
}

function pushFx(state, events) {
  if (!events?.length) return
  state.fxSeq = (state.fxSeq || 0) + 1
  state.fx = { seq: state.fxSeq, at: Date.now(), events }
}

function ludoLegalIndexes(state, userId) {
  return (state.tokens?.[userId] || []).map((pos, i) => (ludoCanMove(pos, state.dice) ? i : -1)).filter((i) => i >= 0)
}

function ludoBestIndex(state, userId) {
  const options = ludoLegalIndexes(state, userId)
  const out = options.find((i) => state.tokens[userId][i] === -1)
  if (out != null) return out
  return [...options].sort((a, b) => state.tokens[userId][b] - state.tokens[userId][a])[0]
}

function ludoDoMove(state, userId, index, prefix) {
  const tokens = state.tokens[userId]
  const leftHome = tokens[index] === -1
  if (leftHome) tokens[index] = 0
  else tokens[index] += state.dice
  const playerIndex = state.order.indexOf(userId)
  const abs = ludoAbs(playerIndex, tokens[index])
  const cutNames = []
  const victims = []
  if (abs != null && !SAFE_ABS.has(abs)) {
    state.order.forEach((otherId, otherIndex) => {
      if (otherId === userId) return
      let hit = false
      state.tokens[otherId] = state.tokens[otherId].map((pos, tokenIndex) => {
        if (ludoAbs(otherIndex, pos) === abs) {
          hit = true
          victims.push({ playerId: otherId, tokenIndex, pos: -1 })
          return -1
        }
        return pos
      })
      if (hit) cutNames.push(state.names[otherId] || 'Player')
    })
  }
  const cutText = cutNames.length ? ` Cut ${cutNames.join(' and ')}. Coin sent home.` : ''
  const won = tokens.every((pos) => pos === 57)
  const extra = state.dice === 6
  const events = []
  if (leftHome) events.push({ kind: 'ludo.leave_home', playerId: userId, tokenIndex: index, pos: 0 })
  else if (abs != null && SAFE_ABS.has(abs)) {
    events.push({ kind: 'ludo.star', playerId: userId, tokenIndex: index, pos: tokens[index] })
  }
  if (tokens[index] === 57) events.push({ kind: 'ludo.home', playerId: userId, tokenIndex: index, pos: 57 })
  if (victims.length) {
    events.push({ kind: 'ludo.cut', playerId: userId, tokenIndex: index, pos: tokens[index] })
    victims.forEach((victim) => events.push({ kind: 'ludo.cut_victim', ...victim }))
  }
  if (won) events.push({ kind: 'ludo.win', playerId: userId, at: 'center' })
  pushFx(state, events)
  state.dice = null
  state.captured = cutNames.length > 0
  if (won) {
    state.over = true
    state.winnerId = userId
    state.rollUntil = null
    state.message = `${prefix}${state.names[userId]} brought every token home.${cutText}`
  } else if (!extra) {
    state.sixes = 0
    state.turnId = nextAlive(state, userId)
    state.message = `${prefix}Next player.${cutText}`
    armLudoRoll(state)
  } else {
    state.message = `${prefix}Six. Roll again.${cutText}`
    armLudoRoll(state)
  }
}

function skipLudoRoll(state) {
  const who = state.turnId
  state.dice = null
  state.sixes = 0
  state.turnId = nextAlive(state, who)
  state.message = `${state.names?.[who] || 'Player'} did not roll. Next player.`
  if (state.over) state.rollUntil = null
  else armLudoRoll(state)
}
const SAFE_ABS = new Set([0, 8, 13, 21, 26, 34, 39, 47])
const MEMORY_FACES = ['KITE', 'CHALK', 'LUDO', 'SNAKE', 'PAPER', 'MARBLE', 'LAGORI', 'HOP']

function shuffle(items) {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

function aliveIds(state) {
  return state.order.filter((id) => !state.lost[id])
}

function nextAlive(state, fromId) {
  const start = Math.max(0, state.order.indexOf(fromId))
  for (let step = 1; step <= state.order.length; step += 1) {
    const id = state.order[(start + step) % state.order.length]
    if (!state.lost[id]) return id
  }
  return fromId
}

function finishIfLast(state) {
  const left = aliveIds(state)
  if (left.length === 1) {
    state.winnerId = left[0]
    state.over = true
    state.message = 'Last player standing wins.'
  } else if (left.length === 0) {
    state.over = true
    state.message = 'No players left.'
  }
  return state
}

function ensureTurnAlive(state) {
  if (state.over) return
  if (state.lost[state.turnId]) state.turnId = nextAlive(state, state.turnId)
}

function baseState(players) {
  const order = players.map((p) => p.userId)
  return {
    order,
    turnId: order[0],
    lost: {},
    winnerId: null,
    over: false,
    message: '',
  }
}

function scoreMap(order) {
  return Object.fromEntries(order.map((id) => [id, 0]))
}

function dotsSize(count) {
  if (count <= 2) return 4
  if (count <= 4) return 5
  return 6
}

function fourSize(count) {
  return count <= 2 ? { cols: 7, rows: 6 } : { cols: 8, rows: 7 }
}

function tttSpec(count) {
  if (count <= 2) return { size: 3, win: 3 }
  if (count === 3) return { size: 4, win: 4 }
  return { size: 5, win: 4 }
}

function marksFor(order) {
  return ['X', 'O', '△', '□', '★', '●'].slice(0, order.length)
}

function lineWinner(board, size, win, mark) {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]]
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      for (const [dr, dc] of dirs) {
        let ok = true
        for (let k = 0; k < win; k += 1) {
          const rr = r + dr * k
          const cc = c + dc * k
          if (rr < 0 || cc < 0 || rr >= size || cc >= size || board[rr * size + cc] !== mark) {
            ok = false
            break
          }
        }
        if (ok) return true
      }
    }
  }
  return false
}

function fourWinner(grid, rows, cols, row, col, mark) {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]]
  for (const [dr, dc] of dirs) {
    let n = 1
    for (const sign of [1, -1]) {
      let r = row + dr * sign
      let c = col + dc * sign
      while (r >= 0 && c >= 0 && r < rows && c < cols && grid[r][c] === mark) {
        n += 1
        r += dr * sign
        c += dc * sign
      }
    }
    if (n >= 4) return true
  }
  return false
}

function hangmanMask(word, guessed) {
  return word.split('').map((ch) => (guessed.includes(ch) ? ch : '_')).join('')
}

function ludoAbs(playerIndex, pos) {
  if (pos < 0 || pos > 50) return null
  return (LUDO_START[playerIndex] + pos) % 52
}

function ludoCanMove(tokenPos, dice) {
  if (tokenPos === 57) return false
  if (tokenPos === -1) return dice === 6
  return tokenPos + dice <= 57
}

export function startEngine(game, players) {
  if (!ONLINE_GAMES.includes(game) || game === 'raja-rani') {
    throw new Error('No engine for this game')
  }
  const state = baseState(players)
  const ids = state.order
  state.names = Object.fromEntries(players.map((p) => [p.userId, p.displayName]))

  if (game === 'finger-cricket') {
    state.scores = scoreMap(ids)
    state.out = {}
    state.batted = {}
    state.batterId = ids[0]
    state.bowlerId = ids[1]
    state.picks = {}
    state.innings = 1
    state.message = 'Batter and bowler pick 1 to 6.'
  } else if (game === 'book-cricket') {
    state.scores = scoreMap(ids)
    state.out = {}
    state.lastPage = null
    state.message = 'Open a page. 0 is out.'
  } else if (game === 'dots-boxes') {
    const n = dotsSize(ids.length)
    state.dots = n
    state.h = Array.from({ length: n }, () => Array(n - 1).fill(null))
    state.v = Array.from({ length: n - 1 }, () => Array(n).fill(null))
    state.boxes = Array.from({ length: n - 1 }, () => Array(n - 1).fill(null))
    state.scores = scoreMap(ids)
    state.message = 'Draw one line.'
  } else if (game === 'sps') {
    state.scores = scoreMap(ids)
    state.throws = {}
    state.round = 1
    state.rounds = 5
    state.message = 'Throw stone, paper, or scissors.'
  } else if (game === 'tic-tac-toe') {
    const spec = tttSpec(ids.length)
    state.size = spec.size
    state.win = spec.win
    state.marks = Object.fromEntries(ids.map((id, i) => [id, marksFor(ids)[i]]))
    state.board = Array(spec.size * spec.size).fill(null)
    state.message = `Make a line of ${spec.win}.`
  } else if (game === 'game-21') {
    state.count = 0
    state.message = 'Say 1, 2, or 3 numbers. 21 is out.'
  } else if (game === 'connect-four') {
    const spec = fourSize(ids.length)
    state.cols = spec.cols
    state.rows = spec.rows
    state.marks = Object.fromEntries(ids.map((id, i) => [id, marksFor(ids)[i]]))
    state.grid = Array.from({ length: spec.rows }, () => Array(spec.cols).fill(null))
    state.message = 'Drop a disc. Four in a row wins.'
  } else if (game === 'memory') {
    const deck = shuffle([...MEMORY_FACES, ...MEMORY_FACES]).map((face, i) => ({ id: i, face }))
    state.deck = deck
    state.flipped = []
    state.matched = []
    state.scores = scoreMap(ids)
    state.message = 'Flip two cards.'
  } else if (game === 'hangman') {
    state.word = pick(HANGMAN_WORDS)
    state.guessed = []
    state.wrong = 0
    state.message = 'Guess a letter.'
  } else if (game === 'snakes-ladders') {
    state.pos = scoreMap(ids)
    state.lastRoll = null
    state.message = 'Roll. Land exactly on 100.'
  } else if (game === 'ludo') {
    state.tokens = Object.fromEntries(ids.map((id) => [id, [-1, -1, -1, -1]]))
    state.dice = null
    state.sixes = 0
    state.captured = false
    state.message = 'Roll. A 6 leaves the yard.'
    armLudoRoll(state)
  } else if (game === 'charades') {
    state.card = pick(CHARADE_WORDS)
    state.actorId = ids[0]
    state.endsAt = Date.now() + 45_000
    state.scores = scoreMap(ids)
    state.round = 1
    state.rounds = ids.length
    state.message = 'Actor mimes. Others guess.'
  } else if (game === 'paper-football') {
    state.goals = scoreMap(ids)
    state.shots = scoreMap(ids)
    state.message = 'Aim 40–60 with power 40–85 to score.'
  } else if (game === 'hopscotch') {
    state.square = scoreMap(ids)
    state.lives = Object.fromEntries(ids.map((id) => [id, 3]))
    state.message = 'Hop the next square, 1 to 10.'
  } else if (game === 'lagori') {
    state.hits = scoreMap(ids)
    state.throws = scoreMap(ids)
    state.message = 'Throw between 35 and 65 to hit the tower.'
  } else if (game === 'kho-kho') {
    state.seats = [...ids]
    state.chaserSeat = 0
    state.runnerSeat = 1 % ids.length
    state.catches = scoreMap(ids)
    state.message = 'Give kho, or tag the runner when seated next to them.'
  } else if (game === 'antakshari') {
    state.last = ''
    state.used = []
    state.message = 'Play a word. Next word starts with the last letter.'
  }
  return state
}

export function publicEngine(game, state, viewerId) {
  if (!state) return null
  const view = { ...state }
  if (game === 'hangman') {
    view.mask = hangmanMask(state.word, state.guessed || [])
    if (!state.over) delete view.word
  }
  if (game === 'memory') {
    view.cards = (state.deck || []).map((card) => ({
      id: card.id,
      face: (state.flipped || []).includes(card.id) || (state.matched || []).includes(card.id) ? card.face : null,
    }))
    delete view.deck
  }
  if (game === 'charades') {
    view.word = state.actorId === viewerId ? state.card?.word : null
    view.mime = state.card?.mime || null
    delete view.card
  }
  if (game === 'finger-cricket' && state.picks) {
    view.myPick = state.picks[viewerId] ?? null
    view.waiting = Object.keys(state.picks).length
    if (!state.lastReveal) view.picks = {}
  }
  return view
}

function highestWinner(state, scores) {
  const left = aliveIds(state)
  let best = -Infinity
  let winners = []
  for (const id of left) {
    const score = scores[id] || 0
    if (score > best) {
      best = score
      winners = [id]
    } else if (score === best) winners.push(id)
  }
  state.over = true
  state.winnerId = winners.length === 1 ? winners[0] : null
  state.winners = winners
  state.message = winners.length === 1 ? `${state.names[winners[0]]} wins.` : 'Match tied.'
}

function nextBatter(state) {
  const remaining = state.order.filter((id) => !state.lost[id] && !state.batted[id])
  if (!remaining.length) {
    highestWinner(state, state.scores)
    return
  }
  state.batterId = remaining[0]
  const others = aliveIds(state).filter((id) => id !== state.batterId)
  state.bowlerId = others[0] || state.batterId
  state.turnId = state.batterId
  state.picks = {}
}

function resolveFinger(state) {
  const batter = state.picks[state.batterId]
  const bowler = state.picks[state.bowlerId]
  state.lastReveal = { batter, bowler, batterId: state.batterId, bowlerId: state.bowlerId }
  if (batter === bowler) {
    state.out[state.batterId] = true
    state.batted[state.batterId] = true
    state.message = `${state.names[state.batterId]} is out.`
    nextBatter(state)
  } else {
    state.scores[state.batterId] += batter
    state.picks = {}
    state.message = `${state.names[state.batterId]} scored ${batter}.`
  }
}

function boxDone(state, r, c) {
  return state.h[r][c] && state.h[r + 1][c] && state.v[r][c] && state.v[r][c + 1]
}

function spsBeats(a, b) {
  return (a === 'stone' && b === 'scissors') || (a === 'scissors' && b === 'paper') || (a === 'paper' && b === 'stone')
}

function resolveSps(state) {
  const ids = aliveIds(state)
  const points = scoreMap(ids)
  for (const a of ids) {
    for (const b of ids) {
      if (a !== b && spsBeats(state.throws[a], state.throws[b])) points[a] += 1
    }
  }
  let best = Math.max(...ids.map((id) => points[id]))
  const winners = ids.filter((id) => points[id] === best && best > 0)
  if (winners.length === 1) state.scores[winners[0]] += 1
  state.lastRound = { throws: { ...state.throws }, winnerId: winners.length === 1 ? winners[0] : null }
  state.throws = {}
  if (state.round >= state.rounds || ids.some((id) => state.scores[id] >= 3)) {
    highestWinner(state, state.scores)
  } else {
    state.round += 1
    state.message = 'Next round. Throw again.'
  }
}

export function applyEngine(game, state, userId, action = {}) {
  if (!state || state.over) return { error: 'Match is over' }
  if (state.lost[userId]) return { error: 'You already lost this match' }
  const type = action.type
  if (!type) return { error: 'Missing action' }

  if (game === 'charades' && Date.now() > state.endsAt && type !== 'expire') {
    advanceCharades(state, false)
  }
  if (state.over) return { state }

  if (game === 'finger-cricket') {
    if (type !== 'throw') return { error: 'Pick a number' }
    if (userId !== state.batterId && userId !== state.bowlerId) return { error: 'Not your turn' }
    const n = Number(action.n)
    if (![1, 2, 3, 4, 5, 6].includes(n)) return { error: 'Pick 1 to 6' }
    if (state.picks[userId]) return { error: 'Already picked' }
    state.picks[userId] = n
    if (state.picks[state.batterId] && state.picks[state.bowlerId]) resolveFinger(state)
    else state.message = 'Waiting for the other pick.'
    return { state }
  }

  if (game === 'book-cricket') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    if (type !== 'open') return { error: 'Open a page' }
    const page = 2 + Math.floor(Math.random() * 200) * 2
    const runs = page % 10
    state.lastPage = page
    if (runs === 0) {
      state.out[userId] = true
      state.message = `${state.names[userId]} opened ${page} and is out.`
      const remaining = state.order.filter((id) => !state.lost[id] && !state.out[id])
      if (!remaining.length) highestWinner(state, state.scores)
      else {
        const start = state.order.indexOf(userId)
        let next = remaining[0]
        for (let step = 1; step <= state.order.length; step += 1) {
          const id = state.order[(start + step) % state.order.length]
          if (remaining.includes(id)) {
            next = id
            break
          }
        }
        state.turnId = next
      }
    } else {
      state.scores[userId] += runs
      state.message = `${state.names[userId]} opened ${page} and scored ${runs}.`
    }
    return { state }
  }

  if (game === 'dots-boxes') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    if (type !== 'line') return { error: 'Draw a line' }
    const r = Number(action.r)
    const c = Number(action.c)
    const mark = state.order.indexOf(userId)
    let claimed = 0
    if (action.kind === 'h') {
      if (r < 0 || c < 0 || r >= state.dots || c >= state.dots - 1) return { error: 'Bad line' }
      if (state.h[r][c] != null) return { error: 'Line taken' }
      state.h[r][c] = mark
      for (const br of [r - 1, r]) {
        if (br >= 0 && br < state.dots - 1 && boxDone(state, br, c) && state.boxes[br][c] == null) {
          state.boxes[br][c] = mark
          state.scores[userId] += 1
          claimed += 1
        }
      }
    } else if (action.kind === 'v') {
      if (r < 0 || c < 0 || r >= state.dots - 1 || c >= state.dots) return { error: 'Bad line' }
      if (state.v[r][c] != null) return { error: 'Line taken' }
      state.v[r][c] = mark
      for (const bc of [c - 1, c]) {
        if (bc >= 0 && bc < state.dots - 1 && boxDone(state, r, bc) && state.boxes[r][bc] == null) {
          state.boxes[r][bc] = mark
          state.scores[userId] += 1
          claimed += 1
        }
      }
    } else return { error: 'Bad line' }
    const full = state.boxes.every((row) => row.every((cell) => cell != null))
    if (full) highestWinner(state, state.scores)
    else if (!claimed) state.turnId = nextAlive(state, userId)
    state.message = claimed ? 'Box closed. Go again.' : 'Next player.'
    return { state }
  }

  if (game === 'sps') {
    if (type !== 'throw') return { error: 'Throw stone, paper, or scissors' }
    if (!['stone', 'paper', 'scissors'].includes(action.move)) return { error: 'Bad throw' }
    if (state.throws[userId]) return { error: 'Already thrown' }
    state.throws[userId] = action.move
    if (aliveIds(state).every((id) => state.throws[id])) resolveSps(state)
    else state.message = 'Waiting for every throw.'
    return { state }
  }

  if (game === 'tic-tac-toe') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    const i = Number(action.i)
    if (type !== 'place' || i < 0 || i >= state.board.length) return { error: 'Pick a square' }
    if (state.board[i]) return { error: 'Square taken' }
    const mark = state.marks[userId]
    state.board[i] = mark
    if (lineWinner(state.board, state.size, state.win, mark)) {
      state.over = true
      state.winnerId = userId
      state.message = `${state.names[userId]} wins.`
    } else if (state.board.every(Boolean)) {
      state.over = true
      state.message = 'Draw.'
    } else {
      state.turnId = nextAlive(state, userId)
      state.message = 'Next player.'
    }
    return { state }
  }

  if (game === 'game-21') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    const n = Number(action.n)
    if (type !== 'add' || ![1, 2, 3].includes(n)) return { error: 'Say 1, 2, or 3' }
    if (state.count + n > 21) return { error: 'Cannot pass 21' }
    state.count += n
    if (state.count >= 21) {
      state.lost[userId] = true
      state.message = `${state.names[userId]} said 21 and is out.`
      finishIfLast(state)
      ensureTurnAlive(state)
    } else {
      state.turnId = nextAlive(state, userId)
      state.message = `Count is ${state.count}.`
    }
    return { state }
  }

  if (game === 'connect-four') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    const col = Number(action.col)
    if (type !== 'drop' || col < 0 || col >= state.cols) return { error: 'Pick a column' }
    let row = -1
    for (let r = state.rows - 1; r >= 0; r -= 1) {
      if (!state.grid[r][col]) {
        row = r
        break
      }
    }
    if (row < 0) return { error: 'Column full' }
    const mark = state.marks[userId]
    state.grid[row][col] = mark
    if (fourWinner(state.grid, state.rows, state.cols, row, col, mark)) {
      state.over = true
      state.winnerId = userId
      state.message = `${state.names[userId]} wins.`
    } else if (state.grid.every((line) => line.every(Boolean))) {
      state.over = true
      state.message = 'Draw.'
    } else {
      state.turnId = nextAlive(state, userId)
      state.message = 'Next player.'
    }
    return { state }
  }

  if (game === 'memory') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    const i = Number(action.i)
    if (type !== 'flip' || i < 0 || i >= state.deck.length) return { error: 'Pick a card' }
    if (state.matched.includes(i) || state.flipped.includes(i)) return { error: 'Card already open' }
    state.flipped.push(i)
    if (state.flipped.length === 2) {
      const [a, b] = state.flipped
      if (state.deck[a].face === state.deck[b].face) {
        state.matched.push(a, b)
        state.scores[userId] += 1
        state.message = 'Match. Go again.'
      } else {
        state.turnId = nextAlive(state, userId)
        state.message = 'No match. Next player.'
      }
      state.flipped = []
      if (state.matched.length === state.deck.length) highestWinner(state, state.scores)
    } else state.message = 'Flip the second card.'
    return { state }
  }

  if (game === 'hangman') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    const letter = String(action.letter || '').toUpperCase()
    if (type !== 'letter' || !/^[A-Z]$/.test(letter)) return { error: 'Pick a letter' }
    if (state.guessed.includes(letter)) return { error: 'Already guessed' }
    state.guessed.push(letter)
    if (state.word.includes(letter)) {
      if (hangmanMask(state.word, state.guessed) === state.word) {
        state.over = true
        state.winnerId = userId
        state.message = `${state.names[userId]} found the word.`
      } else state.message = 'Good letter. Next player.'
    } else {
      state.wrong += 1
      state.message = 'Wrong letter.'
      if (state.wrong >= 6) {
        state.over = true
        state.message = `Out of guesses. The word was ${state.word}.`
      }
    }
    if (!state.over) state.turnId = nextAlive(state, userId)
    return { state }
  }

  if (game === 'snakes-ladders') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    if (type !== 'roll') return { error: 'Roll the die' }
    const roll = 1 + Math.floor(Math.random() * 6)
    state.lastRoll = roll
    state.rollSeq = (state.rollSeq || 0) + 1
    const from = Number(state.pos[userId] || 0)
    let next = from + roll
    const events = []
    if (roll === 6) events.push({ kind: 'snakes.six', playerId: userId, at: 'dice' })
    if (next > 100) {
      state.message = `Rolled ${roll}. Need exact 100.`
    } else {
      const jump = SNAKES[next]
      if (jump) {
        events.push({
          kind: jump > next ? 'snakes.ladder' : 'snakes.snake',
          playerId: userId,
          square: jump,
          from: next,
        })
        next = jump
      }
      state.pos[userId] = next
      state.message = `Rolled ${roll}. Now on ${next}.`
      if (next === 100) {
        state.over = true
        state.winnerId = userId
        state.message = `${state.names[userId]} reached 100.`
        events.push({ kind: 'snakes.win', playerId: userId, square: 100 })
        pushFx(state, events)
        return { state }
      }
    }
    pushFx(state, events)
    if (roll !== 6) state.turnId = nextAlive(state, userId)
    return { state }
  }

  if (game === 'ludo') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    if (type === 'roll') {
      if (state.dice != null) return { error: 'Move a token first' }
      if (state.rollUntil && Date.now() >= state.rollUntil) {
        skipLudoRoll(state)
        return { state }
      }
      const dice = 1 + Math.floor(Math.random() * 6)
      state.dice = dice
      state.lastDice = dice
      state.rollSeq = (state.rollSeq || 0) + 1
      state.captured = false
      state.sixes = dice === 6 ? state.sixes + 1 : 0
      const can = state.tokens[userId].some((pos) => ludoCanMove(pos, dice))
      if (state.sixes >= 3) {
        pushFx(state, [{ kind: 'ludo.three_sixes', playerId: userId, at: 'dice' }])
        state.message = 'Three sixes. Turn lost.'
        state.dice = null
        state.sixes = 0
        state.turnId = nextAlive(state, userId)
        armLudoRoll(state)
      } else if (!can) {
        pushFx(state, [{ kind: 'ludo.no_move', playerId: userId, at: 'dice' }])
        state.message = `Rolled ${dice}. No move.`
        state.dice = null
        state.sixes = 0
        state.turnId = nextAlive(state, userId)
        armLudoRoll(state)
      } else {
        if (dice === 6) pushFx(state, [{ kind: 'ludo.six', playerId: userId, at: 'dice' }])
        armLudoRoll(state)
        state.message = `Rolled ${dice}. Pick a token.`
      }
      return { state }
    }
    if (type !== 'move') return { error: 'Roll or move' }
    if (state.dice == null) return { error: 'Roll first' }
    const index = Number(action.index)
    const tokens = state.tokens[userId]
    if (!Number.isInteger(index) || !tokens || index < 0 || index > 3 || !ludoCanMove(tokens[index], state.dice)) {
      return { error: 'That token cannot move' }
    }
    ludoDoMove(state, userId, index, '')
    return { state }
  }

  if (game === 'charades') {
    if (type === 'expire') {
      advanceCharades(state, false)
      return { state }
    }
    if (type === 'skip') {
      if (userId !== state.actorId) return { error: 'Only the actor can skip' }
      advanceCharades(state, false)
      return { state }
    }
    if (type !== 'guess') return { error: 'Guess the word' }
    if (userId === state.actorId) return { error: 'Actor cannot guess' }
    const guess = String(action.text || '').trim().toLowerCase()
    if (!guess) return { error: 'Type a guess' }
    if (guess === String(state.card.word).toLowerCase()) {
      state.scores[userId] += 1
      advanceCharades(state, true)
    } else state.message = 'Not that word.'
    return { state }
  }

  if (game === 'paper-football') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    if (type !== 'shoot') return { error: 'Take a shot' }
    if (state.shots[userId] >= 5) return { error: 'No shots left' }
    const aim = Number(action.aim)
    const power = Number(action.power)
    state.shots[userId] += 1
    const goal = aim >= 40 && aim <= 60 && power >= 40 && power <= 85
    if (goal) state.goals[userId] += 1
    state.message = goal ? 'Goal!' : 'Miss.'
    const done = aliveIds(state).every((id) => state.shots[id] >= 5)
    if (done) highestWinner(state, state.goals)
    else state.turnId = nextShotTurn(state, userId)
    return { state }
  }

  if (game === 'hopscotch') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    const n = Number(action.n)
    if (type !== 'hop' || n < 1 || n > 10) return { error: 'Pick a square' }
    const expect = state.square[userId] + 1
    if (n !== expect) {
      state.lives[userId] -= 1
      state.message = `Wrong square. ${state.lives[userId]} lives left.`
      if (state.lives[userId] <= 0) {
        state.lost[userId] = true
        finishIfLast(state)
      }
      if (!state.over) state.turnId = nextAlive(state, userId)
    } else {
      state.square[userId] = n
      if (n === 10) {
        state.over = true
        state.winnerId = userId
        state.message = `${state.names[userId]} finished the court.`
      } else {
        state.turnId = nextAlive(state, userId)
        state.message = `On square ${n}.`
      }
    }
    return { state }
  }

  if (game === 'lagori') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    if (type !== 'throw') return { error: 'Throw' }
    if (state.throws[userId] >= 5) return { error: 'No throws left' }
    const timing = Number(action.timing)
    state.throws[userId] += 1
    const hit = timing >= 35 && timing <= 65
    if (hit) state.hits[userId] += 1
    state.message = hit ? 'Tower hit.' : 'Miss.'
    if (aliveIds(state).every((id) => state.throws[id] >= 5)) highestWinner(state, state.hits)
    else state.turnId = nextShotTurn(state, userId)
    return { state }
  }

  if (game === 'kho-kho') {
    const chaserId = state.seats[state.chaserSeat]
    if (userId !== chaserId) return { error: 'Only the chaser acts' }
    if (type === 'kho') {
      const seat = Number(action.seat)
      if (seat < 0 || seat >= state.seats.length || seat === state.chaserSeat) return { error: 'Pick a sitter' }
      if (state.lost[state.seats[seat]]) return { error: 'That seat is out' }
      state.chaserSeat = seat
      state.message = 'Kho. New chaser.'
      return { state }
    }
    if (type === 'tag') {
      const gap = Math.abs(state.chaserSeat - state.runnerSeat)
      const adjacent = gap === 1 || gap === state.seats.length - 1
      if (!adjacent) return { error: 'Runner is not beside you' }
      state.catches[chaserId] += 1
      const old = state.chaserSeat
      state.chaserSeat = state.runnerSeat
      state.runnerSeat = old
      state.message = 'Caught.'
      if (state.catches[chaserId] >= 3) {
        state.over = true
        state.winnerId = chaserId
        state.message = `${state.names[chaserId]} wins Kho-Kho.`
      }
      return { state }
    }
    return { error: 'Give kho or tag' }
  }

  if (game === 'antakshari') {
    if (userId !== state.turnId) return { error: 'Not your turn' }
    if (type === 'giveup') {
      state.lost[userId] = true
      state.message = `${state.names[userId]} could not continue.`
      finishIfLast(state)
      ensureTurnAlive(state)
      return { state }
    }
    const word = String(action.word || '').trim().toLowerCase().replace(/[^a-z]/g, '')
    if (type !== 'word' || word.length < 3) return { error: 'Use a word of 3+ letters' }
    if (state.used.includes(word)) return { error: 'Word already used' }
    if (state.last && word[0] !== state.last) return { error: `Word must start with ${state.last.toUpperCase()}` }
    state.used.push(word)
    state.last = word[word.length - 1]
    state.turnId = nextAlive(state, userId)
    state.message = `Next letter: ${state.last.toUpperCase()}`
    return { state }
  }

  return { error: 'Unknown game action' }
}

function nextShotTurn(state, userId) {
  let id = nextAlive(state, userId)
  for (let i = 0; i < state.order.length; i += 1) {
    const shots = state.shots?.[id] ?? state.throws?.[id] ?? 0
    if (!state.lost[id] && shots < 5) return id
    id = nextAlive(state, id)
  }
  return id
}

function advanceCharades(state, scored) {
  if (state.round >= state.rounds) {
    highestWinner(state, state.scores)
    return
  }
  state.round += 1
  state.actorId = nextAlive(state, state.actorId)
  state.turnId = state.actorId
  state.card = pick(CHARADE_WORDS)
  state.endsAt = Date.now() + 45_000
  state.message = scored ? 'Guessed. Next actor.' : 'Time or skip. Next actor.'
}

export function forfeitEngine(game, state, userId, reason) {
  if (!state || state.over) return state
  state.lost[userId] = true
  state.message = `${state.names?.[userId] || 'Player'} lost (${reason}).`
  if (game === 'finger-cricket' && (state.batterId === userId || state.bowlerId === userId)) {
    state.batted[userId] = true
    nextBatter(state)
  }
  if (game === 'charades' && state.actorId === userId) advanceCharades(state, false)
  if (game === 'kho-kho') {
    const seat = state.seats.indexOf(userId)
    if (seat === state.chaserSeat || seat === state.runnerSeat) {
      const next = aliveIds(state)[0]
      if (next) {
        state.chaserSeat = state.seats.indexOf(next)
        state.runnerSeat = state.seats.indexOf(aliveIds(state)[1] || next)
      }
    }
  }
  finishIfLast(state)
  const turnBefore = state.turnId
  ensureTurnAlive(state)
  if (game === 'ludo' && !state.over && state.turnId !== turnBefore) {
    state.dice = null
    state.sixes = 0
    armLudoRoll(state)
  }
  if (!state.over && game === 'sps') {
    state.throws = {}
  }
  return state
}

export function tickEngine(game, state) {
  if (!state || state.over) return false
  if (game === 'charades' && Date.now() > state.endsAt) {
    advanceCharades(state, false)
    return true
  }
  if (game === 'ludo') {
    if (!state.rollUntil) {
      armLudoRoll(state)
      return true
    }
    if (Date.now() >= state.rollUntil) {
      if (state.dice == null) {
        skipLudoRoll(state)
        return true
      }
      const index = ludoBestIndex(state, state.turnId)
      if (index == null) {
        state.dice = null
        skipLudoRoll(state)
        return true
      }
      ludoDoMove(state, state.turnId, index, 'Time up. ')
      return true
    }
  }
  return false
}
