import { useLanguage } from '../i18n/LanguageContext'
import type { Lang } from '../i18n/translations'
import { MEME_PACKS } from '../reactions/memeLang'

type Props = {
  value: Lang
  onChange: (lang: Lang) => void
  disabled?: boolean
  readOnly?: boolean
}

export default function MemeLangPicker({ value, onChange, disabled = false, readOnly = false }: Props) {
  const { t } = useLanguage()
  return (
    <div className="rounded-[16px] border border-[#e5d8c5] bg-white p-3">
      <p className="text-sm font-extrabold">{t('memeImages')}</p>
      <p className="mt-0.5 text-xs font-semibold text-[#594e60]">{t('memeImagesHelp')}</p>
      <div className="mt-2 grid gap-1.5">
        {MEME_PACKS.map((pack) => (
          <button
            key={pack.lang}
            type="button"
            disabled={disabled || readOnly}
            onClick={() => onChange(pack.lang)}
            className={`min-h-11 rounded-[12px] px-3 text-left text-sm font-extrabold disabled:opacity-60 ${
              value === pack.lang ? 'bg-[#211e37] text-white' : 'bg-[#fff9ef] text-[#211e37] ring-1 ring-[#d7c4a4]'
            }`}
          >
            {pack.label}
          </button>
        ))}
      </div>
    </div>
  )
}
