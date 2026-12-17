import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import Leaderboard from '../components/Leaderboard'
import PlayerReactPanel, { useLocalReacts } from '../components/PlayerReact'
import { listBoard, recordBoard, type BoardBetter, type BoardEntry } from '../lib/leaderboard'
import { useMatchClock } from './shared/clock'
import { DICE_STRIP_H } from './shared/fitBoard'

type Props = {
  title: string
  onExit: () => void
  points?: number
  pointsLabel?: string
  children: ReactNode
  gameId?: string
  clockOn?: boolean
  finished?: boolean
  score?: number
  better?: BoardBetter
  round?: number
  focus?: boolean
  fit?: boolean
  reactOn?: boolean
  reactWith?: string
}

export default function GameShell({
  title,
  onExit,
  points,
  pointsLabel = 'pts',
  children,
  gameId,
  clockOn = false,
  finished = false,
  score = 0,
  better = 'high',
  round = 0,
  focus = false,
  fit = false,
  reactOn,
  reactWith,
}: Props) {
  const { user } = useAuth()
  const seconds = useMatchClock(Boolean(gameId) && clockOn, finished, round)
  const [rows, setRows] = useState<BoardEntry[]>(() => (gameId ? listBoard(gameId, better) : []))
  const savedRound = useRef<number | null>(null)
  const showReact = reactOn ?? Boolean(clockOn)
  const localReact = useLocalReacts({
    selfName: user?.displayName || 'You',
    otherName: reactWith,
    reply: Boolean(reactWith),
    resetKey: round,
  })

  useEffect(() => {
    savedRound.current = null
    if (gameId) setRows(listBoard(gameId, better))
  }, [gameId, better, round])

  useEffect(() => {
    if (!gameId || !finished || savedRound.current === round) return
    savedRound.current = round
    setRows(
      recordBoard(
        gameId,
        {
          name: user?.displayName || 'Player',
          seconds: Math.max(1, seconds),
          score,
        },
        better,
      ),
    )
  }, [finished, gameId, round, score, better, seconds, user?.displayName])

  const reactPanel = showReact ? (
    <div className={fit ? '' : 'mt-3'}>
      <PlayerReactPanel reacts={localReact.reacts} onReact={localReact.onReact} />
    </div>
  ) : null

  const playArea = gameId && !focus ? (
    <div className="md:grid md:grid-cols-[minmax(0,1fr)_240px] md:items-start md:gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-8">
      <div className="min-w-0">
        {children}
        {reactPanel}
      </div>
      <aside className="mt-5 space-y-3 md:mt-0">
        <div className="rounded-[18px] border border-[#e5d8c5] bg-white px-3 py-2 text-center">
          <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#913a22] uppercase">This round</p>
          <p className="font-display text-2xl font-extrabold">{clockOn || finished ? `${Math.max(seconds, finished ? seconds : 0)}s` : '—'}</p>
          {finished ? <p className="text-xs font-bold text-[#594e60]">Solved in {Math.max(1, seconds)} seconds</p> : null}
        </div>
        <Leaderboard gameId={gameId} better={better} rows={rows} />
      </aside>
    </div>
  ) : fit ? (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {children}
      {reactPanel ? (
        <div className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-2" style={{ bottom: DICE_STRIP_H }}>
          <div className="pointer-events-auto w-full max-w-[360px]">{reactPanel}</div>
        </div>
      ) : null}
    </div>
  ) : (
    <>
      {children}
      {reactPanel}
    </>
  )

  return (
    <div className={`flex min-h-dvh justify-center bg-[#e8dcc8] ${fit ? 'items-stretch p-0 sm:p-3 md:p-4' : 'sm:items-center sm:p-6 md:items-stretch md:p-4 lg:p-6'}`}>
      <div className={`relative flex h-dvh w-full flex-col overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,#fff6e6_0%,#f4e6cf_55%,#ead7bc_100%)] text-[#211e37] ${fit ? 'sm:h-[calc(100dvh-1.5rem)] sm:rounded-[24px] sm:shadow-[0_24px_80px_#35263b33] sm:ring-1 sm:ring-[#211e3714] md:h-[calc(100dvh-2rem)]' : 'sm:h-[min(860px,calc(100dvh-48px))] sm:rounded-[30px] sm:shadow-[0_24px_80px_#35263b33] sm:ring-1 sm:ring-[#211e3714] md:h-auto md:min-h-[calc(100dvh-2rem)] md:overflow-visible md:rounded-[24px]'} ${focus ? 'max-w-none md:max-w-[min(100%,1180px)]' : 'max-w-[430px] md:max-w-6xl'}`}>
        <header className={`flex items-center justify-between gap-3 ${fit ? 'px-2 py-1 md:px-4' : `px-4 pb-2 md:px-8 ${focus ? 'pt-3 md:pt-4' : 'pt-4 md:pt-6'}`}`}>
          <button type="button" onClick={onExit} className={`rounded-full bg-[#211e37]/08 font-extrabold ${fit ? 'px-2.5 py-1 text-xs' : 'px-3 py-2 text-sm'}`}>
            ← Home
          </button>
          <div className="text-center">
            {fit ? null : <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#913a22] uppercase">Playback</p>}
            <h1 className={`font-display font-extrabold tracking-tight ${fit ? 'text-base md:text-xl' : 'text-xl md:text-3xl'}`}>{title}</h1>
          </div>
          <div className={`text-right text-xs font-extrabold text-[#c2410c] ${fit ? 'min-w-[52px]' : 'min-w-[72px]'}`}>
            {fit ? null : clockOn || finished ? <div>{Math.max(seconds, 0)}s</div> : null}
            {fit ? null : points != null ? `${points} ${pointsLabel}` : ''}
          </div>
        </header>
        <main className={`relative min-h-0 flex-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${fit ? 'flex flex-col overflow-hidden px-0 pb-0 md:px-2' : 'overflow-y-auto px-3 pb-6 md:overflow-visible md:px-8 md:pb-8'}`}>
          {fit ? <div className="flex min-h-0 flex-1 flex-col">{playArea}</div> : playArea}
        </main>
      </div>
    </div>
  )
}
