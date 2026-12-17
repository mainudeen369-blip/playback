/** Change MATCH_MAX_PLAYERS later to raise or lower the room cap for every game. */
export const MATCH_MAX_PLAYERS = Number(process.env.MATCH_MAX_PLAYERS) > 0
  ? Number(process.env.MATCH_MAX_PLAYERS)
  : 6

export const DISCONNECT_GRACE_MS = Number(process.env.DISCONNECT_GRACE_MS) > 0
  ? Number(process.env.DISCONNECT_GRACE_MS)
  : 30_000

export const ONLINE_GAMES = [
  'raja-rani',
  'finger-cricket',
  'book-cricket',
  'dots-boxes',
  'sps',
  'tic-tac-toe',
  'game-21',
  'connect-four',
  'memory',
  'hangman',
  'snakes-ladders',
  'ludo',
  'charades',
  'paper-football',
  'hopscotch',
  'lagori',
  'kho-kho',
  'antakshari',
]

export function isOnlineGame(game) {
  return ONLINE_GAMES.includes(game)
}

export function limitsFor(game) {
  const min = game === 'raja-rani' ? 4 : 2
  return { min, max: MATCH_MAX_PLAYERS }
}

export function publicLimits() {
  return {
    matchMaxPlayers: MATCH_MAX_PLAYERS,
    disconnectGraceMs: DISCONNECT_GRACE_MS,
    games: Object.fromEntries(ONLINE_GAMES.map((game) => [game, limitsFor(game)])),
  }
}
