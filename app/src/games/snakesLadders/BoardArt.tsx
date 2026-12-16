import { JUMPS, cellAt } from './path'

function center(n: number) {
  const { row, col } = cellAt(n)
  return { x: col * 10 + 5, y: row * 10 + 5 }
}

export default function BoardArt() {
  const ladders = Object.entries(JUMPS)
    .map(([from, to]) => [Number(from), to] as const)
    .filter(([from, to]) => to > from)
  const snakes = Object.entries(JUMPS)
    .map(([from, to]) => [Number(from), to] as const)
    .filter(([from, to]) => to < from)

  return (
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {ladders.map(([from, to]) => {
        const a = center(from)
        const b = center(to)
        const dx = b.x - a.x
        const dy = b.y - a.y
        const len = Math.hypot(dx, dy) || 1
        const ox = (-dy / len) * 1.6
        const oy = (dx / len) * 1.6
        const rungs = Math.max(3, Math.round(len / 8))
        return (
          <g key={`l-${from}`} stroke="#8a5a2b" strokeWidth="1.1" strokeLinecap="round">
            <line x1={a.x + ox} y1={a.y + oy} x2={b.x + ox} y2={b.y + oy} />
            <line x1={a.x - ox} y1={a.y - oy} x2={b.x - ox} y2={b.y - oy} />
            {Array.from({ length: rungs }, (_, i) => {
              const t = (i + 1) / (rungs + 1)
              const x = a.x + dx * t
              const y = a.y + dy * t
              return <line key={i} x1={x + ox} y1={y + oy} x2={x - ox} y2={y - oy} />
            })}
          </g>
        )
      })}
      {snakes.map(([from, to], i) => {
        const a = center(from)
        const b = center(to)
        const mx = (a.x + b.x) / 2 + (i % 2 === 0 ? 8 : -8)
        const my = (a.y + b.y) / 2
        const color = i % 2 === 0 ? '#15803d' : '#b45309'
        return (
          <g key={`s-${from}`}>
            <path d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx={a.x} cy={a.y} r="2.1" fill={color} />
            <circle cx={a.x - 0.6} cy={a.y - 0.4} r="0.45" fill="#fff" />
            <circle cx={a.x + 0.6} cy={a.y - 0.4} r="0.45" fill="#fff" />
          </g>
        )
      })}
    </svg>
  )
}
