import { MATCH_MAX_PLAYERS } from '../matchLimits'

export type Role = 'Raja' | 'Rani' | 'Mantri' | 'Sipahi' | 'Police' | 'Chor'

export type Phase = 'lobby' | 'dealing' | 'privateReveal' | 'accuse' | 'result'

export type Player = {
  id: string
  name: string
  role: Role
  opened: boolean
  points?: number
}

export const MIN_PLAYERS = 4
export const MAX_PLAYERS = MATCH_MAX_PLAYERS

export const ROLE_POINTS: Record<Role, number> = {
  Raja: 1000,
  Rani: 500,
  Mantri: 300,
  Sipahi: 200,
  Police: 100,
  Chor: 0,
}

export const ROLE_META: Record<
  Role,
  { label: string; hindi: string; hint: string; ink: string; paper: string; seal: string }
> = {
  Raja: {
    label: 'Raja',
    hindi: 'राजा',
    hint: 'The king. Watch quietly — only Sipahi must catch the Thief.',
    ink: '#7a4a12',
    paper: '#fff3d1',
    seal: '#ffb703',
  },
  Rani: {
    label: 'Rani',
    hindi: 'रानी',
    hint: 'The queen. Keep a straight face until the end.',
    ink: '#7c2d3a',
    paper: '#ffe8e5',
    seal: '#ff6b5b',
  },
  Mantri: {
    label: 'Mantri',
    hindi: 'मंत्री',
    hint: 'The minister. Stay calm and keep the secret.',
    ink: '#5b21b6',
    paper: '#ede9fe',
    seal: '#8b5cf6',
  },
  Sipahi: {
    label: 'Sipahi',
    hindi: 'सिपाही',
    hint: 'The Sipahi. Only you can accuse who you think is the Thief.',
    ink: '#0f4c46',
    paper: '#d8f5f0',
    seal: '#14b8a6',
  },
  Police: {
    label: 'Police',
    hindi: 'पुलिस',
    hint: 'The police. Watch the room. Sipahi makes the accusation.',
    ink: '#1e3a8a',
    paper: '#dbeafe',
    seal: '#3b82f6',
  },
  Chor: {
    label: 'Thief',
    hindi: 'चोर',
    hint: 'The thief. Bluff hard — don’t get pointed out.',
    ink: '#1f2937',
    paper: '#e8e4de',
    seal: '#374151',
  },
}

export function rolesForCount(count: number): Role[] {
  if (count >= 6) return ['Raja', 'Rani', 'Mantri', 'Sipahi', 'Police', 'Chor']
  if (count === 5) return ['Raja', 'Rani', 'Sipahi', 'Police', 'Chor']
  return ['Raja', 'Rani', 'Sipahi', 'Chor']
}

export function roundPoints(role: Role, caught: boolean) {
  if (role === 'Chor') return caught ? 0 : ROLE_POINTS.Sipahi
  if (role === 'Sipahi' && !caught) return 0
  return ROLE_POINTS[role]
}
