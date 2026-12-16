import { useEffect, useState, type CSSProperties } from 'react'

type Props = {
  trigger: number | string | null
  kind?: 'win' | 'score' | 'out' | 'spark'
}

const COLORS = {
  win: ['#ffd27c', '#ffa66e', '#86d5b0', '#fff7e8', '#c2410c', '#f59e0b', '#fde68a'],
  score: ['#006A61', '#ffd27c', '#86d5b0'],
  out: ['#c2410c', '#f8ada1', '#211e37'],
  spark: ['#ffd27c', '#ffa66e', '#913a22'],
}

export default function BurstFX({ trigger, kind = 'spark' }: Props) {
  const [bits, setBits] = useState<Array<{ id: number; x: number; y: number; c: string; r: number; s: number }>>([])

  useEffect(() => {
    if (trigger == null || trigger === '') return
    const colors = COLORS[kind]
    const make = (wave: number) =>
      Array.from({ length: kind === 'win' ? 42 : 16 }, (_, i) => ({
        id: Date.now() + wave * 1000 + i,
        x: (Math.random() - 0.5) * (kind === 'win' ? 320 : 160),
        y: (kind === 'win' ? 40 : -30) - Math.random() * (kind === 'win' ? 220 : 120),
        c: colors[i % colors.length],
        r: Math.random() * 360,
        s: kind === 'win' ? 0.7 + Math.random() * 1.4 : 1,
      }))
    setBits(make(0))
    let wave = 1
    const pulse = kind === 'win' ? window.setInterval(() => setBits(make(wave++)), 700) : 0
    const clear = window.setTimeout(() => setBits([]), kind === 'win' ? 7000 : 900)
    return () => {
      window.clearInterval(pulse)
      window.clearTimeout(clear)
    }
  }, [trigger, kind])

  if (!bits.length) return null

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden" aria-hidden>
      {bits.map((b) => (
        <span
          key={b.id}
          className={`burst-bit absolute rounded-sm ${kind === 'win' ? 'burst-win size-2.5' : 'size-2'}`}
          style={
            {
              background: b.c,
              '--dx': `${b.x}px`,
              '--dy': `${b.y}px`,
              '--rot': `${b.r}deg`,
              transform: `scale(${b.s})`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
