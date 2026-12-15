import type { DesignId } from './designPreference'

type Props = {
  value: DesignId
  onChange: (id: DesignId) => void
}

export default function DesignSwitcher({ value, onChange }: Props) {
  return (
    <div className="pointer-events-none fixed top-3 right-3 z-[100] flex justify-end sm:top-5 sm:right-5">
      <div
        className="pointer-events-auto flex items-center gap-1 rounded-full border border-[#14213d22] bg-white/95 p-1 shadow-lg backdrop-blur-sm"
        role="group"
        aria-label="UI design"
      >
        {(
          [
            { id: 'design1' as const, label: 'Design 1' },
            { id: 'design2' as const, label: 'Design 2' },
          ] as const
        ).map((option) => {
          const active = value === option.id
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold tracking-wide transition-colors ${
                active
                  ? 'bg-[#0e1a38] text-[#fff9f0]'
                  : 'text-[#0e1a38]/75 hover:bg-[#0e1a38]/08'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
