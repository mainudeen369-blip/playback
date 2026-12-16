import { useEffect, useRef, useState } from 'react'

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

export function useDiceRoll() {
  const [face, setFace] = useState<number | null>(null)
  const [rolling, setRolling] = useState(false)
  const lock = useRef(false)
  const timer = useRef(0)

  useEffect(() => () => window.clearInterval(timer.current), [])

  function spin(onDone: (n: number) => void) {
    if (lock.current) return
    lock.current = true
    setRolling(true)
    let ticks = 0
    window.clearInterval(timer.current)
    timer.current = window.setInterval(() => {
      ticks += 1
      setFace(1 + Math.floor(Math.random() * 6))
      if (ticks < 10) return
      window.clearInterval(timer.current)
      const n = 1 + Math.floor(Math.random() * 6)
      setFace(n)
      setRolling(false)
      lock.current = false
      onDone(n)
    }, 55)
  }

  function reset() {
    window.clearInterval(timer.current)
    lock.current = false
    setRolling(false)
    setFace(null)
  }

  return { face, rolling, spin, reset }
}

export default function Dice({
  value,
  rolling = false,
}: {
  value: number | null
  rolling?: boolean
}) {
  const face = value && value >= 1 && value <= 6 ? value : 1
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={`dice-face relative size-16 rounded-[14px] bg-[#fffaf1] shadow-[0_8px_0_#c4b49a,0_12px_18px_#35263b22] ring-2 ring-[#211e37]/15 md:size-20 ${rolling ? 'dice-rolling' : ''}`}
        aria-label={value ? `Dice ${value}` : 'Dice'}
      >
        {(PIPS[face] || PIPS[1]).map(([x, y], i) => (
          <span
            key={i}
            className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#211e37] lg:size-3"
            style={{ left: `${x}%`, top: `${y}%` }}
          />
        ))}
      </div>
      <p className="text-xs font-extrabold text-[#913a22]">{rolling ? 'Rolling…' : value ? `Rolled ${value}` : 'Ready'}</p>
    </div>
  )
}
