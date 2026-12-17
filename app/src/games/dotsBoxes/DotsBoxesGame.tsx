import { useEffect, useMemo, useRef, useState } from 'react'
import { clearLocalMatch, readLocalMatch, writeLocalMatch } from '../../lib/playSession'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'

type Props = { onExit: () => void }

const SIZE = 4 // 4x4 dots → 3x3 boxes

type EdgeKey = string

function hKey(r: number, c: number): EdgeKey {
  return `h:${r}:${c}`
}
function vKey(r: number, c: number): EdgeKey {
  return `v:${r}:${c}`
}

export default function DotsBoxesGame({ onExit }: Props) {
  const boot = useRef(readLocalMatch<{ started: boolean; names: string[]; round: number; turn: number; edges: Record<EdgeKey, number>; boxes: Record<string, number>; scores: number[] }>('dots-boxes')).current
  const saved = boot?.started ? boot : null
  const [names, setNames] = useState(saved?.names || ['You', 'Friend'])
  const [started, setStarted] = useState(Boolean(saved))
  const [round, setRound] = useState(saved?.round || 0)
  const [turn, setTurn] = useState(saved?.turn || 0)
  const [edges, setEdges] = useState<Record<EdgeKey, number>>(() => saved?.edges || {})
  const [boxes, setBoxes] = useState<Record<string, number>>(() => saved?.boxes || {})
  const [scores, setScores] = useState(() => saved?.scores || [0, 0])

  const totalBoxes = (SIZE - 1) * (SIZE - 1)
  const done = Object.keys(boxes).length === totalBoxes
  const winner = useMemo(() => {
    if (!done) return null
    if (scores[0] === scores[1]) return 'Draw'
    return scores[0] > scores[1] ? names[0] : names[1]
  }, [done, scores, names])

  function reset() {
    unlockAudio()
    play('deal')
    setEdges({})
    setBoxes({})
    setScores([0, 0])
    setTurn(0)
    setStarted(true)
    setRound((n) => n + 1)
  }

  function claim(key: EdgeKey) {
    if (!started || done || edges[key] != null) return
    unlockAudio()
    play('box')
    const nextEdges = { ...edges, [key]: turn }
    const newly: string[] = []

    for (let r = 0; r < SIZE - 1; r++) {
      for (let c = 0; c < SIZE - 1; c++) {
        const id = `${r}:${c}`
        if (boxes[id] != null) continue
        const top = nextEdges[hKey(r, c)]
        const bottom = nextEdges[hKey(r + 1, c)]
        const left = nextEdges[vKey(r, c)]
        const right = nextEdges[vKey(r, c + 1)]
        if (top != null && bottom != null && left != null && right != null) newly.push(id)
      }
    }

    const nextBoxes = { ...boxes }
    newly.forEach((id) => {
      nextBoxes[id] = turn
    })
    const nextScores = [...scores]
    nextScores[turn] += newly.length
    setEdges(nextEdges)
    setBoxes(nextBoxes)
    setScores(nextScores)
    if (newly.length > 0) play('score')
    if (newly.length === 0) setTurn(1 - turn)
    else if (Object.keys(nextBoxes).length === totalBoxes) play('win')
  }

  const colors = ['#006A61', '#c2410c']

  useEffect(() => {
    if (!started) return
    writeLocalMatch('dots-boxes', { started: true, names, round, turn, edges, boxes, scores })
  }, [started, names, round, turn, edges, boxes, scores])

  return (
    <GameShell title="Dots & Boxes" onExit={() => { clearLocalMatch('dots-boxes'); onExit() }} gameId="dots-boxes" clockOn={started} finished={started && done} score={scores[0]} round={round}>
      <section className="space-y-4 pt-2">
        {!started ? (
          <>
            <div className="rounded-[22px] border border-[#d7c4a4] bg-[#fff9ef] p-4 shadow-sm">
              <p className="font-display text-2xl font-extrabold">Draw lines</p>
              <p className="mt-1 text-sm text-[#594e60]">
                Connect dots. Close a box to claim it and play again. Most boxes wins.
              </p>
            </div>
            {names.map((name, i) => (
              <label key={i} className="block">
                <span className="mb-1 block text-xs font-bold uppercase">Player {i + 1}</span>
                <input
                  value={name}
                  onChange={(e) => {
                    const next = [...names]
                    next[i] = e.target.value
                    setNames(next)
                  }}
                  className="min-h-11 w-full rounded-xl border border-[#cbb896] bg-[#fffaf1] px-3 text-sm font-semibold"
                />
              </label>
            ))}
            <button type="button" onClick={reset} className="min-h-12 w-full rounded-[14px] bg-[#c2410c] text-sm font-extrabold text-white">
              Start game
            </button>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className={`rounded-[16px] border p-3 ${turn === i && !done ? 'ring-2 ring-offset-1' : 'border-[#e5d8c5] bg-white'}`}
                  style={{ borderColor: colors[i], background: turn === i && !done ? `${colors[i]}18` : undefined }}
                >
                  <p className="truncate text-sm font-extrabold">{names[i]}</p>
                  <p className="font-display text-2xl font-extrabold" style={{ color: colors[i] }}>
                    {scores[i]}
                  </p>
                </div>
              ))}
            </div>

            {!done ? (
              <p className="text-center text-sm font-extrabold" style={{ color: colors[turn] }}>
                {names[turn]}’s turn
              </p>
            ) : (
              <div className="rounded-[18px] bg-[#211e37] p-4 text-center text-[#fff7e8]">
                <p className="font-display text-2xl font-extrabold">{winner === 'Draw' ? 'Draw!' : `${winner} wins!`}</p>
                <button type="button" onClick={reset} className="mt-3 min-h-11 w-full rounded-[14px] bg-[#ffa66e] text-sm font-extrabold text-[#2b2033]">
                  Play again
                </button>
              </div>
            )}

            <div className="mx-auto w-full max-w-[320px] rounded-[18px] border border-[#e5d8c5] bg-white p-3 md:max-w-[400px] lg:max-w-[440px]">
              <svg viewBox={`0 0 ${(SIZE - 1) * 72 + 24} ${(SIZE - 1) * 72 + 24}`} className="h-auto w-full">
                {Array.from({ length: SIZE - 1 }, (_, r) =>
                  Array.from({ length: SIZE - 1 }, (_, c) => {
                    const owner = boxes[`${r}:${c}`]
                    if (owner == null) return null
                    return (
                      <rect
                        key={`b-${r}-${c}`}
                        x={12 + c * 72 + 8}
                        y={12 + r * 72 + 8}
                        width={56}
                        height={56}
                        rx={8}
                        fill={colors[owner]}
                        opacity={0.25}
                      />
                    )
                  }),
                )}
                {Array.from({ length: SIZE }, (_, r) =>
                  Array.from({ length: SIZE - 1 }, (_, c) => {
                    const key = hKey(r, c)
                    const owner = edges[key]
                    const x1 = 12 + c * 72
                    const y = 12 + r * 72
                    const x2 = x1 + 72
                    return (
                      <g key={key}>
                        <line
                          x1={x1}
                          y1={y}
                          x2={x2}
                          y2={y}
                          stroke={owner != null ? colors[owner] : '#e8dcc8'}
                          strokeWidth={owner != null ? 6 : 10}
                          strokeLinecap="round"
                        />
                        {owner == null && !done ? (
                          <line
                            x1={x1}
                            y1={y}
                            x2={x2}
                            y2={y}
                            stroke="transparent"
                            strokeWidth={22}
                            className="cursor-pointer"
                            onClick={() => claim(key)}
                          />
                        ) : null}
                      </g>
                    )
                  }),
                )}
                {Array.from({ length: SIZE - 1 }, (_, r) =>
                  Array.from({ length: SIZE }, (_, c) => {
                    const key = vKey(r, c)
                    const owner = edges[key]
                    const x = 12 + c * 72
                    const y1 = 12 + r * 72
                    const y2 = y1 + 72
                    return (
                      <g key={key}>
                        <line
                          x1={x}
                          y1={y1}
                          x2={x}
                          y2={y2}
                          stroke={owner != null ? colors[owner] : '#e8dcc8'}
                          strokeWidth={owner != null ? 6 : 10}
                          strokeLinecap="round"
                        />
                        {owner == null && !done ? (
                          <line
                            x1={x}
                            y1={y1}
                            x2={x}
                            y2={y2}
                            stroke="transparent"
                            strokeWidth={22}
                            className="cursor-pointer"
                            onClick={() => claim(key)}
                          />
                        ) : null}
                      </g>
                    )
                  }),
                )}
                {Array.from({ length: SIZE }, (_, r) =>
                  Array.from({ length: SIZE }, (_, c) => (
                    <circle key={`d-${r}-${c}`} cx={12 + c * 72} cy={12 + r * 72} r={6} fill="#211e37" />
                  )),
                )}
              </svg>
            </div>
          </>
        )}
      </section>
    </GameShell>
  )
}
