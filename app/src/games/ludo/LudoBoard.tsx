import { cellKind, tokenCell } from './board'

type Token = { pos: number }

const COLORS = ['#c2410c', '#006A61']

export default function LudoBoard({
  tokens,
  turn,
  canPick,
  onPick,
}: {
  tokens: Token[][]
  turn: number
  canPick: (player: number, index: number) => boolean
  onPick: (index: number) => void
}) {
  const occupants = new Map<string, Array<{ player: number; index: number }>>()
  tokens.forEach((row, player) => {
    row.forEach((token, index) => {
      const [r, c] = tokenCell(player, token.pos, index)
      const key = `${r}:${c}`
      occupants.set(key, [...(occupants.get(key) || []), { player, index }])
    })
  })

  return (
    <div className="mx-auto grid aspect-square w-full max-w-[360px] grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))] overflow-hidden rounded-[18px] bg-[#fffaf1] p-1 shadow-sm ring-1 ring-[#211e37]/15 md:max-w-[480px] lg:max-w-[520px]">
      {Array.from({ length: 15 * 15 }, (_, i) => {
        const r = Math.floor(i / 15)
        const c = i % 15
        const kind = cellKind(r, c)
        const here = occupants.get(`${r}:${c}`) || []
        const bg =
          kind === 'yard0'
            ? 'bg-[#ffd7c8]'
            : kind === 'yard1'
              ? 'bg-[#cdeae4]'
              : kind === 'stretch0'
                ? 'bg-[#f3b39a]'
                : kind === 'stretch1'
                  ? 'bg-[#8ecfc3]'
                  : kind === 'home'
                    ? 'bg-[#ffe7a3]'
                    : kind === 'path'
                      ? 'bg-white'
                      : 'bg-[#f4e6cf]'
        return (
          <div key={i} className={`relative grid place-items-center border border-[#211e37]/08 ${bg}`}>
            {here.map((item, n) => {
              const pickable = item.player === turn && canPick(item.player, item.index)
              return (
                <button
                  key={`${item.player}-${item.index}`}
                  type="button"
                  disabled={!pickable}
                  onClick={() => onPick(item.index)}
                  className={`absolute size-[70%] rounded-full text-[8px] font-extrabold text-white shadow ${pickable ? 'ring-2 ring-[#211e37]' : ''}`}
                  style={{
                    background: COLORS[item.player],
                    transform: `translate(${(n - (here.length - 1) / 2) * 4}px, ${(n - (here.length - 1) / 2) * 3}px)`,
                  }}
                  aria-label={`${item.player === 0 ? 'You' : 'Rival'} token ${item.index + 1}`}
                >
                  {item.index + 1}
                </button>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
