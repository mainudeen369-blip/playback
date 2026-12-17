import { useEffect, useRef, useState } from 'react'
import { play } from '../../lib/sound'
import { CLIMB_MS, HOP_MS, SLIDE_MS } from './SnakesCanvas'
import { JUMPS, snakesStepPath } from './path'

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

export default function useShownSnakes(target: number[], resetKey: string, canWalk: boolean) {
  const [shown, setShown] = useState(target)
  const shownRef = useRef(shown)
  const gen = useRef(0)
  const resetRef = useRef(resetKey)
  shownRef.current = shown
  const key = target.join(',')

  useEffect(() => {
    if (resetRef.current !== resetKey) {
      resetRef.current = resetKey
      gen.current += 1
      setShown(target)
      return
    }
    if (!canWalk) return
    const start = shownRef.current
    if (start.join(',') === key) return
    const id = ++gen.current
    let cancelled = false
    void (async () => {
      let current = [...start]
      for (let player = 0; player < target.length; player += 1) {
        const from = current[player] ?? 0
        const to = target[player] ?? 0
        const steps = snakesStepPath(from, to)
        let here = from
        for (const square of steps) {
          const jump = JUMPS[here] === square
          play(jump ? (square > here ? 'climb' : 'slide') : 'hop')
          current = [...current]
          current[player] = square
          setShown(current)
          await wait(jump ? (square > here ? CLIMB_MS : SLIDE_MS) + 40 : HOP_MS + 50)
          if (cancelled || gen.current !== id) return
          here = square
        }
      }
      if (!cancelled && gen.current === id) setShown([...target])
    })()
    return () => {
      cancelled = true
    }
    // target positions are represented by key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, resetKey, canWalk])

  return shown
}
