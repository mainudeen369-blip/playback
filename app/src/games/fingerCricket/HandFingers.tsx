/** Stylized hand showing 1–6 fingers (thumb + fingers). */
export default function HandFingers({
  count,
  tone = 'teal',
  size = 120,
  label,
}: {
  count: number
  tone?: 'teal' | 'coral' | 'ink'
  size?: number
  label?: string
}) {
  const n = Math.max(0, Math.min(6, Math.round(count)))
  const skin = tone === 'coral' ? '#f5c4a8' : tone === 'ink' ? '#d4b896' : '#f0c9a8'
  const outline = tone === 'coral' ? '#9a3412' : tone === 'ink' ? '#211e37' : '#115e59'
  const nail = '#ffe8d6'
  const w = size
  const h = size * 1.15

  // Finger raised flags: index, middle, ring, pinky, thumb for 1..5; 6 = fist+6 style (all + extra)
  const raised = {
    thumb: n >= 5,
    index: n >= 1,
    middle: n >= 2,
    ring: n >= 3,
    pinky: n >= 4,
    sixth: n >= 6, // show as second hand cue / all + badge
  }

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <svg width={w} height={h} viewBox="0 0 160 180" aria-hidden="true">
        {/* palm */}
        <path
          d="M48 95c0-8 6-14 14-16h36c10 0 18 8 18 18v38c0 16-12 28-28 28H72c-14 0-24-12-24-26V95z"
          fill={skin}
          stroke={outline}
          strokeWidth="3"
        />
        {/* wrist */}
        <path d="M58 155h44v18c0 6-4 10-10 10H68c-6 0-10-4-10-10v-18z" fill={skin} stroke={outline} strokeWidth="3" />

        {/* pinky */}
        <Finger x={52} y={raised.pinky ? 28 : 72} raised={raised.pinky} skin={skin} outline={outline} nail={nail} lean={-8} />
        {/* ring */}
        <Finger x={68} y={raised.ring ? 18 : 68} raised={raised.ring} skin={skin} outline={outline} nail={nail} lean={-3} />
        {/* middle */}
        <Finger x={86} y={raised.middle ? 12 : 64} raised={raised.middle} skin={skin} outline={outline} nail={nail} lean={0} long />
        {/* index */}
        <Finger x={104} y={raised.index ? 20 : 70} raised={raised.index} skin={skin} outline={outline} nail={nail} lean={4} />
        {/* thumb */}
        <g transform={raised.thumb ? 'rotate(-35 48 110)' : 'rotate(15 48 110)'}>
          <rect x={28} y={98} width={22} height={raised.thumb ? 48 : 28} rx={11} fill={skin} stroke={outline} strokeWidth="3" />
          <ellipse cx={39} cy={raised.thumb ? 102 : 104} rx={7} ry={5} fill={nail} opacity="0.85" />
        </g>

        {raised.sixth ? (
          <g>
            <circle cx={130} cy={40} r={18} fill={outline} />
            <text x={130} y={46} textAnchor="middle" fill="#fff7e9" fontSize="16" fontWeight="800">
              6
            </text>
          </g>
        ) : null}
      </svg>
      {label != null ? <span className="text-xs font-extrabold text-[#594e60]">{label}</span> : null}
      <span className="font-display text-2xl font-extrabold" style={{ color: outline }}>
        {n}
      </span>
    </div>
  )
}

function Finger({
  x,
  y,
  raised,
  skin,
  outline,
  nail,
  lean,
  long,
}: {
  x: number
  y: number
  raised: boolean
  skin: string
  outline: string
  nail: string
  lean: number
  long?: boolean
}) {
  const h = raised ? (long ? 72 : 62) : 28
  return (
    <g transform={`rotate(${lean} ${x + 8} ${y + h})`}>
      <rect x={x} y={y} width={16} height={h} rx={8} fill={skin} stroke={outline} strokeWidth="2.5" />
      {raised ? <ellipse cx={x + 8} cy={y + 8} rx={5} ry={4} fill={nail} opacity="0.9" /> : null}
    </g>
  )
}
