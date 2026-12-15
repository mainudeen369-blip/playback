import { useEffect, useState } from 'react'

export default function PointsPopup({ points, label }: { points: number | null; label: string }) {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (points == null || points <= 0) return
    setShow(true)
    const timer = window.setTimeout(() => setShow(false), 1600)
    return () => window.clearTimeout(timer)
  }, [points])

  if (!show || !points) return null

  return (
    <div className="points-pop pointer-events-none fixed inset-x-0 top-24 z-[120] flex justify-center">
      <div className="rounded-full bg-[#211e37] px-5 py-3 text-lg font-extrabold text-[#ffd27c] shadow-2xl">
        {label.replace('{n}', String(points))}
      </div>
    </div>
  )
}
