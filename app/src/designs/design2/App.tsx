import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'

type Tab = 'home' | 'games' | 'friends' | 'profile'

const games = [
  { name: 'Raja Rani', players: '4–6 Players', tone: 'bg-[#FFE8E5]', accent: 'bg-[#C2410C]', art: 'crown' },
  { name: 'Finger Cricket', players: '2 Players', tone: 'bg-[#E0F7F4]', accent: 'bg-[#006A61]', art: 'cricket' },
  { name: 'Book Cricket', players: '2–4 Players', tone: 'bg-[#FFF3D1]', accent: 'bg-[#9A5B00]', art: 'book' },
  { name: 'Dots & Boxes', players: '2–4 Players', tone: 'bg-[#FFEDE5]', accent: 'bg-[#C2410C]', art: 'dots' },
] as const

const categories = [
  { name: 'Paper Games', subtitle: 'Chits & Grids', icon: 'description', tone: 'bg-[#FFE8E5] text-[#0E1A38]' },
  { name: 'Hand Games', subtitle: 'Quick Reflex', icon: 'pan_tool', tone: 'bg-[#E0F7F4] text-[#006A61]' },
  { name: 'Guessing Games', subtitle: 'Bluff & Luck', icon: 'psychology', tone: 'bg-[#FFF3D1] text-[#9A5B00]' },
  { name: 'Board Games', subtitle: 'Classic Tactics', icon: 'grid_view', tone: 'bg-[#FFEDE5] text-[#C2410C]' },
] as const

function Icon({ name, filled = false, className = '' }: { name: string; filled?: boolean; className?: string }) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      style={filled ? { fontVariationSettings: "'FILL' 1" } : undefined}
      aria-hidden="true"
    >
      {name}
    </span>
  )
}

function GameArt({ kind }: { kind: string }) {
  const ink = '#0E1A38'
  const texture = useId()
  return (
    <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 160 160" preserveAspectRatio="xMidYMid slice" fill="none">
      <defs>
        <pattern id={texture} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".85" fill={ink} opacity=".18" />
        </pattern>
      </defs>
      <circle cx="128" cy="35" r="48" fill={`url(#${texture})`} />
      <circle cx="28" cy="132" r="40" fill={`url(#${texture})`} />
      <g stroke={ink} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        {kind === 'crown' && (
          <>
            <rect x="48" y="42" width="42" height="58" rx="5" fill="#FFF9F0" transform="rotate(-12 48 42)" />
            <path d="m55 58 10 5 4-11 8 7 5-10 3 18-24 7z" fill="#FFB703" />
            <rect x="78" y="38" width="42" height="58" rx="5" fill="#FFE8E5" transform="rotate(10 78 38)" />
          </>
        )}
        {kind === 'cricket' && (
          <>
            <path d="M62 118c-2-10-10-15-12-24-2-9 4-14 9-9l7 7-12-36c-2-8 7-12 11-4l11 27 1-36c0-7 9-7 9 0v38c5-7 11-1 11 4 6-4 11 1 10 7-1 10-7 15-10 24z" fill="#14B8A6" />
            <path d="m88 78 28-36c5-6 13 0 9 5L99 88z" fill="#FFF9F0" />
          </>
        )}
        {kind === 'book' && (
          <>
            <path d="M80 40c-14-12-30-13-44-7l5 50c13-4 30 0 40 10 11-10 28-14 42-10l5-50c-16-6-34-5-48 7Z" fill="#FFF9F0" />
            <path d="M80 40v53M48 45c9-1 17 1 26 7m-25 3c9-1 17 1 25 7m18 1c9-4 16-6 25-6" strokeWidth="1.6" />
            <path d="m102 34-1 26 6-6 6 5 2-27z" fill="#FF6B5B" />
          </>
        )}
        {kind === 'dots' && (
          <g transform="rotate(-8 80 80)">
            <rect x="42" y="38" width="76" height="76" rx="8" fill="#FFF9F0" />
            <path d="M58 54h20v20H58zm20 20h20v20H78z" fill="#FFB703" />
            <path d="M78 74h20v20H78z" fill="#FF6B5B" />
            {[54, 74, 94].map((y) =>
              [58, 78, 98].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4" fill={ink} stroke="none" />),
            )}
          </g>
        )}
      </g>
    </svg>
  )
}

function Avatar() {
  return (
    <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 48 48">
      <circle cx="24" cy="24" r="23" fill="#FFB703" />
      <path d="M8 41c2-8 8-12 16-12s14 4 16 12a23 23 0 0 1-32 0" fill="#006A61" />
      <path d="M13 23c-2-9 3-15 11-15 8 0 13 6 11 15l-4 7H17z" fill="#0E1A38" />
      <path d="M19 29h10v7c-3 4-7 4-10 0z" fill="#B66A43" />
      <path d="M15 23c0 7 4 11 9 11s9-4 9-11v-5c-5 0-7-2-9-4-2 4-5 5-9 5z" fill="#D78E5C" />
      <path d="M20 23h.1m7.9 0h.1m-6.4 5q2.3 2 4.6 0" stroke="#0E1A38" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="d2 flex min-h-dvh justify-center bg-[#EFE4D2] sm:items-center sm:p-6">
      <div className="relative flex h-dvh w-full max-w-md flex-col overflow-hidden bg-[#FFF9F0] text-[#0E1A38] sm:h-[min(884px,calc(100dvh-48px))] sm:rounded-[28px] sm:shadow-[0_24px_80px_#0E1A3822] sm:ring-1 sm:ring-[#0E1A3812]">
        {children}
      </div>
    </div>
  )
}

export default function Design2({ onPlayRajaRani }: { onPlayRajaRani?: () => void }) {
  const [tab, setTab] = useState<Tab>('home')
  const [roomDraft, setRoomDraft] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [feedback, setFeedback] = useState('')
  const multiplayer = useRef<HTMLElement>(null)
  const featured = useRef<HTMLElement>(null)
  const scroll = useRef<HTMLElement>(null)

  function go(next: Tab) {
    setTab(next)
    scroll.current?.scrollTo({ top: 0 })
  }

  function createRoom() {
    const code = `PB-${Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')}`
    setRoomCode(code)
    setFeedback(`Room ready: ${code}`)
    multiplayer.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  function joinRoom(event?: FormEvent) {
    event?.preventDefault()
    const code = roomDraft.trim().toUpperCase()
    if (!code) {
      setFeedback('Enter a room code first.')
      return
    }
    setFeedback(
      roomCode && code === roomCode
        ? `Joined preview room ${code}.`
        : 'No matching room in this preview. Create a room first, then try its code.',
    )
  }

  return (
    <Shell>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#E5D8C5] bg-[#FFF9F0]/95 px-4 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF6B35] to-[#FF6B5B] shadow-sm" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="5" width="18" height="14" rx="4" fill="#FFF9F0" />
              <path d="M10 9.2 15.5 12 10 14.8V9.2Z" fill="#0E1A38" />
              <circle cx="6.5" cy="12" r="1.2" fill="#006A61" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="font-d2-headline text-lg font-bold leading-none tracking-tight">PLAYBACK</span>
            <span className="text-xs font-medium text-[#4A5568]">Hey, ready to play?</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-label="Notifications"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E5D8C5] bg-white text-[#0E1A38] shadow-sm active:scale-95"
          >
            <Icon name="notifications" className="text-[22px]" />
            <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[#FF6B5B] ring-2 ring-white" />
          </button>
          <button
            type="button"
            aria-label="Player Profile"
            onClick={() => go('profile')}
            className="block h-10 w-10 overflow-hidden rounded-full border-2 border-[#FFB703] shadow-sm"
          >
            <Avatar />
          </button>
        </div>
      </header>

      <main ref={scroll} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pt-4 pb-28 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tab === 'home' && (
          <>
            <section aria-labelledby="hero-heading">
              <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E5D8C5] bg-white shadow-md">
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#FFF3D1]">
                  <img
                    src="/playback-friends.png"
                    alt="Friends sitting together playing 1990s childhood games"
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-[#E5D8C5] bg-white/95 px-3 py-1 shadow-sm">
                    <Icon name="auto_awesome" filled className="text-[14px] text-[#C2410C]" />
                    <span className="text-[11px] font-semibold tracking-wide text-[#0E1A38]">90s Playroom Live</span>
                  </div>
                </div>
                <div className="flex flex-col gap-3 bg-gradient-to-b from-white to-[#FDF5E8] p-4">
                  <div className="flex flex-col gap-1">
                    <h1 id="hero-heading" className="font-d2-headline text-[28px] leading-[34px] font-bold tracking-tight text-balance">
                      Your childhood. Your games. Your friends.
                    </h1>
                    <p className="text-sm leading-5 text-[#4A5568]">The games we grew up playing are back!</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => multiplayer.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#C2410C] px-4 py-3 text-white shadow-md active:scale-95"
                    >
                      <Icon name="group" className="text-[22px]" />
                      <span className="text-sm font-semibold whitespace-nowrap">Play with Friends</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => featured.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#D8F5F0] px-4 py-3 text-[#004D46] active:scale-95"
                    >
                      <span className="text-sm font-semibold whitespace-nowrap">Explore Games</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section ref={featured} id="featured-games" aria-labelledby="featured-heading" className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 id="featured-heading" className="font-d2-headline text-xl font-bold tracking-tight">
                  Featured Games
                </h2>
                <button type="button" onClick={() => go('games')} className="inline-flex items-center gap-0.5 text-sm font-semibold text-[#C2410C]">
                  See all
                  <Icon name="chevron_right" className="text-[20px]" />
                </button>
              </div>
              <div className="grid grid-cols-2 items-stretch gap-3">
                {games.map((game) => (
                  <article key={game.name} className="flex h-full flex-col gap-2 rounded-2xl border border-[#E5D8C5] bg-white p-3 shadow-sm">
                    <div className={`aspect-square w-full overflow-hidden rounded-xl ${game.tone}`}>
                      <GameArt kind={game.art} />
                    </div>
                    <div className="mt-auto flex items-end justify-between gap-1 pt-1">
                      <div className="min-w-0">
                        <h3 className="font-d2-headline text-base font-semibold">{game.name}</h3>
                        <p className="text-xs font-medium text-[#4A5568]">{game.players}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Play ${game.name}`}
                        onClick={() => {
                          if (game.name === 'Raja Rani' && onPlayRajaRani) onPlayRajaRani()
                        }}
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-sm active:scale-95 ${game.accent}`}
                      >
                        <Icon name="play_arrow" filled className="text-[20px]" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section aria-labelledby="categories-heading" className="flex flex-col gap-3">
              <h2 id="categories-heading" className="font-d2-headline text-xl font-bold tracking-tight">
                Game Categories
              </h2>
              <div className="grid grid-cols-2 items-stretch gap-3">
                {categories.map((category) => (
                  <button
                    key={category.name}
                    type="button"
                    onClick={() => go('games')}
                    className="flex h-full items-center gap-3 rounded-2xl border border-[#E5D8C5] bg-white p-3 text-left shadow-sm transition-shadow hover:shadow-md"
                  >
                    <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${category.tone}`}>
                      <Icon name={category.icon} className="text-[24px]" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-d2-headline text-base font-semibold">{category.name}</span>
                      <span className="block text-xs font-medium text-[#4A5568]">{category.subtitle}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section ref={multiplayer} id="play-with-friends" aria-labelledby="multiplayer-heading" className="flex flex-col gap-3">
              <div className="flex flex-col gap-3 rounded-2xl border border-[#E5D8C5] bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 id="multiplayer-heading" className="font-d2-headline text-xl font-bold tracking-tight">
                      Play with Friends
                    </h2>
                    <p className="text-xs font-medium text-[#4A5568]">Host a private table or jump in with a code</p>
                  </div>
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E0F7F4] text-[#006A61]" aria-hidden="true">
                    <Icon name="diversity_3" className="text-[22px]" />
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={createRoom}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#C2410C] px-3 py-3 text-white shadow-sm active:scale-95"
                  >
                    <Icon name="add_circle" className="text-[20px]" />
                    <span className="text-sm font-semibold whitespace-nowrap">Create a Room</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => joinRoom()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#006A61] px-3 py-3 text-white shadow-sm active:scale-95"
                  >
                    <Icon name="meeting_room" className="text-[20px]" />
                    <span className="text-sm font-semibold whitespace-nowrap">Join a Room</span>
                  </button>
                </div>
                <form onSubmit={joinRoom} className="border-t border-[#E5D8C5] pt-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-semibold">Enter Room Code</span>
                    <div className="flex items-center gap-2">
                      <div className="relative flex flex-1 items-center">
                        <Icon name="pin" className="pointer-events-none absolute left-3 text-[20px] text-[#4A5568]" />
                        <input
                          value={roomDraft}
                          onChange={(event) => {
                            setRoomDraft(event.target.value.toUpperCase())
                            setFeedback('')
                          }}
                          maxLength={8}
                          placeholder="PB-1996"
                          className="w-full rounded-xl border border-[#E5D8C5] bg-[#FDF5E8] py-2.5 pr-3 pl-10 font-mono text-[15px] tracking-[1.5px] text-[#0E1A38] uppercase outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-[#4A5568] focus:border-[#006A61] focus:ring-1 focus:ring-[#006A61]"
                        />
                      </div>
                      <button type="submit" className="shrink-0 rounded-xl bg-[#D8F5F0] px-4 py-2.5 text-sm font-semibold text-[#004D46] active:scale-95">
                        Go
                      </button>
                    </div>
                  </label>
                  {feedback ? <p role="status" className="mt-2 text-xs font-medium text-[#006A61]">{feedback}</p> : null}
                </form>
              </div>
            </section>

            <section aria-labelledby="challenge-heading">
              <article className="flex flex-col gap-3 rounded-2xl border border-[#E5D8C5] bg-gradient-to-br from-[#FFF3D1] via-[#FFEDE5] to-[#FFE8E5] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 self-start rounded-full bg-[#FFB703] px-3 py-1 text-[11px] font-semibold text-[#14213D]">
                      <Icon name="local_fire_department" filled className="text-[14px]" />
                      Today&apos;s Childhood Challenge
                    </span>
                    <h2 id="challenge-heading" className="font-d2-headline pt-1 text-xl font-bold tracking-tight">
                      Book Cricket Blitz
                    </h2>
                    <p className="text-sm leading-5 text-[#4A5568]">Score 35 runs in 12 page flips to win the Golden Bookmark badge.</p>
                  </div>
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E5D8C5] bg-white shadow-sm">
                    <GameArt kind="book" />
                  </div>
                </div>
                <footer className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs font-medium tabular-nums text-[#4A5568]">1,240 playing today</span>
                  <button type="button" className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#C2410C] px-5 py-2.5 text-white shadow-sm active:scale-95">
                    <Icon name="play_arrow" filled className="text-[20px]" />
                    <span className="text-sm font-semibold">Play Now</span>
                  </button>
                </footer>
              </article>
            </section>
          </>
        )}

        {tab !== 'home' && (
          <section className="space-y-4">
            <header>
              <p className="text-xs font-bold tracking-[0.14em] text-[#C2410C]">PLAYBACK</p>
              <h1 className="font-d2-headline text-3xl font-bold tracking-tight capitalize">{tab}</h1>
            </header>
            {tab === 'games' && (
              <div className="grid grid-cols-2 gap-3">
                {games.map((game) => (
                  <button
                    key={game.name}
                    type="button"
                    onClick={() => {
                      if (game.name === 'Raja Rani' && onPlayRajaRani) onPlayRajaRani()
                    }}
                    className="overflow-hidden rounded-2xl border border-[#E5D8C5] bg-white text-left shadow-sm"
                  >
                    <div className={`aspect-[4/3] ${game.tone}`}>
                      <GameArt kind={game.art} />
                    </div>
                    <div className="p-3">
                      <h3 className="font-d2-headline font-semibold">{game.name}</h3>
                      <p className="text-xs text-[#4A5568]">{game.players}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {tab === 'friends' && (
              <div className="space-y-3 rounded-2xl border border-[#E5D8C5] bg-white p-4 shadow-sm">
                <h2 className="font-d2-headline text-xl font-bold">Round up the old gang</h2>
                <p className="text-sm text-[#4A5568]">Create or join a room on this device. Live multiplayer isn’t connected in this preview.</p>
                <button type="button" onClick={() => go('home')} className="rounded-full bg-[#C2410C] px-4 py-3 text-sm font-semibold text-white">
                  Back to home multiplayer
                </button>
              </div>
            )}
            {tab === 'profile' && (
              <div className="space-y-3 rounded-2xl border border-[#E5D8C5] bg-white p-4 shadow-sm">
                <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-[#FFB703]">
                  <Avatar />
                </div>
                <h2 className="font-d2-headline text-2xl font-bold">Guest Player</h2>
                <p className="text-sm text-[#4A5568]">You’re playing in preview mode. Activity stays on this device for now.</p>
              </div>
            )}
          </section>
        )}
      </main>

      <nav aria-label="Primary Navigation" className="absolute inset-x-0 bottom-0 z-40 border-t border-[#E5D8C5] bg-white px-3 py-2">
        <ul className="grid grid-cols-4 items-center gap-1">
          {(
            [
              { id: 'home' as const, label: 'Home', icon: 'home' },
              { id: 'games' as const, label: 'Games', icon: 'sports_esports' },
              { id: 'friends' as const, label: 'Friends', icon: 'group' },
              { id: 'profile' as const, label: 'Profile', icon: 'person' },
            ] as const
          ).map((item) => {
            const active = tab === item.id
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => go(item.id)}
                  className={`flex w-full flex-col items-center justify-center gap-0.5 rounded-xl py-1 ${
                    active ? 'text-[#C2410C]' : 'text-[#4A5568]'
                  }`}
                >
                  <span className={`inline-flex items-center justify-center rounded-full px-4 py-1 ${active ? 'bg-[#FFEDE5]' : ''}`}>
                    <Icon name={item.icon} filled={active} className="text-[24px]" />
                  </span>
                  <span className="text-[11px] font-semibold">{item.label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </Shell>
  )
}
