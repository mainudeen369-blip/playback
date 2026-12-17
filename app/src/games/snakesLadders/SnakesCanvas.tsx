import { useEffect, useRef, type ReactNode } from 'react'
import { JUMPS, cellAt } from './path'

export const HOP_MS = 480
export const CLIMB_MS = 1100
export const SLIDE_MS = 1300

const TILES = [
  ['#fff6e4', '#f6e2b8'],
  ['#e7f4d4', '#cfe6b4'],
  ['#fde8d4', '#f3d0b4'],
  ['#e4eef8', '#c9dced'],
]
const PLAYERS = [
  { fill: '#e11d48', dark: '#881337', light: '#fecdd3', shine: '#fff1f2', rim: '#fbbf24' },
  { fill: '#0f766e', dark: '#134e4a', light: '#99f6e4', shine: '#f0fdfa', rim: '#f59e0b' },
  { fill: '#2563eb', dark: '#1e3a8a', light: '#93c5fd', shine: '#eff6ff', rim: '#f59e0b' },
  { fill: '#ca8a04', dark: '#854d0e', light: '#fde047', shine: '#fefce8', rim: '#f59e0b' },
  { fill: '#7c3aed', dark: '#4c1d95', light: '#c4b5fd', shine: '#f5f3ff', rim: '#f59e0b' },
  { fill: '#db2777', dark: '#9d174d', light: '#f9a8d4', shine: '#fdf2f8', rim: '#f59e0b' },
]
const SNAKE_TONES = [
  { body: '#166534', belly: '#bbf7d0', edge: '#052e16', scale: '#14532d', shine: '#86efac' },
  { body: '#c2410c', belly: '#fed7aa', edge: '#7c2d12', scale: '#9a3412', shine: '#fdba74' },
  { body: '#6d28d9', belly: '#ddd6fe', edge: '#3b0764', scale: '#5b21b6', shine: '#c4b5fd' },
  { body: '#0f766e', belly: '#99f6e4', edge: '#134e4a', scale: '#115e59', shine: '#5eead4' },
]

type Point = { x: number; y: number }
type Motion = { from: number; to: number; t0: number; kind: 'hop' | 'climb' | 'slide' }

function center(n: number, cell: number, inset: number): Point {
  if (n <= 0) return { x: inset + cell * 0.5, y: inset + cell * 9.72 }
  const { row, col } = cellAt(n)
  return { x: inset + col * cell + cell / 2, y: inset + row * cell + cell / 2 }
}

function quad(a: Point, c: Point, b: Point, t: number): Point {
  const u = 1 - t
  return {
    x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
  }
}

function snakeBend(from: number, index: number, cell: number): Point {
  const a = cellAt(from)
  const b = cellAt(JUMPS[from])
  const side = index % 2 === 0 ? 1 : -1
  return {
    x: ((a.col + b.col) / 2 + 0.5) * cell + side * cell * 1.35,
    y: ((a.row + b.row) / 2 + 0.5) * cell + (index % 3 === 0 ? cell * 0.2 : -cell * 0.15),
  }
}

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

function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - (1 - t) * (1 - t) * 2
}

function snakePath(from: number, index: number, cell: number, inset: number) {
  const a = center(from, cell, inset)
  const b = center(JUMPS[from], cell, inset)
  const bend = snakeBend(from, index, cell)
  const c = { x: inset + bend.x, y: inset + bend.y }
  return Array.from({ length: 36 }, (_, i) => quad(a, c, b, i / 35))
}

function drawWood(ctx: CanvasRenderingContext2D, css: number, cell: number) {
  roundRect(ctx, 0, 0, css, css, cell * 0.48)
  const wood = ctx.createLinearGradient(0, 0, css, css)
  wood.addColorStop(0, '#9a5b2c')
  wood.addColorStop(0.42, '#6b3a1c')
  wood.addColorStop(1, '#3b2110')
  ctx.fillStyle = wood
  ctx.fill()

  ctx.save()
  roundRect(ctx, 0, 0, css, css, cell * 0.48)
  ctx.clip()
  for (let i = 0; i < 16; i++) {
    ctx.beginPath()
    ctx.strokeStyle = `rgba(255, 214, 150, ${0.045 + (i % 4) * 0.012})`
    ctx.lineWidth = cell * 0.09
    const y = (i / 16) * css
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(css * 0.28, y + cell * 0.35, css * 0.7, y - cell * 0.25, css, y + cell * 0.12)
    ctx.stroke()
  }
  ctx.restore()

  roundRect(ctx, cell * 0.28, cell * 0.28, css - cell * 0.56, css - cell * 0.56, cell * 0.22)
  ctx.fillStyle = '#f4e4c4'
  ctx.fill()
  ctx.lineWidth = Math.max(2, cell * 0.07)
  ctx.strokeStyle = '#e8c27a'
  ctx.stroke()
}

function drawLadder(ctx: CanvasRenderingContext2D, a: Point, b: Point, cell: number) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const ox = (-dy / len) * cell * 0.15
  const oy = (dx / len) * cell * 0.15

  ctx.save()
  ctx.translate(cell * 0.04, cell * 0.06)
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(40, 20, 8, 0.28)'
  ctx.lineWidth = Math.max(4, cell * 0.12)
  ctx.beginPath()
  ctx.moveTo(a.x + ox, a.y + oy)
  ctx.lineTo(b.x + ox, b.y + oy)
  ctx.moveTo(a.x - ox, a.y - oy)
  ctx.lineTo(b.x - ox, b.y - oy)
  ctx.stroke()
  ctx.restore()

  const rail = (color: string, width: number) => {
    ctx.lineCap = 'round'
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(a.x + ox, a.y + oy)
    ctx.lineTo(b.x + ox, b.y + oy)
    ctx.moveTo(a.x - ox, a.y - oy)
    ctx.lineTo(b.x - ox, b.y - oy)
    ctx.stroke()
  }
  rail('#5c3418', Math.max(3.5, cell * 0.11))
  rail('#c4843e', Math.max(2, cell * 0.06))
  rail('#f0c27a', Math.max(1, cell * 0.022))

  const rungs = Math.max(5, Math.round(len / (cell * 0.62)))
  for (let i = 1; i <= rungs; i++) {
    const t = i / (rungs + 1)
    const x = a.x + dx * t
    const y = a.y + dy * t
    ctx.beginPath()
    ctx.strokeStyle = 'rgba(40, 20, 8, 0.22)'
    ctx.lineWidth = Math.max(2.4, cell * 0.07)
    ctx.moveTo(x + ox, y + oy + cell * 0.03)
    ctx.lineTo(x - ox, y - oy + cell * 0.03)
    ctx.stroke()
    ctx.beginPath()
    ctx.strokeStyle = '#8a5428'
    ctx.lineWidth = Math.max(2.2, cell * 0.065)
    ctx.moveTo(x + ox, y + oy)
    ctx.lineTo(x - ox, y - oy)
    ctx.stroke()
    ctx.beginPath()
    ctx.strokeStyle = '#efc27c'
    ctx.lineWidth = Math.max(1, cell * 0.028)
    ctx.moveTo(x + ox * 0.72, y + oy * 0.72)
    ctx.lineTo(x - ox * 0.72, y - oy * 0.72)
    ctx.stroke()
  }
}

function drawSnake(
  ctx: CanvasRenderingContext2D,
  from: number,
  index: number,
  cell: number,
  inset: number,
) {
  const pts = snakePath(from, index, cell, inset)
  const tone = SNAKE_TONES[index % SNAKE_TONES.length]
  const left: Point[] = []
  const right: Point[] = []

  pts.forEach((p, i) => {
    const prev = pts[Math.max(0, i - 1)]
    const next = pts[Math.min(pts.length - 1, i + 1)]
    const tx = next.x - prev.x
    const ty = next.y - prev.y
    const len = Math.hypot(tx, ty) || 1
    const nx = -ty / len
    const ny = tx / len
    const t = i / (pts.length - 1)
    const width = cell * (0.2 * (1 - t) + 0.045 * t + (t < 0.08 ? 0.04 : 0))
    left.push({ x: p.x + nx * width, y: p.y + ny * width })
    right.push({ x: p.x - nx * width, y: p.y - ny * width })
  })

  ctx.save()
  ctx.globalAlpha = 0.9
  ctx.beginPath()
  left.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x + cell * 0.05, p.y + cell * 0.06) : ctx.lineTo(p.x + cell * 0.05, p.y + cell * 0.06)))
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x + cell * 0.05, right[i].y + cell * 0.06)
  ctx.closePath()
  ctx.fillStyle = 'rgba(40, 20, 8, 0.22)'
  ctx.fill()

  ctx.beginPath()
  left.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y)
  ctx.closePath()
  ctx.fillStyle = tone.edge
  ctx.fill()

  ctx.beginPath()
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
  ctx.strokeStyle = tone.body
  ctx.lineWidth = cell * 0.26
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke()

  ctx.beginPath()
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
  ctx.strokeStyle = tone.belly
  ctx.lineWidth = cell * 0.1
  ctx.stroke()

  pts.forEach((p, i) => {
    if (i < 3 || i > pts.length - 4 || i % 2 !== 0) return
    const prev = pts[i - 1]
    const angle = Math.atan2(p.y - prev.y, p.x - prev.x)
    const t = i / (pts.length - 1)
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(angle)
    ctx.beginPath()
    ctx.fillStyle = tone.scale
    ctx.globalAlpha = 0.45
    ctx.ellipse(0, 0, cell * (0.07 * (1 - t) + 0.025), cell * (0.045 * (1 - t) + 0.016), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  })

  ctx.beginPath()
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y - cell * 0.03) : ctx.lineTo(p.x, p.y - cell * 0.03)))
  ctx.strokeStyle = tone.shine
  ctx.globalAlpha = 0.35
  ctx.lineWidth = cell * 0.035
  ctx.stroke()
  ctx.restore()

  const head = pts[0]
  const neck = pts[2]
  const angle = Math.atan2(head.y - neck.y, head.x - neck.x)
  ctx.save()
  ctx.translate(head.x, head.y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.fillStyle = 'rgba(40, 20, 8, 0.2)'
  ctx.ellipse(cell * 0.04, cell * 0.05, cell * 0.22, cell * 0.15, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.fillStyle = tone.body
  ctx.ellipse(0, 0, cell * 0.24, cell * 0.16, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = tone.edge
  ctx.lineWidth = Math.max(1.2, cell * 0.035)
  ctx.stroke()
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(cell * 0.04, -cell * 0.055, cell * 0.042, 0, Math.PI * 2)
  ctx.arc(cell * 0.04, cell * 0.055, cell * 0.042, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1c1008'
  ctx.beginPath()
  ctx.arc(cell * 0.055, -cell * 0.055, cell * 0.02, 0, Math.PI * 2)
  ctx.arc(cell * 0.055, cell * 0.055, cell * 0.02, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ef4444'
  ctx.lineWidth = Math.max(1.2, cell * 0.03)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cell * 0.22, 0)
  ctx.lineTo(cell * 0.38, -cell * 0.06)
  ctx.moveTo(cell * 0.22, 0)
  ctx.lineTo(cell * 0.38, cell * 0.06)
  ctx.stroke()
  ctx.restore()
}

function drawNumber(ctx: CanvasRenderingContext2D, n: number, cell: number, inset: number) {
  const { row, col } = cellAt(n)
  const x = inset + col * cell + cell * 0.08
  const y = inset + row * cell + cell * 0.2
  const label = String(n)
  ctx.font = `800 ${Math.max(10, Math.round(cell * 0.26))}px Outfit, sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const w = ctx.measureText(label).width
  roundRect(ctx, x - cell * 0.02, y - cell * 0.13, w + cell * 0.1, cell * 0.26, cell * 0.08)
  ctx.fillStyle = n === 100 ? 'rgba(255, 244, 200, 0.96)' : 'rgba(255, 252, 245, 0.94)'
  ctx.fill()
  ctx.fillStyle = n === 100 ? '#7c2d12' : '#3b2416'
  ctx.fillText(label, x + cell * 0.03, y + cell * 0.01)
}

function drawPiece(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  player: number,
  bounce: number,
  squash: number,
) {
  const tone = PLAYERS[player] || PLAYERS[player % PLAYERS.length]
  const cy = y - bounce
  const rx = r * (1 + squash * 0.18)
  const ry = r * (1 - squash * 0.12)

  ctx.beginPath()
  ctx.fillStyle = `rgba(40, 20, 8, ${0.34 - Math.min(0.18, bounce / (r * 3))})`
  ctx.ellipse(x + r * 0.06, y + ry * 0.78, rx * 0.82, ry * 0.28, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.fillStyle = tone.dark
  ctx.ellipse(x, cy + ry * 0.16, rx, ry * 0.92, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.fillStyle = tone.rim
  ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()

  const face = ctx.createRadialGradient(x - rx * 0.28, cy - ry * 0.34, r * 0.08, x, cy, r * 0.9)
  face.addColorStop(0, tone.shine)
  face.addColorStop(0.28, tone.light)
  face.addColorStop(0.7, tone.fill)
  face.addColorStop(1, tone.dark)
  ctx.beginPath()
  ctx.fillStyle = face
  ctx.ellipse(x, cy, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'
  ctx.lineWidth = Math.max(1, r * 0.08)
  ctx.ellipse(x, cy, rx * 0.58, ry * 0.58, 0, 0, Math.PI * 2)
  ctx.stroke()

  ctx.beginPath()
  ctx.fillStyle = 'rgba(255,255,255,0.62)'
  ctx.ellipse(x - rx * 0.2, cy - ry * 0.28, rx * 0.22, ry * 0.12, -0.55, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#fff'
  ctx.font = `800 ${Math.round(r * 0.7)}px Outfit, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(player === 0 ? '1' : '2', x, cy + r * 0.04)
}

export default function SnakesCanvas({ positions, roomy = false, fill = false, children }: { positions: number[]; roomy?: boolean; fill?: boolean; children?: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const positionsRef = useRef(positions)
  const motion = useRef(new Map<number, Motion>())
  const last = useRef(new Map<number, number>())
  positionsRef.current = positions

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let alive = true

    const fit = () => {
      const dpr = window.devicePixelRatio || 1
      const css = canvas.clientWidth || 340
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
      const inset = css * 0.055
      const cell = (css - inset * 2) / 10

      ctx.clearRect(0, 0, css, css)
      drawWood(ctx, css, cell)

      for (let n = 1; n <= 100; n++) {
        const { row, col } = cellAt(n)
        const x = inset + col * cell
        const y = inset + row * cell
        const tile = TILES[(row + col) % TILES.length]
        const g = ctx.createLinearGradient(x, y, x, y + cell)
        g.addColorStop(0, n === 100 ? '#ffe08a' : n === 1 ? '#d9f99d' : tile[0])
        g.addColorStop(1, n === 100 ? '#f0b429' : n === 1 ? '#bbf7d0' : tile[1])
        ctx.fillStyle = g
        ctx.fillRect(x, y, cell + 0.35, cell + 0.35)
        ctx.strokeStyle = 'rgba(92, 52, 24, 0.16)'
        ctx.lineWidth = 1
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1)
      }

      const ladders = Object.entries(JUMPS)
        .map(([from, to]) => [Number(from), to] as const)
        .filter(([from, to]) => to > from)
      const snakes = Object.entries(JUMPS)
        .map(([from, to]) => [Number(from), to] as const)
        .filter(([from, to]) => to < from)

      ladders.forEach(([from, to]) => {
        drawLadder(ctx, center(from, cell, inset), center(to, cell, inset), cell)
      })
      snakes.forEach(([from], index) => drawSnake(ctx, from, index, cell, inset))

      for (let n = 1; n <= 100; n++) drawNumber(ctx, n, cell, inset)

      ctx.font = `800 ${Math.max(8, Math.round(cell * 0.18))}px Outfit, sans-serif`
      ctx.fillStyle = '#14532d'
      ctx.textAlign = 'center'
      ctx.fillText('START', center(1, cell, inset).x, center(1, cell, inset).y + cell * 0.32)
      ctx.fillStyle = '#7c2d12'
      ctx.fillText('HOME', center(100, cell, inset).x, center(100, cell, inset).y + cell * 0.32)

      positionsRef.current.forEach((square, player) => {
        const prev = last.current.get(player)
        if (prev == null) last.current.set(player, square)
        else if (prev !== square) {
          const jump = JUMPS[prev]
          const kind = jump === square ? (square > prev ? 'climb' : 'slide') : 'hop'
          motion.current.set(player, { from: prev, to: square, t0: now, kind })
          last.current.set(player, square)
        }
        const hop = motion.current.get(player)
        let t = 1
        let from = square
        let kind: Motion['kind'] = 'hop'
        if (hop) {
          const dur = hop.kind === 'hop' ? HOP_MS : hop.kind === 'climb' ? CLIMB_MS : SLIDE_MS
          t = Math.min(1, (now - hop.t0) / dur)
          from = hop.from
          kind = hop.kind
          if (t >= 1) motion.current.delete(player)
        }
        const ease = easeInOut(t)
        let point = center(square, cell, inset)
        let bounce = 0
        let squash = 0
        if (kind === 'hop') {
          const a = center(from <= 0 ? 1 : from, cell, inset)
          const b = center(square <= 0 ? 1 : square, cell, inset)
          const start = from <= 0
          const ax = start ? a.x + (player === 0 ? -cell * 0.16 : cell * 0.16) : a.x
          const ay = start ? a.y + cell * 0.08 : a.y
          point = { x: ax + (b.x - ax) * ease, y: ay + (b.y - ay) * ease }
          bounce = Math.sin(t * Math.PI) * cell * 0.34
          squash = t > 0.86 ? (t - 0.86) / 0.14 : 0
        } else if (kind === 'climb') {
          const a = center(from, cell, inset)
          const b = center(square, cell, inset)
          point = { x: a.x + (b.x - a.x) * ease, y: a.y + (b.y - a.y) * ease }
          bounce = Math.abs(Math.sin(t * Math.PI * 6)) * cell * 0.08
        } else if (kind === 'slide') {
          const index = snakes.findIndex(([head]) => head === from)
          const path = snakePath(from, Math.max(0, index), cell, inset)
          const idx = Math.min(path.length - 1, Math.floor(ease * (path.length - 1)))
          const next = path[Math.min(path.length - 1, idx + 1)]
          const local = ease * (path.length - 1) - idx
          point = {
            x: path[idx].x + (next.x - path[idx].x) * local,
            y: path[idx].y + (next.y - path[idx].y) * local,
          }
          bounce = Math.sin(t * Math.PI * 8) * cell * 0.03
        }
        const shared = positionsRef.current.some((other, i) => i !== player && other === square && t >= 1)
        const startIdle = square <= 0 && t >= 1
        const spread = (player - (positionsRef.current.length - 1) / 2) * cell * 0.16
        const x = (startIdle ? center(1, cell, inset).x : point.x) + (shared || startIdle ? spread : 0)
        const y = startIdle ? center(1, cell, inset).y + cell * 0.06 : point.y + cell * 0.04
        drawPiece(ctx, x, y, cell * 0.32, player, bounce, squash)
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

  return (
    <div className={`snakes-stage mx-auto ${fill ? 'h-full w-full p-1.5' : `w-full ${roomy ? 'max-w-[min(100%,calc(100dvh-280px),480px)] md:max-w-[min(calc(100dvh-220px),700px)]' : 'mt-3 max-w-[min(92vw,440px)] md:max-w-[min(72vh,680px)] lg:max-w-[min(76vh,760px)]'}`}`}>
      <div className={`relative ${fill ? 'h-full w-full' : ''}`}>
        <canvas ref={canvasRef} className={`${fill ? 'h-full w-full' : 'aspect-square w-full'} rounded-[18px]`} aria-label="Snakes and ladders board" />
        {children}
      </div>
    </div>
  )
}
