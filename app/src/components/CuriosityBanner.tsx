import { useEffect, useState } from 'react'
import { play } from '../lib/sound'

const LINES = [
  'Who is the Thief tonight?',
  'Can you bowl a golden duck?',
  'One page… six possible runs.',
  'Close the box. Steal another turn.',
  'Stone, paper, or scissors — throw together.',
  'Say 20. Leave 21 for them.',
  'Four discs in a line. One drop decides it.',
  'Pass the phone. Act it without a word.',
  'Your childhood gang is one code away.',
]

export default function CuriosityBanner() {
  const [i, setI] = useState(0)
  const [flash, setFlash] = useState(false)

  useEffect(() => {
    const t = window.setInterval(() => {
      setFlash(true)
      setI((n) => (n + 1) % LINES.length)
      window.setTimeout(() => setFlash(false), 400)
    }, 4200)
    return () => window.clearInterval(t)
  }, [])

  return (
    <button
      type="button"
      onClick={() => {
        play('tick')
        setI((n) => (n + 1) % LINES.length)
        setFlash(true)
        window.setTimeout(() => setFlash(false), 350)
      }}
      className={`curiosity-banner w-full rounded-[16px] border border-[#d9bd6c] bg-[linear-gradient(110deg,#fff4d1_0%,#ffe8c8_45%,#fbe5a7_100%)] px-3 py-2.5 text-left shadow-[0_2px_0_#d9bd6c66] ${flash ? 'curiosity-flash' : ''}`}
    >
      <p className="text-[10px] font-extrabold tracking-[0.14em] text-[#9A5B00] uppercase">Tonight’s dare</p>
      <p className="font-display text-[17px] font-extrabold leading-tight tracking-tight text-[#211e37]">{LINES[i]}</p>
    </button>
  )
}
