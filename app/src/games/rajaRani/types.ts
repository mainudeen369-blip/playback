export type Role = 'Raja' | 'Rani' | 'Chor' | 'Sipahi'

export type Phase = 'lobby' | 'dealing' | 'privateReveal' | 'accuse' | 'result'

export type Player = {
  id: string
  name: string
  role: Role
  opened: boolean
}

export const ROLE_META: Record<
  Role,
  { label: string; hindi: string; hint: string; ink: string; paper: string; seal: string }
> = {
  Raja: {
    label: 'Raja',
    hindi: 'राजा',
    hint: 'The king. Watch quietly — only Police must catch the Thief.',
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
  Chor: {
    label: 'Thief',
    hindi: 'चोर',
    hint: 'The thief. Bluff hard — don’t get pointed out.',
    ink: '#1f2937',
    paper: '#e8e4de',
    seal: '#374151',
  },
  Sipahi: {
    label: 'Police',
    hindi: 'पुलिस',
    hint: 'The police. Only you can accuse who you think is the Thief.',
    ink: '#0f4c46',
    paper: '#d8f5f0',
    seal: '#14b8a6',
  },
}
