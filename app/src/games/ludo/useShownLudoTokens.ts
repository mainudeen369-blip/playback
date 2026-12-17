import { useEffect, useRef, useState } from 'react'
import { play } from '../../lib/sound'
import { cloneLudoTokens, ludoTokensKey, walkPositions } from './board'

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

export default function useShownLudoTokens(target: Array<Array<{ pos: number }>>, resetKey: string) {
  const [shown, setShown] = useState(() => cloneLudoTokens(target))
  const shownRef = useRef(shown)
  const gen = useRef(0)
  const resetRef = useRef(resetKey)
  shownRef.current = shown
  const key = ludoTokensKey(target)

  useEffect(() => {
    const next = cloneLudoTokens(target)
    if (resetRef.current !== resetKey) {
      resetRef.current = resetKey
      gen.current += 1
      setShown(next)
      return
    }
    const start = shownRef.current
    if (ludoTokensKey(start) === key) return
    if (start.length !== next.length || start.some((row, player) => row.length !== next[player]?.length)) {
      gen.current += 1
      setShown(next)
      return
    }
    const id = ++gen.current
    let cancelled = false
    const paths = start.map((row, player) => row.map((token, index) => walkPositions(token.pos, next[player][index].pos)))
    const longest = Math.max(0, ...paths.flatMap((row) => row.map((steps) => steps.length)))
    if (!longest) {
      setShown(next)
      return
    }
    void (async () => {
      let current = cloneLudoTokens(start)
      for (let step = 0; step < longest; step += 1) {
        await wait(125)
        if (cancelled || gen.current !== id) return
        current = current.map((row, player) =>
          row.map((token, index) => {
            const pos = paths[player][index][step]
            return pos == null ? token : { pos }
          }),
        )
        play('hop')
        setShown(cloneLudoTokens(current))
      }
      if (!cancelled && gen.current === id) setShown(next)
    })()
    return () => {
      cancelled = true
    }
    // target positions are represented by key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, resetKey])

  return shown
}
