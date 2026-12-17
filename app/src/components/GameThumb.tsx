import { useId, type ReactNode } from 'react'

const INK = '#0E1A38'

type Props = { kind: string }

function Frame({ children, bg }: { children: ReactNode; bg: string }) {
  return (
    <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 160 160" preserveAspectRatio="xMidYMid slice" fill="none">
      <rect width="160" height="160" fill={bg} />
      {children}
    </svg>
  )
}

function Pawn({ x, y, color, dark, s = 1 }: { x: number; y: number; color: string; dark: string; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={dark} strokeWidth="1.2" strokeLinejoin="round">
      <ellipse cx="0" cy="5.6" rx="5.4" ry="2.4" fill={color} />
      <path d="M-3.8 5 Q-4.2 0 -2.2 -2 Q0 -1 2.2 -2 Q4.2 0 3.8 5Z" fill={color} />
      <circle cx="0" cy="-4" r="3.6" fill={color} />
      <circle cx="-1.2" cy="-5.2" r="1.1" fill="#fff" stroke="none" opacity=".75" />
    </g>
  )
}

function LudoThumb() {
  const o = 17
  const c = 126 / 15
  const x = (n: number) => o + n * c
  const yards: Array<{ col: number; row: number; fill: string; dark: string; pawn: string }> = [
    { col: 0, row: 9, fill: '#fb7185', dark: '#be123c', pawn: '#ef2b3a' },
    { col: 9, row: 0, fill: '#4ade80', dark: '#15803d', pawn: '#16a34a' },
    { col: 0, row: 0, fill: '#fde047', dark: '#a16207', pawn: '#eab308' },
    { col: 9, row: 9, fill: '#60a5fa', dark: '#1d4ed8', pawn: '#2563eb' },
  ]
  const cells: ReactNode[] = []
  for (let r = 0; r < 15; r += 1) {
    for (let col = 0; col < 15; col += 1) {
      const inCross = (r >= 6 && r <= 8) || (col >= 6 && col <= 8)
      const inHome = r >= 6 && r <= 8 && col >= 6 && col <= 8
      if (!inCross || inHome) continue
      let fill = (r + col) % 2 === 0 ? '#fffdf7' : '#f4ead6'
      if (r === 7 && col >= 1 && col <= 5) fill = '#fb7185'
      if (r === 7 && col >= 9 && col <= 13) fill = '#4ade80'
      if (col === 7 && r >= 1 && r <= 5) fill = '#facc15'
      if (col === 7 && r >= 9 && r <= 13) fill = '#60a5fa'
      if (r === 6 && col === 1) fill = '#fb7185'
      if (r === 1 && col === 8) fill = '#facc15'
      if (r === 8 && col === 13) fill = '#4ade80'
      if (r === 13 && col === 6) fill = '#60a5fa'
      cells.push(<rect key={`${r}-${col}`} x={x(col)} y={x(r)} width={c} height={c} fill={fill} stroke="#8a5a2b" strokeWidth=".45" opacity=".98" />)
    }
  }
  return (
    <Frame bg="#f6e7c8">
      <rect x="4" y="9" width="152" height="150" rx="20" fill="#2a1608" opacity=".22" />
      <rect x="6" y="6" width="148" height="148" rx="20" fill="#8a5428" stroke={INK} strokeWidth="2.4" />
      <rect x="11" y="11" width="138" height="138" rx="15" fill="#5c3418" />
      <rect x={o - 2} y={o - 2} width="130" height="130" rx="9" fill="#fff6e4" />
      {yards.map((y) => (
        <g key={y.fill}>
          <rect x={x(y.col)} y={x(y.row)} width={c * 6} height={c * 6} rx="3" fill={y.fill} stroke={y.dark} strokeWidth=".9" />
          <rect x={x(y.col) + c * 0.7} y={x(y.row) + c * 0.7} width={c * 4.6} height={c * 4.6} rx="4" fill="#fffdf6" />
          {[[1.7, 1.7], [3.9, 1.7], [1.7, 3.9], [3.9, 3.9]].map(([dx, dy]) => (
            <g key={`${dx}-${dy}`}>
              <circle cx={x(y.col) + c * dx + c * 0.3} cy={x(y.row) + c * dy + c * 0.3} r={c * 0.9} fill={y.fill} opacity=".35" />
              <Pawn x={x(y.col) + c * dx + c * 0.3} y={x(y.row) + c * dy + c * 0.15} color={y.pawn} dark={y.dark} s={0.95} />
            </g>
          ))}
        </g>
      ))}
      {cells}
      <path d={`M${x(6)} ${x(6)} L${x(9)} ${x(6)} L${x(7.5)} ${x(7.5)}Z`} fill="#facc15" stroke="#8a5a2b" strokeWidth=".6" />
      <path d={`M${x(9)} ${x(6)} L${x(9)} ${x(9)} L${x(7.5)} ${x(7.5)}Z`} fill="#22c55e" stroke="#8a5a2b" strokeWidth=".6" />
      <path d={`M${x(9)} ${x(9)} L${x(6)} ${x(9)} L${x(7.5)} ${x(7.5)}Z`} fill="#2563eb" stroke="#8a5a2b" strokeWidth=".6" />
      <path d={`M${x(6)} ${x(9)} L${x(6)} ${x(6)} L${x(7.5)} ${x(7.5)}Z`} fill="#ef4444" stroke="#8a5a2b" strokeWidth=".6" />
      <circle cx={x(7.5)} cy={x(7.5)} r={c * 0.5} fill="#fff4cc" stroke="#7c2d12" strokeWidth="1" />
      <Pawn x={x(4)} y={x(6.5)} color="#ef2b3a" dark="#9f1239" s={1.15} />
      <Pawn x={x(10)} y={x(8.5)} color="#16a34a" dark="#14532d" s={1.15} />
      <g transform="translate(116 122) rotate(14)">
        <rect x="-13" y="-13" width="26" height="26" rx="6" fill="#fffaf0" stroke={INK} strokeWidth="2" />
        {[[-6, -6], [6, -6], [-6, 0], [6, 0], [-6, 6], [6, 6]].map(([px, py]) => <circle key={`${px}${py}`} cx={px} cy={py} r="2.1" fill="#e11d48" />)}
      </g>
    </Frame>
  )
}

function SnakesThumb() {
  const id = useId()
  const cell = 15
  const left = 20
  const top = 14
  const squares: ReactNode[] = []
  for (let r = 0; r < 9; r += 1) {
    for (let col = 0; col < 9; col += 1) {
      const dark = (r + col) % 2 === 0
      squares.push(<rect key={`${r}-${col}`} x={left + col * cell} y={top + r * cell} width={cell} height={cell} fill={dark ? '#bbf7d0' : '#fef9c3'} />)
    }
  }
  const nums = [
    [left + 4, top + 12, '81'],
    [left + 4 + cell * 8, top + 12, '73'],
    [left + 4, top + 12 + cell * 8, '1'],
    [left + 4 + cell * 8, top + 12 + cell * 8, '9'],
  ] as const
  return (
    <Frame bg="#dcfce7">
      <defs>
        <linearGradient id={`${id}-snake`} x1="0" x2="1">
          <stop offset="0" stopColor="#16a34a" />
          <stop offset="1" stopColor="#facc15" />
        </linearGradient>
      </defs>
      <rect x={left - 5} y={top - 5} width={cell * 9 + 10} height={cell * 9 + 10} rx="10" fill="#7c4a1e" stroke={INK} strokeWidth="2.2" />
      <rect x={left} y={top} width={cell * 9} height={cell * 9} rx="4" fill="#fff" />
      {squares}
      <rect x={left} y={top} width={cell * 9} height={cell * 9} rx="4" fill="none" stroke={INK} strokeWidth="1.2" />
      {nums.map(([nx, ny, label]) => (
        <text key={label} x={nx} y={ny} fontSize="6.5" fontWeight="800" fill="#14532d" fontFamily="Nunito, sans-serif">{label}</text>
      ))}
      {/* ladder */}
      <g stroke="#7c3f10" strokeWidth="3" strokeLinecap="round">
        <path d="M45 118 L80 36" />
        <path d="M60 124 L95 42" />
      </g>
      <g stroke="#c2751f" strokeWidth="2.4" strokeLinecap="round">
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const t = 0.1 + i * 0.16
          const ax = 45 + (80 - 45) * t
          const ay = 118 + (36 - 118) * t
          return <path key={i} d={`M${ax} ${ay} L${ax + 15} ${ay + 6}`} />
        })}
      </g>
      {/* snake */}
      <path d="M112 30 C140 38 138 60 112 66 C88 72 84 92 112 98 C134 103 130 122 108 128" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <path d="M112 30 C140 38 138 60 112 66 C88 72 84 92 112 98 C134 103 130 122 108 128" stroke={`url(#${id}-snake)`} strokeWidth="8" strokeLinecap="round" />
      <path d="M112 30 C140 38 138 60 112 66 C88 72 84 92 112 98 C134 103 130 122 108 128" stroke="#166534" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" />
      <ellipse cx="107" cy="128" rx="7" ry="5.5" fill="#16a34a" stroke={INK} strokeWidth="1.6" />
      <circle cx="105" cy="126.5" r="1.5" fill="#fff" stroke={INK} strokeWidth=".6" />
      <circle cx="109.5" cy="126.5" r="1.5" fill="#fff" stroke={INK} strokeWidth=".6" />
      <path d="M101 130 l-6 3 m6-3 l-5 5" stroke="#e11d48" strokeWidth="1.5" strokeLinecap="round" />
      <Pawn x={42} y={132} color="#ef2b3a" dark="#9f1239" s={1.2} />
      <Pawn x={61} y={96} color="#2563eb" dark="#1e3a8a" s={1.2} />
      <g transform="translate(134 142) rotate(-12)">
        <rect x="-10" y="-10" width="20" height="20" rx="5" fill="#fffaf0" stroke={INK} strokeWidth="1.8" />
        {[[-4, -4], [4, -4], [0, 0], [-4, 4], [4, 4]].map(([px, py]) => <circle key={`${px}${py}`} cx={px} cy={py} r="1.8" fill="#e11d48" />)}
      </g>
    </Frame>
  )
}

function SpsThumb() {
  return (
    <Frame bg="#E8F0FF">
      <g stroke={INK} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
        <path d="M24 106c-6-14 4-30 22-34 16-3 32 6 34 22 2 14-10 28-26 28-14 0-26-4-30-16z" fill="#c9ccd6" />
        <path d="M38 88c6-6 14-6 20 0M52 108c6-2 11 0 14 5" />
        <g transform="rotate(-10 105 46)">
          <rect x="82" y="20" width="46" height="58" rx="5" fill="#fff" />
          <path d="M91 36h28M91 46h28M91 56h18" stroke="#7aa2ff" />
        </g>
        <g transform="translate(98 122) rotate(-18)">
          <path d="M0 0 L36 -26" stroke={INK} strokeWidth="9" />
          <path d="M0 0 L36 -26" stroke="#c9ccd6" strokeWidth="5" />
          <path d="M0 0 L36 10" stroke={INK} strokeWidth="9" />
          <path d="M0 0 L36 10" stroke="#c9ccd6" strokeWidth="5" />
          <circle cx="-8" cy="-9" r="8" fill="#f87171" />
          <circle cx="-8" cy="9" r="8" fill="#f87171" />
        </g>
      </g>
    </Frame>
  )
}

function TttThumb() {
  return (
    <Frame bg="#F3E8FF">
      <rect x="22" y="22" width="116" height="116" rx="14" fill="#fff7ff" stroke={INK} strokeWidth="2.3" />
      <g stroke="#7c3aed" strokeWidth="5" strokeLinecap="round">
        <path d="M61 32v96M99 32v96M32 61h96M32 99h96" />
      </g>
      <g strokeLinecap="round" strokeWidth="7">
        <path d="M38 38l16 16m0-16L38 54" stroke="#e11d48" />
        <path d="M106 106l16 16m0-16l-16 16" stroke="#e11d48" />
        <path d="M70 70l20 20m0-20L70 90" stroke="#e11d48" />
        <circle cx="114" cy="46" r="9" stroke="#2563eb" />
        <circle cx="46" cy="114" r="9" stroke="#2563eb" />
        <circle cx="46" cy="80" r="9" stroke="#2563eb" />
      </g>
      <path d="M36 36L124 124" stroke="#f59e0b" strokeWidth="4" strokeDasharray="1 9" strokeLinecap="round" />
    </Frame>
  )
}

function TwentyOneThumb() {
  return (
    <Frame bg="#FFF4D6">
      <text x="80" y="88" textAnchor="middle" fontSize="70" fontWeight="900" fill={INK} stroke="#fff" strokeWidth="6" paintOrder="stroke" fontFamily="Nunito, sans-serif">21</text>
      {[['1', 34, '#fbbf24'], ['2', 80, '#fb7185'], ['3', 126, '#60a5fa']].map(([n, cx, fill]) => (
        <g key={n as string}>
          <rect x={(cx as number) - 17} y="104" width="34" height="34" rx="9" fill={fill as string} stroke={INK} strokeWidth="2.3" />
          <text x={cx as number} y="128" textAnchor="middle" fontSize="20" fontWeight="900" fill={INK} fontFamily="Nunito, sans-serif">{n}</text>
        </g>
      ))}
      <path d="M26 30l6 6m96-6l-6 6M80 20v8" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
    </Frame>
  )
}

function FourThumb() {
  const rows = 5
  const cols = 6
  const discs: Record<string, string> = { '4-0': '#ef4444', '4-1': '#facc15', '4-2': '#ef4444', '3-2': '#facc15', '4-3': '#ef4444', '3-3': '#ef4444', '2-3': '#facc15', '4-4': '#facc15', '3-4': '#facc15', '3-1': '#ef4444', '2-2': '#ef4444' }
  const holes: ReactNode[] = []
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const fill = discs[`${r}-${c}`] || '#fff7e0'
      holes.push(<circle key={`${r}-${c}`} cx={30 + c * 20} cy={46 + r * 20} r="8.3" fill={fill} stroke={INK} strokeWidth="1.6" />)
    }
  }
  return (
    <Frame bg="#FFE4D6">
      <rect x="14" y="30" width="132" height="116" rx="12" fill="#2563eb" stroke={INK} strokeWidth="2.4" />
      {holes}
      <circle cx="90" cy="16" r="9" fill="#ef4444" stroke={INK} strokeWidth="2" />
      <path d="M90 28v6" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
    </Frame>
  )
}

function MemoryThumb() {
  const cards = [
    { x: 16, y: 20, face: 'star', fill: '#fff8e3' },
    { x: 60, y: 20, face: 'back', fill: '#7c3aed' },
    { x: 104, y: 20, face: 'heart', fill: '#fff8e3' },
    { x: 16, y: 82, face: 'back', fill: '#7c3aed' },
    { x: 60, y: 82, face: 'heart', fill: '#fff8e3' },
    { x: 104, y: 82, face: 'star', fill: '#fff8e3' },
  ]
  return (
    <Frame bg="#E0F7F4">
      {cards.map((card) => (
        <g key={`${card.x}-${card.y}`} transform={`translate(${card.x} ${card.y})`}>
          <rect width="40" height="56" rx="7" fill={card.fill} stroke={INK} strokeWidth="2.2" />
          {card.face === 'star' ? <path d="m20 13 4.6 10.2L36 24l-8.4 7.4L30 43l-10-5.8L10 43l2.4-11.6L4 24l11.4-.8z" fill="#fbbf24" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" /> : null}
          {card.face === 'heart' ? <path d="M20 44C6 33 6 20 14 17c4-1 6 1 6 4 0-3 2-5 6-4 8 3 8 16-6 27z" fill="#fb7185" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" /> : null}
          {card.face === 'back' ? <><rect x="6" y="6" width="28" height="44" rx="4" fill="none" stroke="#e9d5ff" strokeWidth="1.6" /><circle cx="20" cy="28" r="7" fill="#c4b5fd" stroke="#e9d5ff" strokeWidth="1.4" /></> : null}
        </g>
      ))}
    </Frame>
  )
}

function HangmanThumb() {
  return (
    <Frame bg="#FDE8D0">
      <g stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 132h60M42 132V24h54v16" fill="none" />
        <path d="M42 50l16-26" fill="none" />
        <circle cx="96" cy="52" r="11" fill="#fde68a" />
        <path d="M96 63v30M96 72l-14 12M96 72l14 12M96 93l-12 20M96 93l12 20" fill="none" />
        <circle cx="92.5" cy="50" r="1.4" fill={INK} />
        <circle cx="99.5" cy="50" r="1.4" fill={INK} />
      </g>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x={58 + i * 18} y="140" width="14" height="4" rx="2" fill={INK} />
          {i === 1 ? <text x={65 + 18} y="137" textAnchor="middle" fontSize="15" fontWeight="900" fill="#b45309" fontFamily="Nunito, sans-serif">A</text> : null}
          {i === 3 ? <text x={65 + 54} y="137" textAnchor="middle" fontSize="15" fontWeight="900" fill="#b45309" fontFamily="Nunito, sans-serif">E</text> : null}
        </g>
      ))}
    </Frame>
  )
}

function CharadesThumb() {
  return (
    <Frame bg="#FCE7F3">
      <g stroke={INK} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="62" cy="86" r="34" fill="#fde68a" />
        <circle cx="50" cy="78" r="3.4" fill={INK} />
        <circle cx="74" cy="78" r="3.4" fill={INK} />
        <path d="M46 96c8 12 24 12 32 0" fill="none" />
        <path d="M28 120c-8 10-6 22 2 26m66-26c8 10 6 22-2 26" fill="none" />
        <path d="M26 54c10-16 28-22 44-18" fill="none" />
        <path d="M92 28h52a10 10 0 0 1 10 10v26a10 10 0 0 1-10 10h-30l-14 14v-14H92a10 10 0 0 1-10-10V38a10 10 0 0 1 10-10z" fill="#fff" />
        <text x="118" y="64" textAnchor="middle" fontSize="30" fontWeight="900" fill="#be185d" stroke="none" fontFamily="Nunito, sans-serif">?</text>
      </g>
      <path d="M130 108l4 8 9 1-6 6 2 9-9-4-8 4 2-9-7-6 9-1z" fill="#f59e0b" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
    </Frame>
  )
}

function FootballThumb() {
  return (
    <Frame bg="#ECFCCB">
      <rect x="0" y="108" width="160" height="52" fill="#86c25b" />
      <g stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M34 108V40M126 108V40M34 40h92" fill="none" stroke="#fff" strokeWidth="5" />
        <path d="M34 108V40M126 108V40M34 40h92" fill="none" />
        <path d="M38 44l12 60M60 44l6 60M82 44v60M104 44l-6 60M122 44l-12 60" stroke="#d4d4d8" strokeWidth="1.2" />
        <path d="M52 140l22-30 22 30z" fill="#fff" />
        <path d="M63 128l11-12 11 12z" fill="#fde68a" />
        <circle cx="116" cy="126" r="7" fill="#fff" stroke={INK} />
      </g>
    </Frame>
  )
}

function HopThumb() {
  const squares = [
    { x: 62, y: 122, n: '1', w: 36 },
    { x: 62, y: 86, n: '2', w: 36 },
    { x: 44, y: 50, n: '3', w: 36 },
    { x: 80, y: 50, n: '4', w: 36 },
    { x: 62, y: 14, n: '5', w: 36 },
  ]
  return (
    <Frame bg="#FEF3C7">
      <rect x="0" y="0" width="160" height="160" fill="#d6c4a0" opacity=".55" />
      {squares.map((s) => (
        <g key={s.n}>
          <rect x={s.x} y={s.y} width={s.w} height="36" fill="#fff9e6" stroke="#fff" strokeWidth="3" opacity=".92" />
          <rect x={s.x} y={s.y} width={s.w} height="36" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="5 3" />
          <text x={s.x + s.w / 2} y={s.y + 25} textAnchor="middle" fontSize="19" fontWeight="900" fill="#c2410c" fontFamily="Nunito, sans-serif">{s.n}</text>
        </g>
      ))}
      <path d="M118 66c6-8 18-4 16 6l-3 20c-1 6-11 8-14 2z" fill="#f59e0b" stroke={INK} strokeWidth="2" />
    </Frame>
  )
}

function LagoriThumb() {
  const stones = [
    ['#ef4444', 34, 112, 92], ['#f59e0b', 40, 98, 80], ['#22c55e', 46, 84, 68], ['#3b82f6', 52, 70, 56], ['#a855f7', 56, 56, 48], ['#ec4899', 60, 42, 40], ['#14b8a6', 64, 28, 32],
  ] as const
  return (
    <Frame bg="#FFEDD5">
      <rect y="124" width="160" height="36" fill="#e8c897" />
      {stones.map(([fill, , y, w]) => (
        <rect key={fill} x={80 - w / 2} y={y + 14} width={w} height="14" rx="4" fill={fill} stroke={INK} strokeWidth="2" />
      ))}
      <circle cx="132" cy="118" r="11" fill="#ef4444" stroke={INK} strokeWidth="2.2" />
      <path d="M126 112c3 0 6 2 8 5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <path d="M118 96c-10-18-26-22-38-22" stroke={INK} strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
    </Frame>
  )
}

function KhoThumb() {
  const seats: ReactNode[] = []
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2
    const cx = 80 + Math.cos(a) * 46
    const cy = 80 + Math.sin(a) * 46
    const chaser = i === 0
    seats.push(
      <g key={i}>
        <circle cx={cx} cy={cy} r="12" fill={chaser ? '#f97316' : i % 2 ? '#a5b4fc' : '#818cf8'} stroke={INK} strokeWidth="2.2" />
        <circle cx={cx} cy={cy - 2} r="4.5" fill="#fde68a" stroke={INK} strokeWidth="1.4" />
      </g>,
    )
  }
  return (
    <Frame bg="#E0E7FF">
      <circle cx="80" cy="80" r="58" fill="#c7d2fe" stroke={INK} strokeWidth="2.2" strokeDasharray="4 5" />
      {seats}
      <path d="M96 52c14 6 22 18 22 34" stroke="#f97316" strokeWidth="4" strokeLinecap="round" />
      <path d="m112 82 6 8 8-8" stroke="#f97316" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <text x="80" y="90" textAnchor="middle" fontSize="22" fontWeight="900" fill="#3730a3" fontFamily="Nunito, sans-serif">KHO!</text>
    </Frame>
  )
}

function MusicThumb() {
  return (
    <Frame bg="#FAE8FF">
      <g stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M58 112V44l62-14v68" fill="none" strokeWidth="5" />
        <ellipse cx="46" cy="114" rx="14" ry="11" fill="#c026d3" />
        <ellipse cx="108" cy="100" rx="14" ry="11" fill="#c026d3" />
        <path d="M58 56l62-14" strokeWidth="9" />
        <rect x="16" y="22" width="34" height="28" rx="9" fill="#fff" />
        <text x="33" y="43" textAnchor="middle" fontSize="19" fontWeight="900" fill="#a21caf" stroke="none" fontFamily="Nunito, sans-serif">A</text>
        <rect x="108" y="120" width="36" height="28" rx="9" fill="#fff" />
        <text x="126" y="141" textAnchor="middle" fontSize="19" fontWeight="900" fill="#a21caf" stroke="none" fontFamily="Nunito, sans-serif">Z</text>
        <path d="M120 118c0-6 4-10 4-10" fill="none" stroke="#a21caf" />
      </g>
    </Frame>
  )
}

export default function GameThumb({ kind }: Props) {
  switch (kind) {
    case 'ludo':
      return <LudoThumb />
    case 'snakes':
      return <SnakesThumb />
    case 'sps':
      return <SpsThumb />
    case 'ttt':
      return <TttThumb />
    case 'twentyone':
      return <TwentyOneThumb />
    case 'four':
      return <FourThumb />
    case 'memory':
      return <MemoryThumb />
    case 'hangman':
      return <HangmanThumb />
    case 'charades':
      return <CharadesThumb />
    case 'football':
      return <FootballThumb />
    case 'hop':
      return <HopThumb />
    case 'lagori':
      return <LagoriThumb />
    case 'kho':
      return <KhoThumb />
    case 'music':
      return <MusicThumb />
    default:
      return null
  }
}

export const THUMB_KINDS = ['ludo', 'snakes', 'sps', 'ttt', 'twentyone', 'four', 'memory', 'hangman', 'charades', 'football', 'hop', 'lagori', 'kho', 'music']
