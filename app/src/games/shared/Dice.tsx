import { useEffect, useRef, useState } from 'react'
import { play } from '../../lib/sound'

const PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 28],
    [72, 28],
    [28, 50],
    [72, 50],
    [28, 72],
    [72, 72],
  ],
}

const FACE_CLASS: Record<number, string> = {
  1: 'die-face-1',
  2: 'die-face-2',
  3: 'die-face-3',
  4: 'die-face-4',
  5: 'die-face-5',
  6: 'die-face-6',
}

const REST: Record<number, { x: number; y: number; z: number }> = {
  1: { x: -12, y: 18, z: 0 },
  2: { x: -12, y: 18 - 90, z: 0 },
  3: { x: -12 - 90, y: 18, z: 0 },
  4: { x: -12 + 90, y: 18, z: 0 },
  5: { x: -12, y: 18 + 90, z: 0 },
  6: { x: -12, y: 18 + 180, z: 0 },
}

const TUMBLE_MS = 980
const LAND_MS = 480

type Spin = { x: number; y: number; z: number }

const valueRef = { current: null as number | null }

function restFor(value: number | null): Spin {
  return REST[value && value >= 1 && value <= 6 ? value : 1]
}

function ahead(current: number, target: number, dir: number) {
  let dest = target
  if (dir >= 0) {
    while (dest < current + 220) dest += 360
  } else {
    while (dest > current - 220) dest -= 360
  }
  return dest
}

function easeOut(t: number) {
  return 1 - (1 - t) * (1 - t) * (1 - t)
}

export function useDiceRoll() {
  const [face, setFace] = useState<number | null>(null)
  const [phase, setPhase] = useState<'idle' | 'rolling' | 'landing'>('idle')
  const phaseRef = useRef<'idle' | 'rolling' | 'landing'>('idle')
  const startedAt = useRef(0)
  const tick = useRef(0)
  const tumble = useRef(0)
  const land = useRef(0)

  function clearTimers() {
    window.clearInterval(tick.current)
    window.clearTimeout(tumble.current)
    window.clearTimeout(land.current)
  }

  function go(next: 'idle' | 'rolling' | 'landing') {
    phaseRef.current = next
    setPhase(next)
  }

  useEffect(
    () => () => {
      window.clearInterval(tick.current)
      window.clearTimeout(tumble.current)
      window.clearTimeout(land.current)
    },
    [],
  )

  /** Start tumbling right away (used the moment the player taps, before the server answers). */
  function begin() {
    if (phaseRef.current === 'rolling') return
    clearTimers()
    startedAt.current = Date.now()
    go('rolling')
    setFace(1)
    play('dice')
    tick.current = window.setInterval(() => play('dice'), 90)
  }

  /** Land on a known value; keeps tumbling for a short minimum so it looks like a real roll. */
  function landOn(n: number, onDone?: () => void) {
    if (phaseRef.current !== 'rolling') begin()
    window.clearTimeout(tumble.current)
    const wait = Math.max(0, TUMBLE_MS - (Date.now() - startedAt.current))
    tumble.current = window.setTimeout(() => {
      window.clearInterval(tick.current)
      setFace(n)
      go('landing')
      land.current = window.setTimeout(() => {
        go('idle')
        onDone?.()
      }, LAND_MS)
    }, wait)
  }

  function spin(onDone: (n: number) => void) {
    if (phaseRef.current !== 'idle') return
    const n = 1 + Math.floor(Math.random() * 6)
    begin()
    landOn(n, () => onDone(n))
  }

  /** Stop tumbling without a result (request failed or the server skipped the roll). */
  function cancel() {
    if (phaseRef.current !== 'rolling') return
    clearTimers()
    go('idle')
  }

  /** Show a value with no animation (joining mid-game). */
  function show(n: number | null) {
    if (phaseRef.current !== 'idle') return
    setFace(n)
  }

  function reset() {
    clearTimers()
    go('idle')
    setFace(null)
  }

  return { face, rolling: phase !== 'idle', phase, spin, begin, landOn, cancel, show, reset }
}

export default function Dice({
  value,
  rolling = false,
  landing = false,
  onRoll,
  disabled = false,
  compact = false,
  hint,
  quiet = false,
}: {
  value: number | null
  rolling?: boolean
  landing?: boolean
  onRoll?: () => void
  disabled?: boolean
  compact?: boolean
  hint?: string
  quiet?: boolean
}) {
  const cubeRef = useRef<HTMLDivElement>(null)
  const shadowRef = useRef<HTMLSpanElement>(null)
  const spin = useRef<Spin>(restFor(value))
  const mode = useRef<'idle' | 'rolling' | 'landing'>('idle')
  const landFrom = useRef<Spin>(restFor(value))
  const landTo = useRef<Spin>(restFor(value))
  const landStart = useRef(0)
  const dir = useRef<Spin>({ x: 1, y: 1, z: 1 })
  valueRef.current = value

  useEffect(() => {
    mode.current = rolling ? 'rolling' : landing ? 'landing' : 'idle'
    if (rolling) {
      dir.current = {
        x: Math.random() > 0.5 ? 1 : -1,
        y: Math.random() > 0.5 ? 1 : -1,
        z: Math.random() > 0.5 ? 1 : -1,
      }
    }
    if (landing) {
      landFrom.current = { ...spin.current }
      const rest = restFor(value)
      landTo.current = {
        x: ahead(spin.current.x, rest.x, dir.current.x),
        y: ahead(spin.current.y, rest.y, dir.current.y),
        z: ahead(spin.current.z, rest.z, dir.current.z),
      }
      landStart.current = performance.now()
    }
    if (!rolling && !landing) spin.current = restFor(value)
  }, [rolling, landing, value])

  useEffect(() => {
    let alive = true
    let frame = 0
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const paint = (lift: number) => {
      const cube = cubeRef.current
      const shadow = shadowRef.current
      if (!cube) return
      cube.style.transform = `translate3d(0, ${-lift}px, 0) rotateX(${spin.current.x}deg) rotateY(${spin.current.y}deg) rotateZ(${spin.current.z}deg)`
      if (shadow) {
        const squash = Math.max(0.62, 1 - lift / 46)
        shadow.style.transform = `translateX(-50%) scale(${squash})`
        shadow.style.opacity = String(Math.max(0.28, 0.55 - lift / 80))
      }
    }

    const tick = (now: number) => {
      if (!alive) return
      if (reduced) {
        spin.current = restFor(valueRef.current)
        paint(0)
      } else if (mode.current === 'rolling') {
        spin.current = {
          x: spin.current.x + dir.current.x * 16,
          y: spin.current.y + dir.current.y * 21,
          z: spin.current.z + dir.current.z * 11,
        }
        const lift = 10 + Math.abs(Math.sin(now / 90)) * 16
        paint(lift)
      } else if (mode.current === 'landing') {
        const t = Math.min(1, (now - landStart.current) / LAND_MS)
        const e = easeOut(t)
        spin.current = {
          x: landFrom.current.x + (landTo.current.x - landFrom.current.x) * e,
          y: landFrom.current.y + (landTo.current.y - landFrom.current.y) * e,
          z: landFrom.current.z + (landTo.current.z - landFrom.current.z) * e,
        }
        const lift = Math.sin(t * Math.PI) * 10 * (1 - t)
        paint(lift)
        if (t >= 1) {
          spin.current = restFor(valueRef.current)
          paint(0)
          mode.current = 'idle'
        }
      } else {
        paint(0)
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [])

  const shown = value && value >= 1 && value <= 6 ? value : 1
  const status = rolling ? 'Rolling…' : landing ? 'Landing…' : value ? `Rolled ${value}` : onRoll ? 'Tap dice' : 'Ready'
  const canTap = Boolean(onRoll) && !disabled && !rolling

  const die = (
    <div className={`die-scene ${compact ? 'die-compact' : ''}`} aria-hidden={Boolean(onRoll)}>
      <span ref={shadowRef} className="die-shadow" />
      <div ref={cubeRef} className="die-cube">
        {[1, 2, 3, 4, 5, 6].map((face) => (
          <div key={face} className={`die-face ${FACE_CLASS[face]}`}>
            {(PIPS[face] || PIPS[1]).map(([x, y], i) => (
              <span key={i} className="die-pip" style={{ left: `${x}%`, top: `${y}%` }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )

  return (
    <div className="flex flex-col items-center gap-0.5">
      {onRoll ? (
        <button
          type="button"
          disabled={!canTap}
          onClick={() => {
            if (canTap) onRoll()
          }}
          className="rounded-[18px] px-1 disabled:opacity-70"
          aria-label={canTap ? 'Tap dice to roll' : value ? `Dice ${value}` : 'Dice'}
        >
          {die}
        </button>
      ) : (
        die
      )}
      {quiet ? <span className="sr-only">{hint || status}</span> : <p className="text-[11px] font-extrabold text-[#913a22]">{hint || status}</p>}
      <span className="sr-only">{shown}</span>
    </div>
  )
}
