import BurstFX from './BurstFX'

type Props = {
  title: string
  detail: string
  actionLabel?: string
  onAction?: () => void
  waiting?: string
  compact?: boolean
}

export default function WinnerCelebration({
  title,
  detail,
  actionLabel,
  onAction,
  waiting,
  compact = false,
}: Props) {
  return (
    <div
      className={`relative overflow-hidden rounded-[24px] bg-[#fff7e8]/96 text-center shadow-[0_18px_44px_#211e3744] ring-2 ring-[#ffd27c] ${compact ? 'w-full max-w-[250px] px-4 py-4' : 'px-5 py-6'}`}
    >
      <BurstFX trigger={`${detail}-a`} kind="win" />
      <BurstFX trigger={`${detail}-b`} kind="win" />
      <div className="relative z-10">
        <p className="text-xs font-extrabold tracking-[0.18em] text-[#c2410c] uppercase">{title}</p>
        <p className={`mt-1 font-display font-extrabold text-[#211e37] ${compact ? 'text-2xl' : 'text-3xl'}`}>{detail}</p>
        {onAction && actionLabel ? (
          <button type="button" onClick={onAction} className="mt-4 min-h-12 w-full rounded-2xl bg-[#c2410c] text-sm font-extrabold text-white">
            {actionLabel}
          </button>
        ) : waiting ? (
          <p className="mt-3 text-sm font-bold text-[#594e60]">{waiting}</p>
        ) : null}
      </div>
    </div>
  )
}
