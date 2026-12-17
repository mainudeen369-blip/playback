import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { SAFE_ABS, START, cellKind, pathIndexAt, tokenPoint, yardCenter } from './board'

type Token = { pos: number }

const SIZE = 15
const PLAYER = [
  { fill: '#ef2b3a', dark: '#9f1239', light: '#fda4af', shine: '#fff1f2' },
  { fill: '#16a34a', dark: '#14532d', light: '#86efac', shine: '#f0fdf4' },
  { fill: '#eab308', dark: '#a16207', light: '#fde047', shine: '#fefce8' },
  { fill: '#2563eb', dark: '#1e3a8a', light: '#93c5fd', shine: '#eff6ff' },
  { fill: '#9333ea', dark: '#4c1d95', light: '#c084fc', shine: '#faf5ff' },
  { fill: '#f97316', dark: '#9a3412', light: '#fb923c', shine: '#fff7ed' },
]
const YARDS = {
  yard0: ['#fb7185', '#e11d48', '#9f1239'],
  yard1: ['#4ade80', '#16a34a', '#14532d'],
  yardY: ['#fde047', '#eab308', '#a16207'],
  yardB: ['#60a5fa', '#2563eb', '#1e3a8a'],
} as const

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5
    const b = a + Math.PI / 5
    if (i === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    ctx.lineTo(x + Math.cos(b) * r * 0.42, y + Math.sin(b) * r * 0.42)
  }
  ctx.closePath()
}

function drawWood(ctx: CanvasRenderingContext2D, size: number, cell: number) {
  const wood = ctx.createLinearGradient(0, 0, size, size)
  wood.addColorStop(0, '#8b5428')
  wood.addColorStop(0.45, '#5c3418')
  wood.addColorStop(1, '#3d2210')
  roundRect(ctx, 0, 0, size, size, cell * 0.55)
  ctx.fillStyle = wood
  ctx.fill()
  ctx.save()
  roundRect(ctx, 0, 0, size, size, cell * 0.55)
  ctx.clip()
  for (let i = 0; i < 18; i++) {
    ctx.beginPath()
    ctx.strokeStyle = `rgba(255, 214, 150, ${0.04 + (i % 3) * 0.015})`
    ctx.lineWidth = cell * 0.08
    const y = (i / 18) * size
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(size * 0.3, y + cell * 0.4, size * 0.7, y - cell * 0.3, size, y + cell * 0.15)
    ctx.stroke()
  }
  ctx.restore()
  roundRect(ctx, cell * 0.22, cell * 0.22, size - cell * 0.44, size - cell * 0.44, cell * 0.38)
  const paper = ctx.createLinearGradient(0, 0, size, size)
  paper.addColorStop(0, '#fff8ea')
  paper.addColorStop(1, '#f0dfc0')
  ctx.fillStyle = paper
  ctx.fill()
  ctx.lineWidth = Math.max(2, cell * 0.08)
  ctx.strokeStyle = '#f6d48a'
  ctx.stroke()
}

function drawPawn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  player: number,
  index: number,
  pickable: boolean,
  pulse: number,
  bounce: number,
) {
  const tone = PLAYER[player] || PLAYER[player % PLAYER.length]
  const cy = y - bounce
  if (pickable) {
    ctx.beginPath()
    ctx.fillStyle = `rgba(255, 248, 220, ${0.22 + pulse * 0.4})`
    ctx.arc(x, cy, r * (1.28 + pulse * 0.16), 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.strokeStyle = `rgba(255, 220, 120, ${0.55 + pulse * 0.4})`
    ctx.lineWidth = Math.max(2, r * 0.12)
    ctx.arc(x, cy, r * (1.12 + pulse * 0.08), 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.beginPath()
  ctx.fillStyle = 'rgba(50, 24, 8, 0.28)'
  ctx.ellipse(x + r * 0.08, y + r * 0.78, r * 0.72, r * 0.22, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.fillStyle = tone.fill
  ctx.ellipse(x, cy + r * 0.58, r * 0.74, r * 0.3, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = Math.max(1.4, r * 0.1)
  ctx.strokeStyle = tone.dark
  ctx.stroke()

  const body = ctx.createLinearGradient(x - r, cy, x + r, cy)
  body.addColorStop(0, tone.dark)
  body.addColorStop(0.45, tone.fill)
  body.addColorStop(1, tone.dark)
  ctx.beginPath()
  ctx.moveTo(x - r * 0.42, cy + r * 0.52)
  ctx.quadraticCurveTo(x - r * 0.5, cy + r * 0.08, x - r * 0.28, cy - r * 0.18)
  ctx.quadraticCurveTo(x, cy - r * 0.02, x + r * 0.28, cy - r * 0.18)
  ctx.quadraticCurveTo(x + r * 0.5, cy + r * 0.08, x + r * 0.42, cy + r * 0.52)
  ctx.closePath()
  ctx.fillStyle = body
  ctx.fill()

  const head = ctx.createRadialGradient(x - r * 0.2, cy - r * 0.5, r * 0.04, x, cy - r * 0.32, r * 0.5)
  head.addColorStop(0, tone.shine)
  head.addColorStop(0.12, tone.light)
  head.addColorStop(0.42, tone.fill)
  head.addColorStop(1, tone.dark)
  ctx.beginPath()
  ctx.fillStyle = head
  ctx.arc(x, cy - r * 0.34, r * 0.44, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = tone.dark
  ctx.lineWidth = Math.max(1.4, r * 0.1)
  ctx.stroke()

  ctx.beginPath()
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.ellipse(x - r * 0.14, cy - r * 0.5, r * 0.12, r * 0.08, -0.5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#fff'
  ctx.font = `800 ${Math.round(r * 0.52)}px Outfit, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(index + 1), x, cy + r * 0.18)
}

type Motion = { from: number; to: number; t0: number }

export default function LudoCanvas({
  tokens,
  turn,
  canPick,
  onPick,
  roomy = false,
  fill = false,
  children,
}: {
  tokens: Token[][]
  turn: number
  canPick: (player: number, index: number) => boolean
  onPick: (index: number) => void
  roomy?: boolean
  fill?: boolean
  children?: ReactNode
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pulse = useRef(0)
  const tokensRef = useRef(tokens)
  const turnRef = useRef(turn)
  const pickRef = useRef(canPick)
  const motion = useRef(new Map<string, Motion>())
  const lastPos = useRef(new Map<string, number>())
  tokensRef.current = tokens
  turnRef.current = turn
  pickRef.current = canPick

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let alive = true
    let frame = 0

    const fit = () => {
      const dpr = window.devicePixelRatio || 1
      const css = canvas.clientWidth || 360
      const next = Math.round(css * dpr)
      if (canvas.width !== next || canvas.height !== next) {
        canvas.width = next
        canvas.height = next
      }
      return { dpr, css }
    }

    const observer = new ResizeObserver(() => fit())
    observer.observe(canvas)
    fit()

    const draw = (now: number) => {
      if (!alive) return
      const { dpr, css } = fit()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const cell = css / SIZE
      pulse.current = (Math.sin(frame / 12) + 1) / 2
      frame += 1

      ctx.clearRect(0, 0, css, css)
      drawWood(ctx, css, cell)

      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const kind = cellKind(r, c)
          const x = c * cell
          const y = r * cell
          if (kind === 'yard0' || kind === 'yard1' || kind === 'yardY' || kind === 'yardB') {
            const [hi, mid, lo] = YARDS[kind]
            const g = ctx.createLinearGradient(x, y, x + cell, y + cell)
            g.addColorStop(0, hi)
            g.addColorStop(0.55, mid)
            g.addColorStop(1, lo)
            ctx.fillStyle = g
            ctx.fillRect(x, y, cell + 0.5, cell + 0.5)
          } else if (kind === 'stretch0' || kind === 'stretch1' || kind === 'stretchY' || kind === 'stretchB') {
            ctx.fillStyle =
              kind === 'stretch0' ? '#fb7185' : kind === 'stretch1' ? '#4ade80' : kind === 'stretchY' ? '#facc15' : '#60a5fa'
            ctx.fillRect(x, y, cell + 0.5, cell + 0.5)
            ctx.strokeStyle = 'rgba(255,255,255,0.35)'
            ctx.lineWidth = 1
            ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1)
          } else if (kind === 'path') {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#fffdf7' : '#f7efe0'
            ctx.fillRect(x, y, cell + 0.5, cell + 0.5)
            const abs = pathIndexAt(r, c)
            const startOwner = START.indexOf(abs)
            const ownerPlays = startOwner >= 0 && startOwner < tokensRef.current.length
            if (ownerPlays) {
              const startColors = ['#fb7185', '#4ade80', '#fde047', '#60a5fa', '#c084fc', '#fb923c']
              ctx.fillStyle = startColors[startOwner] || '#fb7185'
              ctx.globalAlpha = 0.82
              ctx.fillRect(x + 1.5, y + 1.5, cell - 3, cell - 3)
              ctx.globalAlpha = 1
            }
            ctx.strokeStyle = 'rgba(92, 52, 24, 0.22)'
            ctx.lineWidth = 1
            ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1)
            if (abs >= 0 && SAFE_ABS.has(abs) && !ownerPlays) {
              ctx.fillStyle = '#f59e0b'
              star(ctx, x + cell / 2, y + cell / 2, cell * 0.3)
              ctx.fill()
              ctx.strokeStyle = '#b45309'
              ctx.lineWidth = 1
              ctx.stroke()
            }
          } else if (kind === 'home') {
            ctx.fillStyle = '#fff4cc'
            ctx.fillRect(x, y, cell + 0.5, cell + 0.5)
          }
        }
      }

      const drawYardPad = (ox: number, oy: number, color: string) => {
        const x = ox * cell + cell * 0.48
        const y = oy * cell + cell * 0.48
        const w = cell * 5.05
        roundRect(ctx, x, y, w, w, cell * 0.42)
        const pad = ctx.createLinearGradient(x, y, x, y + w)
        pad.addColorStop(0, '#fffdf8')
        pad.addColorStop(1, '#f3e2c4')
        ctx.fillStyle = pad
        ctx.fill()
        ctx.lineWidth = cell * 0.1
        ctx.strokeStyle = color
        ctx.stroke()
        ;[0, 1, 2, 3].forEach((index) => {
          const player = ox === 0 && oy === 9 ? 0 : ox === 9 && oy === 0 ? 1 : ox === 0 && oy === 0 ? 2 : 3
          const [row, col] = yardCenter(player, index)
          const cx0 = col * cell
          const cy0 = row * cell
          ctx.beginPath()
          ctx.fillStyle = color
          ctx.globalAlpha = 0.16
          ctx.arc(cx0, cy0, cell * 0.58, 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = 1
          ctx.beginPath()
          ctx.strokeStyle = color
          ctx.globalAlpha = 0.45
          ctx.lineWidth = 1.5
          ctx.arc(cx0, cy0, cell * 0.58, 0, Math.PI * 2)
          ctx.stroke()
          ctx.globalAlpha = 1
        })
      }
      drawYardPad(0, 9, '#e11d48')
      drawYardPad(9, 0, '#16a34a')
      drawYardPad(0, 0, '#ca8a04')
      drawYardPad(9, 9, '#1d4ed8')

      const cx = 7.5 * cell
      const cy = 7.5 * cell
      const tri = (pts: Array<[number, number]>, color: string) => {
        const g = ctx.createRadialGradient(cx, cy, cell * 0.2, cx, cy, cell * 1.6)
        g.addColorStop(0, '#fff7ed')
        g.addColorStop(0.35, color)
        g.addColorStop(1, color)
        ctx.beginPath()
        ctx.moveTo(pts[0][0], pts[0][1])
        ctx.lineTo(pts[1][0], pts[1][1])
        ctx.lineTo(pts[2][0], pts[2][1])
        ctx.closePath()
        ctx.fillStyle = g
        ctx.fill()
        ctx.strokeStyle = 'rgba(92, 36, 12, 0.28)'
        ctx.lineWidth = 1.4
        ctx.stroke()
      }
      tri(
        [
          [6 * cell, 6 * cell],
          [9 * cell, 6 * cell],
          [cx, cy],
        ],
        '#facc15',
      )
      tri(
        [
          [9 * cell, 6 * cell],
          [9 * cell, 9 * cell],
          [cx, cy],
        ],
        '#22c55e',
      )
      tri(
        [
          [9 * cell, 9 * cell],
          [6 * cell, 9 * cell],
          [cx, cy],
        ],
        '#2563eb',
      )
      tri(
        [
          [6 * cell, 9 * cell],
          [6 * cell, 6 * cell],
          [cx, cy],
        ],
        '#ef4444',
      )
      ctx.beginPath()
      const medal = ctx.createRadialGradient(cx - cell * 0.12, cy - cell * 0.12, cell * 0.05, cx, cy, cell * 0.46)
      medal.addColorStop(0, '#fffbeb')
      medal.addColorStop(1, '#f59e0b')
      ctx.fillStyle = medal
      ctx.arc(cx, cy, cell * 0.44, 0, Math.PI * 2)
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = '#7c2d12'
      ctx.stroke()
      ctx.fillStyle = '#7c2d12'
      ctx.font = `800 ${Math.max(8, Math.round(cell * 0.28))}px Outfit, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('HOME', cx, cy + 0.5)

      tokensRef.current.forEach((row, player) => {
        row.forEach((token, index) => {
          const key = `${player}-${index}`
          const prev = lastPos.current.get(key)
          if (prev == null) lastPos.current.set(key, token.pos)
          else if (prev !== token.pos) {
            motion.current.set(key, { from: prev, to: token.pos, t0: now })
            lastPos.current.set(key, token.pos)
          }
          const hop = motion.current.get(key)
          let t = 1
          let fromPos = token.pos
          if (hop) {
            t = Math.min(1, (now - hop.t0) / 130)
            fromPos = hop.from
            if (t >= 1) motion.current.delete(key)
          }
          const fromPoint = tokenPoint(player, fromPos, index)
          const toPoint = tokenPoint(player, token.pos, index)
          const ease = t < 0.5 ? 2 * t * t : 1 - (1 - t) * (1 - t) * 2
          const bounce = Math.sin(Math.min(1, t) * Math.PI) * cell * 0.16
          const stack = row.filter((other, i) => i !== index && other.pos === token.pos && token.pos !== -1).length
          const inYard = token.pos === -1 && t >= 1
          const x = (fromPoint[1] + (toPoint[1] - fromPoint[1]) * ease) * cell + (stack ? (index % 2 === 0 ? -cell * 0.12 : cell * 0.12) : 0)
          const y = (fromPoint[0] + (toPoint[0] - fromPoint[0]) * ease) * cell + (inYard ? cell * 0.04 : 0)
          drawPawn(
            ctx,
            x,
            y,
            inYard ? (player >= 4 ? cell * 0.3 : cell * 0.4) : cell * 0.42,
            player,
            index,
            player === turnRef.current && pickRef.current(player, index),
            pulse.current,
            bounce,
          )
        })
      })

      requestAnimationFrame(draw)
    }

    const id = requestAnimationFrame(draw)
    return () => {
      alive = false
      cancelAnimationFrame(id)
      observer.disconnect()
    }
  }, [])

  function hit(event: MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const cell = rect.width / SIZE
    const c = (event.clientX - rect.left) / cell
    const r = (event.clientY - rect.top) / cell
    const who = turnRef.current
    const options = tokensRef.current[who]
      .map((token, index) => ({ token, index, point: tokenPoint(who, token.pos, index) }))
      .filter((item) => pickRef.current(who, item.index))
    const near = options
      .map((item) => ({
        ...item,
        d: Math.hypot(item.point[0] - r, item.point[1] - c),
      }))
      .sort((a, b) => a.d - b.d)[0]
    // Generous radius so a finger tap on a small phone board still counts.
    if (near && near.d < 1.6) onPick(near.index)
  }

  return (
    <div className={`ludo-stage mx-auto ${fill ? 'h-full w-full' : `w-full ${roomy ? 'max-w-[min(100%,calc(100dvh-280px),460px)] md:max-w-[min(calc(100dvh-220px),680px)]' : 'max-w-[min(92vw,420px)] md:max-w-[min(72vh,640px)] lg:max-w-[min(74vh,720px)]'}`}`}>
      <div className="relative h-full w-full">
        <canvas
          ref={canvasRef}
          onClick={hit}
          className={`cursor-pointer rounded-[18px] ${fill ? 'h-full w-full' : 'aspect-square w-full rounded-[22px]'}`}
          aria-label="Ludo board"
        />
        {children}
      </div>
    </div>
  )
}
