import { useEffect, useState, type CSSProperties } from 'react'

type Props = {
  trigger: number | string | null
  kind?: 'win' | 'score' | 'out' | 'spark'
}

const COLORS = {
  win: ['#ffd27c', '#ffa66e', '#86d5b0', '#fff7e8', '#c2410c'],
  score: ['#006A61', '#ffd27c', '#86d5b0'],
  out: ['#c2410c', '#f8ada1', '#211e37'],
  spark: ['#ffd27c', '#ffa66e', '#913a22'],
}

export default function BurstFX({ trigger, kind = 'spark' }: Props) {
  const [bits, setBits] = useState<Array<{ id: number; x: number; y: number; c: string; r: number }>>([])

  useEffect(() => {
    if (trigger == null || trigger === '') return
    const colors = COLORS[kind]
    const next = Array.from({ length: kind === 'win' ? 28 : 16 }, (_, i) => ({
      id: Date.now() + i,
      x: (Math.random() - 0.5) * 160,
      y: -40 - Math.random() * 120,
      c: colors[i % colors.length],
      r: Math.random() * 360,
    }))
    setBits(next)
    const t = window.setTimeout(() => setBits([]), 900)
    return () => window.clearTimeout(t)
  }, [trigger, kind])

  if (!bits.length) return null

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden" aria-hidden>
      {bits.map((b) => (
        <span
          key={b.id}
          className="burst-bit absolute size-2 rounded-sm"
          style={
            {
              background: b.c,
              '--dx': `${b.x}px`,
              '--dy': `${b.y}px`,
              '--rot': `${b.r}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
