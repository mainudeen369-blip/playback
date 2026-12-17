/** Keep this in sync with api/src/_matchLimits.js. The live room payload is the source of truth. */
export const MATCH_MAX_PLAYERS = 6
export const DISCONNECT_GRACE_MS = 30_000

export function minPlayersFor(game: string) {
  return game === 'raja-rani' ? 4 : 2
}
