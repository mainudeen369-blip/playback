import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { LANG_OPTIONS, t, type Lang, type TranslationKey } from './translations'

const LANG_KEY = 'playback.lang'
const LANG_PICKED_KEY = 'playback.langPicked'

type Ctx = {
  lang: Lang
  setLang: (lang: Lang) => void
  picked: boolean
  confirmLanguage: (lang: Lang) => void
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
  options: typeof LANG_OPTIONS
}

const LanguageContext = createContext<Ctx | null>(null)

function readLang(fallback: Lang): Lang {
  try {
    const value = localStorage.getItem(LANG_KEY)
    if (value === 'ta' || value === 'en' || value === 'hi') return value
  } catch {
    /* ignore */
  }
  return fallback
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => readLang('en'))
  const [picked, setPicked] = useState(() => {
    try {
      return localStorage.getItem(LANG_PICKED_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    api
      .publicSettings()
      .then((s) => {
        if (!picked) {
          const def = (s.defaultLanguage as Lang) || 'en'
          setLangState(readLang(def))
        }
      })
      .catch(() => {
        /* offline: keep Tamil default */
      })
  }, [picked])

  function setLang(next: Lang) {
    setLangState(next)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      /* ignore */
    }
  }

  function confirmLanguage(next: Lang) {
    setLang(next)
    setPicked(true)
    try {
      localStorage.setItem(LANG_PICKED_KEY, '1')
    } catch {
      /* ignore */
    }
  }

  const value = useMemo<Ctx>(
    () => ({
      lang,
      setLang,
      picked,
      confirmLanguage,
      t: (key, vars) => t(lang, key, vars),
      options: LANG_OPTIONS,
    }),
    [lang, picked],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage outside provider')
  return ctx
}
