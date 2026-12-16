import { roleHint, roleLabel, type Lang } from '../../i18n/translations'
import { ROLE_META, type Role } from './types'

type Props = {
  role: Role
  open: boolean
  label?: string
  onToggle?: () => void
  disabled?: boolean
  size?: 'md' | 'lg'
  lang?: Lang
  pointsAwarded?: number | null
}

export default function PaperChit({ role, open, label, onToggle, disabled, size = 'md', lang = 'en', pointsAwarded = null }: Props) {
  const meta = ROLE_META[role]
  const large = size === 'lg'

  return (
    <button
      type="button"
      disabled={disabled || !onToggle}
      onClick={onToggle}
      aria-pressed={open}
      aria-label={open ? `${label ?? 'Chit'} — ${roleLabel(lang, role)}` : `${label ?? 'Chit'} — folded`}
      className={`paper-chit relative ${large ? 'h-60 w-44' : 'h-48 w-36'} ${
        onToggle && !disabled ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      <span
        className={`paper-sheet ${open ? 'is-open' : ''}`}
        style={{ ['--role-paper' as string]: meta.paper, ['--role-ink' as string]: meta.ink, ['--role-seal' as string]: meta.seal }}
      >
        <span className="paper-sheet-base" aria-hidden="true" />
        <span className="paper-flap" aria-hidden={open}>
          <span className="paper-flap-face">
            <span className="paper-noise" />
            <span className="relative z-[1] flex h-full flex-col items-center justify-center gap-1 px-3 text-center">
              <span className="font-display text-xs font-extrabold tracking-[0.18em] text-[#6b4e32] uppercase">
                {lang === 'en' ? 'Folded' : lang === 'hi' ? 'मुड़ी' : 'மடிந்தது'}
              </span>
              <span className="font-display text-lg font-extrabold tracking-tight text-[#3b2a1c]">{label ?? 'Chit'}</span>
              {onToggle && !disabled ? (
                <span className="mt-2 rounded-full border border-[#6b4e3240] bg-[#fff9f0]/85 px-2 py-1 text-[10px] font-bold tracking-wide text-[#6b4e32]">
                  {lang === 'en' ? 'TAP TO OPEN' : lang === 'hi' ? 'खोलें' : 'திறக்கவும்'}
                </span>
              ) : null}
            </span>
          </span>
        </span>
        <span className="paper-role" aria-hidden={!open}>
          <span className="paper-noise" />
          <span className="relative z-[1] flex h-full flex-col items-center justify-between px-3 py-5 text-center">
            <span className="rounded-full px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#14213d] uppercase" style={{ background: meta.seal }}>
              Slip / சீட்டு
            </span>
            <span>
              <span className="font-display block text-3xl font-extrabold tracking-tight" style={{ color: meta.ink }}>
                {roleLabel('en', role)}
              </span>
              <span className="mt-1 block text-xl font-extrabold tracking-tight" style={{ color: meta.ink }}>
                {roleLabel('ta', role)}
              </span>
            </span>
            <span className="text-[11px] leading-snug font-semibold" style={{ color: meta.ink }}>
              {roleHint(lang === 'hi' ? 'hi' : 'en', role)}
            </span>
            {pointsAwarded != null ? (
              <span className="mt-2 rounded-full bg-[#211e37] px-3 py-1 text-xs font-extrabold text-[#ffd27c]">
                {pointsAwarded} points / புள்ளிகள்
              </span>
            ) : null}
          </span>
          <span className="paper-seal" style={{ background: meta.seal }} />
        </span>
      </span>
    </button>
  )
}
