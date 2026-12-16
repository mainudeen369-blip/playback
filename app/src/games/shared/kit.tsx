import type { ReactNode } from 'react'

export type PlayMode = 'computer' | 'friend'

export function ModeSetup({
  mode,
  setMode,
  names,
  setNames,
  onStart,
  extra,
}: {
  mode: PlayMode
  setMode: (mode: PlayMode) => void
  names: [string, string]
  setNames: (names: [string, string]) => void
  onStart: () => void
  extra?: ReactNode
}) {
  return (
    <div className="space-y-4 pt-3">
      <div className="grid grid-cols-2 gap-2">
        {(['computer', 'friend'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setMode(value)
              setNames([names[0] || 'You', value === 'computer' ? 'Computer' : names[1] === 'Computer' ? 'Friend' : names[1] || 'Friend'])
            }}
            className={`rounded-2xl border-2 px-3 py-3 text-sm font-extrabold ${mode === value ? 'border-ink bg-ink text-[#fff7e9]' : 'border-ink/15 bg-white'}`}
          >
            {value === 'computer' ? 'Vs Computer' : 'Pass & play'}
          </button>
        ))}
      </div>
      <label className="block text-xs font-extrabold text-[#594e60]">
        You
        <input
          value={names[0]}
          onChange={(e) => setNames([e.target.value, names[1]])}
          className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm font-bold"
        />
      </label>
      {mode === 'friend' && (
        <label className="block text-xs font-extrabold text-[#594e60]">
          Friend
          <input
            value={names[1]}
            onChange={(e) => setNames([names[0], e.target.value])}
            className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm font-bold"
          />
        </label>
      )}
      {extra}
      <button type="button" onClick={onStart} className="w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
        Start
      </button>
    </div>
  )
}

export function ResultBanner({ text }: { text: string }) {
  return (
    <div className="mt-3 rounded-2xl bg-ink px-4 py-3 text-center text-sm font-extrabold text-[#fff7e9]">{text}</div>
  )
}

export function randomPick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

export function shuffled<T>(items: readonly T[]): T[] {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}
