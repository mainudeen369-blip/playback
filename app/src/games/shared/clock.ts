import { useEffect, useRef, useState } from 'react'

export function useMatchClock(on: boolean, finished: boolean, round: number) {
  const [seconds, setSeconds] = useState(0)
  const startAt = useRef(Date.now())

  useEffect(() => {
    startAt.current = Date.now()
    setSeconds(0)
  }, [round, on])

  useEffect(() => {
    if (!on || finished) return
    const tick = window.setInterval(() => {
      setSeconds(Math.max(1, Math.round((Date.now() - startAt.current) / 1000)))
    }, 250)
    return () => window.clearInterval(tick)
  }, [on, finished, round])

  return seconds
}
