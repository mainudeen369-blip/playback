import { useLanguage } from '../i18n/LanguageContext'
import type { Lang } from '../i18n/translations'

export default function LanguageGate() {
  const { options, confirmLanguage, t } = useLanguage()

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#ead7bc] p-6">
      <div className="w-full max-w-md rounded-[28px] border border-[#d7c4a4] bg-[#fff9ef] p-6 shadow-xl">
        <p className="text-xs font-extrabold tracking-[0.16em] text-[#913a22] uppercase">Playback</p>
        <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-[#211e37]">Choose your language</h1>
        <p className="mt-2 text-sm text-[#594e60]">English is the default. You can switch anytime — admins can change the app default too.</p>
        <div className="mt-5 space-y-2">
          {[...options].sort((a, b) => (a.id === 'en' ? -1 : b.id === 'en' ? 1 : 0)).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => confirmLanguage(option.id as Lang)}
              className="flex w-full items-center justify-between rounded-2xl border border-[#d7c4a4] bg-white px-4 py-3 text-left transition hover:border-[#211e37]"
            >
              <span>
                <span className="block font-extrabold text-[#211e37]">{option.label}</span>
                <span className="text-xs font-semibold text-[#594e60]">{option.native}</span>
              </span>
              <span className="text-sm font-bold text-[#c2410c]">Continue →</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
