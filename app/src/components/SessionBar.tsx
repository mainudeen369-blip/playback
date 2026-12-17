import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { useAuth } from '../auth/AuthContext'
import { isSoundMuted, play, setSoundMuted, unlockAudio } from '../lib/sound'

type Props = {
  onAdmin?: () => void
  compact?: boolean
}

/** Sits inside the home header — does not float over content. */
export default function SessionBar({ onAdmin, compact = false }: Props) {
  const { user, logout } = useAuth()
  const { lang, setLang, options, t } = useLanguage()
  const [muted, setMuted] = useState(() => isSoundMuted())
  if (!user) return null

  return (
    <div
      className={`flex w-full flex-wrap items-center gap-1.5 ${compact ? 'justify-end' : 'justify-between gap-y-2'}`}
    >
      <div className="min-w-0 max-w-[52%] truncate rounded-full border border-[#14213d18] bg-[#fff9ef] px-2.5 py-1 text-[11px] font-extrabold text-[#211e37] sm:max-w-none sm:text-xs">
        <span className="truncate">{user.displayName}</span>
        {user.isGuest && user.guestCode ? (
          <span className="text-[#913a22]"> · #{user.guestCode}</span>
        ) : null}
        <span className="text-[#594e60]">
          {' '}
          · {user.points} {t('points')}
        </span>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
        <button
          type="button"
          aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
          aria-pressed={muted}
          onClick={() => {
            unlockAudio()
            const next = !muted
            setSoundMuted(next)
            setMuted(next)
            if (!next) play('tap')
          }}
          className="rounded-full border border-[#14213d18] bg-white px-2.5 py-1 text-[11px] font-bold sm:text-xs"
        >
          {muted ? 'Sound off' : 'Sound on'}
        </button>
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as typeof lang)}
          className="max-w-[7.5rem] rounded-full border border-[#14213d18] bg-white px-2 py-1 text-[11px] font-bold sm:text-xs"
          aria-label="Language"
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        {user.isAdmin && onAdmin ? (
          <button
            type="button"
            onClick={onAdmin}
            className="rounded-full bg-[#211e37] px-2.5 py-1 text-[11px] font-bold text-white sm:text-xs"
          >
            {t('admin')}
          </button>
        ) : null}
        <button
          type="button"
          onClick={logout}
          className="rounded-full border border-[#14213d18] bg-white px-2.5 py-1 text-[11px] font-bold sm:text-xs"
        >
          {t('logout')}
        </button>
      </div>
    </div>
  )
}
