import type { Lang } from '../i18n/translations'

export const MEME_PACKS: Array<{ lang: Lang; actor: string; label: string }> = [
  { lang: 'en', actor: 'Mr. Bean', label: 'English · Mr. Bean' },
  { lang: 'ta', actor: 'Vadivelu / Goundamani', label: 'Tamil · Vadivelu / Goundamani' },
  { lang: 'hi', actor: 'Johnny Lever', label: 'Hindi · Johnny Lever' },
]

export function isMemeLang(value: unknown): value is Lang {
  return value === 'en' || value === 'ta' || value === 'hi'
}

export function memePackLabel(lang: string | undefined) {
  return MEME_PACKS.find((pack) => pack.lang === lang)?.label || MEME_PACKS[0].label
}
