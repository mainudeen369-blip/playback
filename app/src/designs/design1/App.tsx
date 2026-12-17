import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../../auth/AuthContext'
import CuriosityBanner from '../../components/CuriosityBanner'
import GameThumb, { THUMB_KINDS } from '../../components/GameThumb'
import { CATALOG, gameIdByName, type CatalogGame, type HomeGameId } from '../../games/catalog'
import { play, unlockAudio } from '../../lib/sound'

export type { HomeGameId }

const glyphs: Record<string, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/></>,
  games: <><path d="M7 7h10a4 4 0 0 1 4 3l1 6a2.5 2.5 0 0 1-4 2l-3-3H9l-3 3a2.5 2.5 0 0 1-4-2l1-6a4 4 0 0 1 4-3Z"/><path d="M8 9v5m-2.5-2.5h5m5.5 0h.01m2-2h.01"/></>,
  friends: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-15a3 3 0 0 1 0 6m3 9v-2a4 4 0 0 0-2-3.5"/></>,
  profile: <><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/></>,
  right: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  chevron: <path d="m9 6 6 6-6 6"/>,
  paper: <><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 12h6m-6 4h6"/></>,
  hand: <path d="M7 13V7a1.5 1.5 0 0 1 3 0v4-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6c0 4-2.5 6-6 6h-1a6 6 0 0 1-5-3l-3-5a1.5 1.5 0 0 1 2.4-1.8L8 13"/>,
  guess: <><path d="M9 9a3 3 0 1 1 4 2.8c-.7.3-1 1-1 2.2m0 3h.01"/><circle cx="12" cy="12" r="9"/></>,
  grid: <><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 4v16M4 12h16"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  join: <><path d="M13 4h6v16h-6M3 12h12m-4-4 4 4-4 4"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  star: <path d="m12 2 2.7 6.8L22 12l-7.3 3.2L12 22l-2.7-6.8L2 12l7.3-3.2z"/>,
  bolt: <path d="m13 2-8 12h6l-1 8 9-12h-6z"/>,
  check: <path d="m5 12 4 4L19 6"/>,
}

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">{glyphs[name]}</svg>
}

const categories = [
  { name: 'Paper Games', icon: 'paper', color: 'bg-[#f8e8cc] text-[#754411]' },
  { name: 'Hand Games', icon: 'hand', color: 'bg-[#f8e0da] text-[#882f2d]' },
  { name: 'Guessing Games', icon: 'guess', color: 'bg-[#eee3f7] text-[#5e3979]' },
  { name: 'Board Games', icon: 'grid', color: 'bg-[#dceee5] text-[#235e53]' },
]

const games = CATALOG
type Game = CatalogGame
type Tab = 'Home' | 'Games' | 'Friends' | 'Profile'
type Panel = { type: 'game'; game: Game } | { type: 'create' | 'join' | 'daily' }

function GameArt({ kind }: { kind: string }) {
  const ink = '#0E1A38'
  const texture = useId()
  if (THUMB_KINDS.includes(kind)) return <GameThumb kind={kind} />
  return <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 160 160" preserveAspectRatio="xMidYMid slice" fill="none">
    <defs><pattern id={texture} width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".85" fill={ink} opacity=".22"/></pattern></defs>
    <circle cx="128" cy="25" r="38" fill={`url(#${texture})`}/>
    <circle cx="41" cy="86" r="32" fill={`url(#${texture})`}/>
    <path d="M25 26v12m-6-6h12m100 20v11m-5.5-5.5h11M114 16v7m-3.5-3.5h7" stroke={ink} strokeWidth="1.6" strokeLinecap="round"/>
    <circle cx="35" cy="60" r="2" fill={ink}/><circle cx="128" cy="36" r="1.7" fill={ink}/>
    <g stroke={ink} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
      {kind === 'crown' && <>
        <rect x="49" y="26" width="38" height="57" rx="5" fill={ink} transform="rotate(-17 49 26)"/>
        <rect x="45" y="22" width="38" height="57" rx="5" fill="#fff2cc" transform="rotate(-17 45 22)"/>
        <path d="m51 40 8 4 3-9 7 6 4-8 2 15-20 6z" fill="#ffbd48"/>
        <rect x="76" y="18" width="38" height="57" rx="5" fill={ink} transform="rotate(14 76 18)"/>
        <rect x="73" y="14" width="38" height="57" rx="5" fill="#fff8e3" transform="rotate(14 73 14)"/>
        <path d="M87 34c5-5 12 3 4 9l-7 5-5-8c-5-8 4-12 8-6Z" fill="#ec695e"/><path d="m76 22 4 1m13 42 4 1"/>
      </>}
      {kind === 'cricket' && <>
        <path d="m80 63 28-36c5-6 13 0 9 5L91 71z" fill="#fff3d9"/>
        <path d="m101 35 7-9c5-6 13 0 9 5l-8 10z" fill="#82414a"/>
        <path d="M71 82c-1-8-8-12-10-19-2-7 3-11 7-7l6 6-10-29c-2-7 6-10 9-3l9 22 1-30c0-6 8-6 8 0v32c4-6 9-1 9 3 5-3 9 1 8 6-1 8-6 12-8 19z" fill={ink}/>
        <path d="M67 78c-1-8-8-12-10-19-2-7 3-11 7-7l6 6-10-29c-2-7 6-10 9-3l9 22 1-30c0-6 8-6 8 0v32c4-6 9-1 9 3 5-3 9 1 8 6-1 8-6 12-8 19z" fill="#ffd994"/><path d="M70 59c6 0 9 4 10 8m6-16v6m9-4v6"/>
        <path d="M66 77h31v10H66z" fill="#f77365"/>
      </>}
      {kind === 'book' && <>
        <path d="M78 32 53 23l-18 8 7 42 35 7 40-9 8-41-14-7z" fill={ink}/>
        <path d="M79 28c-12-10-26-11-39-6l4 43c11-3 26 0 35 9 10-9 25-12 38-9l4-43c-15-5-31-4-42 6Z" fill="#fff4d8"/>
        <path d="M79 28v46M49 32c8-1 15 1 23 6m-22 2c8-1 15 1 22 6m-21 2c7 0 13 1 20 5m16 1c8-4 14-5 22-5m-22 12c8-4 14-5 21-5"/>
        <path d="m97 21-1 23 5-5 5 4 2-24z" fill="#f58065"/>
      </>}
      {kind === 'dots' && <g transform="rotate(-12 80 46)">
        <rect x="54" y="17" width="61" height="63" rx="5" fill={ink}/>
        <rect x="50" y="13" width="61" height="63" rx="5" fill="#fff4df"/>
        <path d="M64 28h16v16H64zm16 16h16v16H80z" fill="#ffc95e"/><path d="M80 44h16v16H80z" fill="#ed938b"/>
        {[28, 44, 60].map(y => [64, 80, 96].map(x => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill={ink} stroke="none"/>))}
        <path d="m91 73 30-38 5 4-30 38-7 4z" fill="#bc92ed"/><path d="m89 81 2-8 5 4z" fill="#ffda94"/>
      </g>}
      {!['crown', 'cricket', 'book', 'dots'].includes(kind) && (
        <g>
          <rect x="46" y="18" width="68" height="68" rx="16" fill="#fff7e8" stroke={ink} strokeWidth="2.4"/>
          <text x="80" y="60" textAnchor="middle" fill={ink} fontSize="22" fontWeight="800" fontFamily="Nunito, sans-serif">
            {kind.slice(0, 3).toUpperCase()}
          </text>
        </g>
      )}
    </g>
  </svg>
}

function Avatar({ large = false }: { large?: boolean }) {
  return <svg aria-hidden="true" className={large ? 'size-20' : 'size-11'} viewBox="0 0 48 48">
    <circle cx="24" cy="24" r="23" fill="#f7d995"/><path d="M8 41c2-8 8-12 16-12s14 4 16 12a23 23 0 0 1-32 0" fill="#388e7e"/>
    <path d="M13 23c-2-9 3-15 11-15 8 0 13 6 11 15l-4 7H17z" fill="#242039"/>
    <path d="M19 29h10v7c-3 4-7 4-10 0z" fill="#b66a43"/><path d="M15 23c0 7 4 11 9 11s9-4 9-11v-5c-5 0-7-2-9-4-2 4-5 5-9 5z" fill="#d78e5c"/>
    <path d="M20 23h.1m7.9 0h.1m-6.4 5q2.3 2 4.6 0" stroke="#282137" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
    <circle cx="24" cy="24" r="22.5" fill="none" stroke="#242039" strokeWidth="1.2"/>
  </svg>
}

function GameCard({ game, onClick }: { game: Game; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        unlockAudio()
        play('tap')
        onClick()
      }}
      className="card-invite group flex h-full min-w-0 flex-col gap-2 rounded-[18px] border border-[#E5D8C5] bg-white p-3 text-left shadow-sm transition-transform hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className={`aspect-square w-full overflow-hidden rounded-[14px] ${game.tone}`}>
        <GameArt kind={game.icon} />
      </div>
      <div className="mt-auto flex items-end justify-between gap-1 pt-1">
        <span className="min-w-0">
          <span className="block text-[15px] font-extrabold tracking-tight">{game.name}</span>
          <span className="block text-xs font-semibold text-[#4A5568]">{game.players}</span>
        </span>
        <span className={`play-pulse inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white shadow-sm ${game.play}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </div>
    </button>
  )
}

function FeaturedSlider({ games, onOpen }: { games: Game[]; onOpen: (game: Game) => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const paused = useRef(false)
  const drag = useRef({ active: false, dragging: false, moved: false, x: 0, left: 0, pointerId: -1 })
  const [held, setHeld] = useState(false)

  function stopAuto() {
    if (paused.current) return
    paused.current = true
    setHeld(true)
  }

  function step() {
    const el = scroller.current
    const card = el?.querySelector<HTMLElement>('[data-featured-card]')
    if (!el || !card) return 0
    const gap = Number.parseFloat(getComputedStyle(el).columnGap || '0') || 0
    return card.offsetWidth + gap
  }

  function slide(dir: 1 | -1) {
    const el = scroller.current
    if (!el) return
    const distance = step()
    if (!distance) return
    const max = Math.max(0, el.scrollWidth - el.clientWidth)
    let next = el.scrollLeft + dir * distance
    if (dir > 0 && el.scrollLeft >= max - 4) next = 0
    if (dir < 0 && el.scrollLeft <= 4) next = max
    el.scrollTo({ left: next, behavior: 'smooth' })
  }

  useEffect(() => {
    if (held) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      if (!paused.current) slide(1)
    }, 2000)
    return () => window.clearInterval(id)
  }, [held])

  return (
    <div
      className="relative"
      onPointerDown={stopAuto}
      onTouchStart={stopAuto}
    >
      <div className="mb-2 flex items-center justify-end gap-1.5">
        <button
          type="button"
          aria-label="Previous featured games"
          onClick={() => {
            stopAuto()
            slide(-1)
          }}
          className="grid size-9 place-items-center rounded-full border border-[#e0d2be] bg-[#fff9ef] text-[#7c2d12]"
        >
          <span className="inline-block" style={{ transform: 'rotate(180deg)' }}><Icon name="chevron" size={16} /></span>
        </button>
        <button
          type="button"
          aria-label="Next featured games"
          onClick={() => {
            stopAuto()
            slide(1)
          }}
          className="grid size-9 place-items-center rounded-full border border-[#e0d2be] bg-[#fff9ef] text-[#7c2d12]"
        >
          <Icon name="chevron" size={16} />
        </button>
      </div>
      <div
        ref={scroller}
        className="featured-slider"
        aria-label="Featured games slider"
        onPointerDown={(event) => {
          stopAuto()
          if (event.pointerType !== 'mouse' || event.button !== 0) return
          const el = scroller.current
          if (!el) return
          el.scrollTo({ left: el.scrollLeft, behavior: 'auto' })
          drag.current = {
            active: true,
            dragging: false,
            moved: false,
            x: event.clientX,
            left: el.scrollLeft,
            pointerId: event.pointerId,
          }
        }}
        onPointerMove={(event) => {
          const el = scroller.current
          if (!drag.current.active || !el) return
          const dx = event.clientX - drag.current.x
          if (!drag.current.dragging && Math.abs(dx) > 12) {
            drag.current.dragging = true
            drag.current.moved = true
            el.classList.add('is-dragging')
            el.setPointerCapture(event.pointerId)
          }
          if (!drag.current.dragging) return
          el.scrollLeft = drag.current.left - dx
        }}
        onPointerUp={(event) => {
          const el = scroller.current
          drag.current.active = false
          drag.current.dragging = false
          el?.classList.remove('is-dragging')
          if (el?.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId)
        }}
        onPointerCancel={() => {
          drag.current.active = false
          drag.current.dragging = false
          drag.current.moved = false
          scroller.current?.classList.remove('is-dragging')
        }}
        onClickCapture={(event) => {
          if (!drag.current.moved) return
          drag.current.moved = false
          event.preventDefault()
          event.stopPropagation()
        }}
      >
        {games.map((game) => (
          <div key={game.id} data-featured-card className="featured-slide">
            <GameCard game={game} onClick={() => onOpen(game)} />
          </div>
        ))}
      </div>
    </div>
  )
}

const TAB_LABEL: Record<Tab, string> = { Home: 'Home', Games: 'Games', Friends: 'Multiplayer', Profile: 'Profile' }

function MultiplayerGames({ onPlayOnline }: { onPlayOnline?: (id: HomeGameId) => void }) {
  return (
    <section aria-label="Multiplayer games" className="space-y-2">
      <h2 className="font-display text-[23px] font-extrabold tracking-[-0.055em]">Play online</h2>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {CATALOG.map((game) => (
          <button
            key={game.id}
            type="button"
            onClick={() => { unlockAudio(); play('tap'); onPlayOnline?.(game.id) }}
            className="card-invite group flex h-full min-w-0 flex-col gap-2 rounded-[18px] border border-[#E5D8C5] bg-white p-3 text-left shadow-sm transition-transform hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className={`aspect-square w-full overflow-hidden rounded-[14px] ${game.tone}`}>
              <GameArt kind={game.icon} />
            </div>
            <span className="block text-[15px] leading-tight font-extrabold tracking-tight">{game.name}</span>
            <span className="block text-xs font-semibold text-[#4A5568]">{game.players} · online</span>
            <span className={`mt-auto flex min-h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-extrabold text-white ${game.play}`}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
              Play online
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="flex min-h-9 items-center justify-between gap-2">
    <h2 className="font-display text-[23px] font-extrabold leading-tight tracking-[-0.055em]">{title}</h2>{action}
  </div>
}

function RoomActions({ onOpenFriends }: { onOpenFriends?: (mode?: 'menu' | 'create' | 'join') => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {(
        [
          { type: 'create' as const, name: 'Create Room', icon: 'plus' },
          { type: 'join' as const, name: 'Join Room', icon: 'join' },
        ] as const
      ).map(({ type, name, icon }) => (
        <button
          key={name}
          type="button"
          onClick={() => onOpenFriends?.(type)}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-[14px] border border-ink text-sm font-extrabold ${type === 'create' ? 'bg-ink text-[#fff7e9] hover:bg-[#302d4e]' : 'bg-[#fffaf1] hover:bg-[#f9e8ce]'}`}
        >
          <Icon name={icon} size={17} />
          {name}
        </button>
      ))}
    </div>
  )
}


export default function App({
  onPlayGame,
  onPlayOnline,
  onOpenFriends,
  onAdmin,
  sessionBar,
}: {
  onPlayGame?: (id: HomeGameId) => void
  onPlayOnline?: (id: HomeGameId) => void
  onOpenFriends?: (mode?: 'menu' | 'create' | 'join', game?: HomeGameId) => void
  onAdmin?: () => void
  sessionBar?: ReactNode
}) {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('Home')
  const [filter, setFilter] = useState('All')
  const [panel, setPanel] = useState<Panel | null>(null)
  const [imageFailed, setImageFailed] = useState(false)
  const [dailyPick, setDailyPick] = useState<number | null>(null)
  const [dailyTarget, setDailyTarget] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  const scroll = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const multiplayer = useRef<HTMLElement>(null)

  useEffect(() => {
    if (panel && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [panel])

  function go(next: Tab, category = 'All') {
    setTab(next); setFilter(category); scroll.current?.scrollTo({ top: 0 })
  }

  function open(next: Panel) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPanel(next)
  }

  function close() {
    dialog.current?.close()
    setPanel(null)
    opener.current?.focus()
  }

  function playDaily(pick: number) {
    const target = Math.floor(Math.random() * 6) + 1
    setDailyPick(pick); setDailyTarget(target)
    if (pick === target) setDone(true)
  }

  return <div className="flex min-h-dvh justify-center bg-[#e9dfcf] sm:items-center sm:bg-[radial-gradient(ellipse_at_50%_38%,#faf1de_0%,#e9ddcc_68%,#e2d4c4_100%)] sm:p-6 md:items-stretch md:bg-[#f4eadb] md:p-0">
    <div className="relative flex h-dvh w-full max-w-[393px] flex-col overflow-hidden bg-cream text-ink sm:h-[min(852px,calc(100dvh-48px))] sm:rounded-[34px] sm:ring-1 sm:ring-[#26213a]/10 sm:shadow-[0_24px_90px_#35263b22,0_4px_16px_#35263b14] md:mx-auto md:h-auto md:min-h-dvh md:max-w-6xl md:overflow-visible md:rounded-none md:shadow-none md:ring-0">
      <main ref={scroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:overflow-visible">
        {tab === 'Home' ? <div className="space-y-[13px] px-4 pb-5 pt-1 md:space-y-6 md:px-8 md:pt-6">
          {sessionBar ? <div className="mb-1">{sessionBar}</div> : null}
          <CuriosityBanner />
          <header className="flex min-h-[53px] items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="grid size-6 -rotate-6 place-items-center rounded-[7px] bg-[#f79453] ring-1 ring-ink"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M5 4v8l7-4z" fill="#201d35"/><path d="M2 5v6" stroke="#201d35" strokeWidth="1.5" strokeLinecap="round"/></svg></span>
                <span className="font-display text-[27px] leading-[0.95] font-extrabold tracking-[-0.09em]">PLAYBACK<span className="text-[#ae471f]">.</span></span>
              </div>
              <p className="mt-1.5 text-sm leading-tight font-semibold text-muted">Hey, ready to play?</p>
            </div>
            <button type="button" aria-label="Open profile" onClick={() => go('Profile')} className="rounded-full transition-transform hover:scale-105"><Avatar/></button>
          </header>

          <section aria-labelledby="hero-title" className="relative isolate flex min-h-[219px] overflow-hidden rounded-[22px] bg-[#171b34] px-[15px] py-[15px] text-[#fff7e8] shadow-[0_5px_12px_#221d312b]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-[70%] overflow-hidden">
              {!imageFailed ? <img src="/playback-friends.png" alt="" onError={() => setImageFailed(true)} className="absolute top-1/2 right-[-11px] w-[calc(100%+17px)] max-w-none -translate-y-1/2 [mask-image:linear-gradient(to_right,transparent_1%,black_19%,black_97%,transparent)]"/> : <span className="absolute right-6 bottom-12 text-[#f4b451]"><Icon name="friends" size={88}/></span>}
              <div className="absolute inset-0 bg-[linear-gradient(90deg,#171b34_0%,#171b34e6_13%,#171b347d_30%,transparent_53%)]"/>
            </div>
            <div className="relative flex flex-col items-start justify-center">
              <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#37334b] px-2 py-1 text-xs leading-none font-extrabold tracking-[0.09em] text-[#ffdc8c]"><Icon name="star" size={11}/>THE 90s ARE BACK</span>
              <h1 id="hero-title" className="font-display text-[28px] leading-[1.02] font-extrabold tracking-[-0.065em] drop-shadow-[0_2px_3px_#171b34]">Your childhood.<br/>Your games.<br/><span className="text-[#ffd27c]">Your friends.</span></h1>
              <button type="button" onClick={() => { unlockAudio(); play('join'); go('Friends') }} className="hero-cta-glow mt-3.5 flex min-h-11 items-center gap-2 rounded-[11px] bg-[linear-gradient(90deg,#ffa66e,#ffd27c,#ffa66e)] px-2.5 text-sm font-extrabold tracking-[-0.045em] text-[#2b2033] shadow-[0_2px_0_#8a422e] transition-colors">Play with Friends <Icon name="right" size={16}/></button>
            </div>
          </section>

          <section aria-label="Featured Games">
            <SectionTitle title="Featured Games" action={<button type="button" onClick={() => go('Games')} className="flex min-h-11 items-center gap-1 rounded-md pl-2 text-sm font-extrabold text-[#913a22]">View all <Icon name="right" size={15}/></button>}/>
            <FeaturedSlider games={CATALOG} onOpen={(game) => open({ type: 'game', game })} />
          </section>

          <section aria-label="Game Categories">
            <SectionTitle title="Game Categories"/>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {categories.map(({ name, icon, color }) => <button type="button" key={name} onClick={() => go('Games', name)} className="group flex flex-col items-center gap-1.5 rounded-[13px] py-1 text-center text-sm leading-[1.08] font-extrabold">
                <span className={`grid h-11 w-full place-items-center rounded-[13px] transition-transform group-hover:-translate-y-0.5 ${color}`}><Icon name={icon}/></span>
                <span>{name.split(' ')[0]}<br/>Games</span>
              </button>)}
            </div>
          </section>

          <section ref={multiplayer} tabIndex={-1} aria-label="Multiplayer" className="rounded-[18px] border border-[#e6d9c6] bg-[#f5ead8] p-3 focus-visible:outline-2 focus-visible:outline-offset-2">
            <h2 className="font-display text-[22px] font-extrabold tracking-[-0.055em]">Multiplayer</h2>
            <p className="mb-2.5 text-sm font-semibold text-muted">Round up the old gang.</p>
            <RoomActions onOpenFriends={onOpenFriends}/>
            <button type="button" onClick={() => { unlockAudio(); play('tap'); go('Friends') }} className="mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(90deg,#ffa66e,#ffd27c,#ffa66e)] text-sm font-extrabold text-[#2b2033] shadow-[0_2px_0_#8a422e]">
              All multiplayer games <Icon name="right" size={16}/>
            </button>
          </section>

          <section aria-label="Daily Challenge">
            <button type="button" onClick={() => open({type: 'daily'})} className="flex min-h-[86px] w-full items-center gap-3 rounded-[18px] border border-[#d9bd6c] bg-[#fbe5a7] p-3 text-left hover:bg-[#fadd91]">
              <span className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-ink text-[#ffd27c]"><Icon name={done ? 'check' : 'bolt'}/></span>
              <span className="flex-1"><span className="block font-display text-xl font-extrabold tracking-[-0.055em]">Daily Challenge</span><span className="text-sm font-semibold">{done ? 'Challenge complete!' : 'Read the bowler’s next move.'}</span></span><Icon name="chevron" size={19}/>
            </button>
          </section>
        </div> : <div className="space-y-4 px-4 py-4 md:px-8 md:py-6">
          {sessionBar ? <div>{sessionBar}</div> : null}
          <header><p className="text-sm font-extrabold tracking-[0.12em] text-[#913a22]">PLAYBACK</p><h1 className="font-display text-4xl font-extrabold tracking-[-0.07em]">{TAB_LABEL[tab]}</h1></header>
          {tab === 'Games' && <>
            <div aria-label="Filter games" className="flex flex-wrap gap-2">{['All', ...categories.map(category => category.name)].map(name => <button key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)} className={`min-h-11 rounded-full border border-ink px-3 text-sm font-extrabold ${filter === name ? 'bg-ink text-cream' : 'bg-[#fff9ee]'}`}>{name}</button>)}</div>
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 lg:grid-cols-4">{games.filter(game => filter === 'All' || game.category === filter).map(game => <GameCard key={game.name} game={game} onClick={() => open({type: 'game', game})}/>)}</div>
          </>}
          {tab === 'Friends' && (
            <>
              <section className="space-y-3 rounded-[20px] bg-[#f5ead8] p-4">
                <h2 className="font-display text-2xl font-extrabold tracking-tight">Round up the old gang</h2>
                <p className="text-sm text-muted">Pick any game below to play online, or create a room, share the code, and play with up to 6 friends.</p>
                <RoomActions onOpenFriends={onOpenFriends} />
              </section>
              <MultiplayerGames onPlayOnline={onPlayOnline} />
            </>
          )}
          {tab === 'Profile' && (
            <section className="space-y-3 rounded-[20px] bg-[#f5ead8] p-4">
              <Avatar large />
              <h2 className="font-display text-2xl font-extrabold">{user?.displayName || 'Player'}</h2>
              <p className="text-sm text-muted">
                {user?.isAdmin ? 'Admin — upload a comedy clip for each Ludo move.' : 'Your name and points for this session.'}
              </p>
              {user?.isAdmin && onAdmin ? (
                <button
                  type="button"
                  onClick={onAdmin}
                  className="min-h-12 w-full rounded-[14px] bg-[#211e37] text-sm font-extrabold text-white"
                >
                  Comedy reactions — upload clips
                </button>
              ) : null}
              <div className="rounded-xl bg-cream p-3 text-sm font-extrabold">Daily Challenge: {done ? 'Complete' : 'Not yet complete'}</div>
            </section>
          )}
        </div>}
      </main>

      <footer className="z-10 shrink-0 border-t border-[#e9ddcb] bg-[#fff9ef] px-3 pt-1 shadow-[0_-5px_20px_#392b2210] md:px-8">
        <nav aria-label="Main navigation" className="grid grid-cols-4 gap-1 md:mx-auto md:max-w-xl">
          {(['Home', 'Games', 'Friends', 'Profile'] as const).map(item => <button type="button" key={item} aria-current={tab === item ? 'page' : undefined} onClick={() => { unlockAudio(); play('tap'); go(item) }} className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-[13px] leading-tight font-extrabold ${tab === item ? 'text-[#85371f]' : 'text-[#50495c]'}`}>
            <span className={`grid h-6 w-11 place-items-center rounded-full ${tab === item ? 'bg-[#ffddc3]' : ''}`}><Icon name={item.toLowerCase()} size={18}/></span>{TAB_LABEL[item]}
          </button>)}
        </nav>
        <div aria-hidden="true" className="mx-auto my-[5px] h-1 w-[104px] rounded-full bg-ink md:hidden"/>
      </footer>

      <dialog ref={dialog} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === dialog.current) close() }} aria-labelledby="panel-title" className="fixed inset-0 m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[360px] overflow-y-auto rounded-[22px] border border-[#e8dbc6] bg-cream p-0 text-ink shadow-2xl backdrop:bg-[#17152d]/55 md:max-w-md">
        {panel && <div className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="panel-title" className="font-display text-[26px] font-extrabold tracking-[-0.055em]">{panel.type === 'game' ? panel.game.name : panel.type === 'create' ? 'Create Room' : panel.type === 'join' ? 'Join Room' : 'Daily Challenge'}</h2>
            <button type="button" aria-label="Close dialog" onClick={close} className="grid size-11 shrink-0 place-items-center rounded-full bg-[#efe4d4]"><Icon name="close"/></button>
          </div>
          {panel.type === 'game' && (
            <>
              <div className={`mx-auto aspect-square w-full max-w-[200px] overflow-hidden rounded-[16px] ${panel.game.tone}`}>
                <GameArt kind={panel.game.icon} />
              </div>
              <p className="text-sm font-extrabold text-[#913a22]">
                {panel.game.category} · {panel.game.players}
              </p>
              <h3 className="font-extrabold">How to play</h3>
              <p className="text-sm leading-relaxed text-muted">{panel.game.rules}</p>
              {onPlayGame && gameIdByName[panel.game.name] ? (
                <button
                  type="button"
                  onClick={() => {
                    close()
                    onPlayGame(gameIdByName[panel.game.name])
                  }}
                  className={`min-h-11 w-full rounded-xl text-sm font-extrabold text-white ${panel.game.play}`}
                >
                  Play {panel.game.name}
                </button>
              ) : null}
              {onPlayOnline && gameIdByName[panel.game.name] ? (
                <button
                  type="button"
                  onClick={() => {
                    close()
                    onPlayOnline(gameIdByName[panel.game.name])
                  }}
                  className="min-h-11 w-full rounded-xl bg-ink text-sm font-extrabold text-cream"
                >
                  Play online
                </button>
              ) : null}
            </>
          )}
          {panel.type === 'create' && (
            <div className="space-y-3">
              <p className="text-sm text-muted">Opens the live friends lobby so you can share a real room code.</p>
              <button
                type="button"
                onClick={() => {
                  close()
                  onOpenFriends?.('create')
                }}
                className="min-h-11 w-full rounded-xl bg-ink text-sm font-extrabold text-cream"
              >
                Create live room
              </button>
            </div>
          )}
          {panel.type === 'join' && (
            <div className="space-y-3">
              <p className="text-sm text-muted">Join a friend’s room with their 4-letter code.</p>
              <button
                type="button"
                onClick={() => {
                  close()
                  onOpenFriends?.('join')
                }}
                className="min-h-11 w-full rounded-xl bg-ink text-sm font-extrabold text-cream"
              >
                Open join lobby
              </button>
            </div>
          )}
          {panel.type === 'daily' && <><p className="text-sm text-muted">Finger Cricket twist: match the bowler’s number to take a wicket. Pick a number from 1 to 6.</p><div className="grid grid-cols-6 gap-1.5">{[1, 2, 3, 4, 5, 6].map(number => <button key={number} type="button" disabled={done} aria-label={`Pick ${number}`} onClick={() => playDaily(number)} className="min-h-11 rounded-lg bg-[#fbe5a7] font-extrabold enabled:hover:bg-[#fad477] disabled:bg-[#efe4d4]">{number}</button>)}</div><p role="status" className="text-sm font-bold text-muted">{done ? `Wicket! You both picked ${dailyTarget}. Challenge complete.` : dailyTarget !== null ? `You picked ${dailyPick} and the bowler picked ${dailyTarget}. Try again!` : ''}</p></>}
        </div>}
      </dialog>
    </div>
  </div>
}
