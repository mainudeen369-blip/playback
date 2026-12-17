import { createContext, useContext, type ReactNode } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { Lang } from '../i18n/translations'
import { isMemeLang } from './memeLang'

const ReactionLangContext = createContext<Lang | null>(null)

export function ReactionLangProvider({ lang, children }: { lang?: string | null; children: ReactNode }) {
  return <ReactionLangContext.Provider value={isMemeLang(lang) ? lang : null}>{children}</ReactionLangContext.Provider>
}

export function useReactionLang() {
  const { lang } = useLanguage()
  const roomLang = useContext(ReactionLangContext)
  return roomLang || lang
}
