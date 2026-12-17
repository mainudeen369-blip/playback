import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { nanoid } from 'nanoid'
import { db, dbPath } from './_db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const mediaDir = path.join(path.dirname(dbPath), 'reactions')
const legacyMediaDir = path.join(__dirname, '../data/reactions')
fs.mkdirSync(mediaDir, { recursive: true })
fs.mkdirSync(legacyMediaDir, { recursive: true })

export const REACTION_PACKS = [
  {
    lang: 'en',
    actor: 'Mr. Bean',
    hint: 'English comedy. Bean’s face on every Ludo moment — silent, huge, and silly.',
  },
  {
    lang: 'ta',
    actor: 'Vadivelu / Goundamani',
    hint: 'Tamil: Vadivelu for panic and crying, Goundamani for roasting the player who cut.',
  },
  {
    lang: 'hi',
    actor: 'Johnny Lever',
    hint: 'Hindi comedy pack. Johnny Lever (or any clip you love) for each move.',
  },
]

export const REACTION_ACTIONS = [
  {
    id: 'ludo.cut',
    game: 'ludo',
    title: 'Cut a piece',
    blurb: 'You landed on a rival and sent them home. Clip pops on your coin.',
    fallback: '😂',
    caption: { en: 'Gotcha!', ta: 'அடேய்!', hi: 'काट दिया!' },
    at: 'piece',
  },
  {
    id: 'ludo.cut_victim',
    game: 'ludo',
    title: 'Got cut — sent home',
    blurb: 'Your coin was eaten. Clip pops on the coin going back to the yard.',
    fallback: '😭',
    caption: { en: 'Aiyayo!', ta: 'ஐயையோ!', hi: 'अरे राम!' },
    at: 'piece',
  },
  {
    id: 'ludo.leave_home',
    game: 'ludo',
    title: 'New piece out',
    blurb: 'A 6 brought a new coin out of the yard. Clip pops on that coin.',
    fallback: '🎉',
    caption: { en: 'I am out!', ta: 'புறப்பட்டேன்!', hi: 'निकला!' },
    at: 'piece',
  },
  {
    id: 'ludo.star',
    game: 'ludo',
    title: 'Star / safe square',
    blurb: 'Landed on a star. Safe — nobody can cut you. Clip pops on that coin.',
    fallback: '⭐',
    caption: { en: 'Safe!', ta: 'சேஃப்!', hi: 'सेफ!' },
    at: 'piece',
  },
  {
    id: 'ludo.home',
    game: 'ludo',
    title: 'Reached home',
    blurb: 'Coin finished into the home triangle.',
    fallback: '🏠',
    caption: { en: 'Home!', ta: 'வீடு!', hi: 'घर!' },
    at: 'piece',
  },
  {
    id: 'ludo.six',
    game: 'ludo',
    title: 'Rolled a 6',
    blurb: 'Pops next to the dice.',
    fallback: '🤩',
    caption: { en: 'Six!', ta: 'ஆறு!', hi: 'छक्का!' },
    at: 'dice',
  },
  {
    id: 'ludo.no_move',
    game: 'ludo',
    title: 'Rolled, no move',
    blurb: 'Pops next to the dice. Confused / sad.',
    fallback: '😩',
    caption: { en: 'Stuck!', ta: 'போக முடியல!', hi: 'फँसा!' },
    at: 'dice',
  },
  {
    id: 'ludo.three_sixes',
    game: 'ludo',
    title: 'Three sixes — turn lost',
    blurb: 'Pops next to the dice. Disaster face.',
    fallback: '😵',
    caption: { en: 'Oh no!', ta: 'ஐயோ பாவம்!', hi: 'हाय राम!' },
    at: 'dice',
  },
  {
    id: 'ludo.win',
    game: 'ludo',
    title: 'Match win',
    blurb: 'Center of the board.',
    fallback: '🏆',
    caption: { en: 'Winner!', ta: 'ஜெயிச்சாச்சு!', hi: 'जीत गए!' },
    at: 'center',
  },
  {
    id: 'snakes.ladder',
    game: 'snakes-ladders',
    title: 'Climbed a ladder',
    blurb: 'Shows on the square they climbed to.',
    fallback: '😎',
    caption: { en: 'Up we go!', ta: 'மேலே போ!', hi: 'ऊपर चढ़ो!' },
    at: 'square',
  },
  {
    id: 'snakes.snake',
    game: 'snakes-ladders',
    title: 'Hit a snake',
    blurb: 'Shows on the square they slid to.',
    fallback: '😱',
    caption: { en: 'Snake!', ta: 'பாம்பு!', hi: 'साँप!' },
    at: 'square',
  },
  {
    id: 'snakes.six',
    game: 'snakes-ladders',
    title: 'Rolled a 6',
    blurb: 'Pops next to the dice.',
    fallback: '🤩',
    caption: { en: 'Six!', ta: 'ஆறு!', hi: 'छक्का!' },
    at: 'dice',
  },
  {
    id: 'snakes.win',
    game: 'snakes-ladders',
    title: 'Reached 100',
    blurb: 'Shows on square 100.',
    fallback: '🏆',
    caption: { en: 'Winner!', ta: 'ஜெயிச்சாச்சு!', hi: 'जीत गए!' },
    at: 'square',
  },
]

const ALLOWED = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
}

const MAX_BYTES = 6 * 1024 * 1024
const MAX_PER_SLOT = 6

function rows() {
  if (!Array.isArray(db.getState().reactions)) db.getState().reactions = []
  return db.getState().reactions
}

const MIN_CLIP_BYTES = 512

function clipBytes(row) {
  if (row?.data) {
    try {
      return Buffer.from(row.data, 'base64').length
    } catch {
      return 0
    }
  }
  const filePath = clipPath(row)
  if (!filePath) return 0
  try {
    return fs.statSync(filePath).size
  } catch {
    return 0
  }
}

function isUsableClip(row) {
  return Boolean(row?.id) && clipBytes(row) >= MIN_CLIP_BYTES
}

function publicClip(row) {
  return {
    id: row.id,
    lang: row.lang,
    action: row.action,
    mime: row.mime,
    originalName: row.originalName,
    createdAt: row.createdAt,
    url: `/api/reactions/media/${row.id}`,
  }
}

export function reactionCatalog() {
  return { packs: REACTION_PACKS, actions: REACTION_ACTIONS }
}

export function listReactionClips(lang, action) {
  return rows()
    .filter((row) => (!lang || row.lang === lang) && (!action || row.action === action) && isUsableClip(row))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map(publicClip)
}

export function findReactionClip(id) {
  const row = rows().find((item) => item.id === id)
  return row ? publicClip(row) : null
}

export function publicReactionPack(lang) {
  const pack = REACTION_PACKS.find((p) => p.lang === lang) || REACTION_PACKS[0]
  const clips = {}
  for (const action of REACTION_ACTIONS) {
    const mine = listReactionClips(pack.lang, action.id)
    const fallback = pack.lang === 'en' ? [] : listReactionClips('en', action.id)
    clips[action.id] = mine.length ? mine : fallback
  }
  return { lang: pack.lang, actor: pack.actor, hint: pack.hint, clips, actions: REACTION_ACTIONS, packs: REACTION_PACKS }
}

export function addReactionClip({ lang, action, mime, buffer, originalName }) {
  const pack = REACTION_PACKS.find((p) => p.lang === lang)
  if (!pack) return { error: 'Unknown language' }
  if (!REACTION_ACTIONS.some((a) => a.id === action)) return { error: 'Unknown action' }
  const ext = ALLOWED[String(mime || '').split(';')[0].trim().toLowerCase()]
  if (!ext) return { error: 'Use a GIF, JPG, PNG, WEBP, MP4, or WEBM' }
  if (!buffer || !buffer.length) return { error: 'Empty file' }
  if (buffer.length > MAX_BYTES) return { error: 'Keep clips under 6 MB' }
  const existing = listReactionClips(lang, action)
  if (existing.length >= MAX_PER_SLOT) return { error: `Max ${MAX_PER_SLOT} clips per action` }
  const id = nanoid(12)
  const filename = `${id}.${ext}`
  fs.writeFileSync(path.join(mediaDir, filename), buffer)
  const row = {
    id,
    lang,
    action,
    mime: ext === 'jpg' ? 'image/jpeg' : Object.keys(ALLOWED).find((key) => ALLOWED[key] === ext),
    ext,
    filename,
    originalName: String(originalName || filename).slice(0, 180),
    createdAt: new Date().toISOString(),
    data: buffer.toString('base64'),
  }
  rows().push(row)
  db.save()
  return { clip: publicClip(row) }
}

export function moveReactionClip(id, lang) {
  if (!REACTION_PACKS.some((pack) => pack.lang === lang)) return { error: 'Unknown language' }
  const row = rows().find((item) => item.id === id)
  if (!row) return { error: 'Not found' }
  if (row.lang === lang) return { clip: publicClip(row) }
  const existing = listReactionClips(lang, row.action)
  if (existing.length >= MAX_PER_SLOT) return { error: `Max ${MAX_PER_SLOT} clips per action` }
  row.lang = lang
  db.save()
  return { clip: publicClip(row) }
}

export function removeReactionClip(id) {
  const list = rows()
  const idx = list.findIndex((row) => row.id === id)
  if (idx < 0) return { error: 'Not found' }
  const row = list[idx]
  list.splice(idx, 1)
  db.save()
  for (const dir of [mediaDir, legacyMediaDir]) {
    try {
      fs.unlinkSync(path.join(dir, row.filename))
    } catch {
      /* already gone */
    }
  }
  return { ok: true }
}

function clipPath(row) {
  const primary = path.join(mediaDir, row.filename)
  if (fs.existsSync(primary)) return primary
  const legacy = path.join(legacyMediaDir, row.filename)
  if (fs.existsSync(legacy)) return legacy
  if (row.data) {
    fs.writeFileSync(primary, Buffer.from(row.data, 'base64'))
    return primary
  }
  return null
}

export function reactionFile(id) {
  const row = rows().find((item) => item.id === id)
  if (!row) return null
  const filePath = clipPath(row)
  if (!filePath) return null
  if (!row.data && fs.existsSync(filePath)) {
    row.data = fs.readFileSync(filePath).toString('base64')
    db.save()
  }
  return { ...row, filePath }
}
