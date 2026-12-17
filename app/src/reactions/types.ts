export type ReactionEvent = {
  kind: string
  playerId?: string
  tokenIndex?: number
  pos?: number
  square?: number
  from?: number
  at?: string
}

export type ReactionFx = {
  seq: number
  at?: number
  events: ReactionEvent[]
}

export type ReactionClip = {
  id: string
  lang?: string
  action?: string
  url: string
  mime: string
  originalName?: string
  createdAt?: string
}

export type ReactionAction = {
  id: string
  game: string
  title: string
  blurb: string
  fallback: string
  caption: Record<string, string>
  at: string
}

export type ReactionLangPack = {
  lang: string
  actor: string
  hint?: string
}

export type ReactionPack = {
  lang: string
  actor: string
  hint?: string
  clips: Record<string, ReactionClip[]>
  actions: ReactionAction[]
  packs?: ReactionLangPack[]
}
