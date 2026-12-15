import type { ReactNode } from 'react'

type Props = {
  title: string
  onExit: () => void
  points?: number
  pointsLabel?: string
  children: ReactNode
}

export default function GameShell({ title, onExit, points, pointsLabel = 'pts', children }: Props) {
  return (
    <div className="flex min-h-dvh justify-center bg-[#e8dcc8] sm:items-center sm:p-6">
      <div className="relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,#fff6e6_0%,#f4e6cf_55%,#ead7bc_100%)] text-[#211e37] sm:h-[min(860px,calc(100dvh-48px))] sm:rounded-[30px] sm:shadow-[0_24px_80px_#35263b33] sm:ring-1 sm:ring-[#211e3714]">
        <header className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
          <button type="button" onClick={onExit} className="rounded-full bg-[#211e37]/08 px-3 py-2 text-sm font-extrabold">
            ← Home
          </button>
          <div className="text-center">
            <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#913a22] uppercase">Playback</p>
            <h1 className="font-display text-xl font-extrabold tracking-tight">{title}</h1>
          </div>
          <div className="min-w-[72px] text-right text-xs font-extrabold text-[#c2410c]">
            {points != null ? `${points} ${pointsLabel}` : ''}
          </div>
        </header>
        <main className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {children}
        </main>
      </div>
    </div>
  )
}
