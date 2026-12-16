import { rolesForCount, type Player, type Role } from './types'

function shuffle<T>(items: T[]): T[] {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

export function dealPlayers(names: string[]): Player[] {
  const count = Math.min(6, Math.max(4, names.length))
  const roles = shuffle(rolesForCount(count))
  return names.slice(0, count).map((name, index) => ({
    id: `p${index + 1}`,
    name: name.trim() || `Player ${index + 1}`,
    role: roles[index],
    opened: false,
    points: 0,
  }))
}

export function findByRole(players: Player[], role: Role) {
  return players.find((player) => player.role === role)
}

export function accuserRole(players: Player[]): Role {
  return players.some((player) => player.role === 'Sipahi') ? 'Sipahi' : 'Police'
}
