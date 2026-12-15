import { useEffect, useState } from 'react'
import { play } from '../lib/sound'
import BurstFX from './BurstFX'

export default function PointsPopup({ points, label }: { points: number | null; label: string }) {
  const [show, setShow] = useState(false)
  const [burstKey, setBurstKey] = useState(0)

  useEffect(() => {
    if (points == null || points <= 0) return
    setShow(true)
    setBurstKey((k) => k + 1)
    play(points >= 40 ? 'win' : 'score')
    const timer = window.setTimeout(() => setShow(false), 1600)
    return () => window.clearTimeout(timer)
  }, [points])

  if (!show || !points) return null

  return (
    <div className="points-pop pointer-events-none fixed inset-x-0 top-24 z-[120] flex justify-center">
      <div className="relative rounded-full bg-[#211e37] px-5 py-3 text-lg font-extrabold text-[#ffd27c] shadow-2xl">
        <BurstFX trigger={burstKey} kind="score" />
        {label.replace('{n}', String(points))}
      </div>
    </div>
  )
}
