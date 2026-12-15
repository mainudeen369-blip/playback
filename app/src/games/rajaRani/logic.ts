import type { Player, Role } from './types'

const ROLES: Role[] = ['Raja', 'Rani', 'Chor', 'Sipahi']

function shuffle<T>(items: T[]): T[] {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

export function dealPlayers(names: string[]): Player[] {
  const roles = shuffle(ROLES)
  return names.slice(0, 4).map((name, index) => ({
    id: `p${index + 1}`,
    name: name.trim() || `Player ${index + 1}`,
    role: roles[index],
    opened: false,
  }))
}

export function findByRole(players: Player[], role: Role) {
  return players.find((player) => player.role === role)
}
