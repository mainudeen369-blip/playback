import { useEffect, useMemo, useRef, useState } from 'react'
import { clearLocalMatch, readLocalMatch, writeLocalMatch } from '../../lib/playSession'
import { play, unlockAudio } from '../../lib/sound'
import GameShell from '../GameShell'
import { randomPick, ResultBanner } from '../shared/kit'
import { EN_WORDS, TA_WORDS } from './words'

type Props = { onExit: () => void }
type Lang = 'en' | 'ta'
const KEYS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const MAX = 6

export default function HangmanGame({ onExit }: Props) {
  const boot = useRef(readLocalMatch<{ started: boolean; lang: Lang; word: string; hint: string; tamil: string; guessed: string[]; misses: number; round: number }>('hangman')).current
  const saved = boot?.started ? boot : null
  const [lang, setLang] = useState<Lang>(saved?.lang || 'en')
  const [started, setStarted] = useState(Boolean(saved))
  const [word, setWord] = useState(saved?.word || '')
  const [hint, setHint] = useState(saved?.hint || '')
  const [tamil, setTamil] = useState(saved?.tamil || '')
  const [guessed, setGuessed] = useState<string[]>(() => saved?.guessed || [])
  const [misses, setMisses] = useState(saved?.misses || 0)
  const [round, setRound] = useState(saved?.round || 0)

  const shown = useMemo(() => word.split('').map((ch) => (guessed.includes(ch) ? ch : '_')).join(' '), [word, guessed])
  const won = word !== '' && word.split('').every((ch) => guessed.includes(ch))
  const lost = misses >= MAX

  useEffect(() => {
    if (!started) return
    writeLocalMatch('hangman', { started: true, lang, word, hint, tamil, guessed, misses, round })
  }, [started, lang, word, hint, tamil, guessed, misses, round])

  function start(nextLang = lang) {
    unlockAudio()
    play('deal')
    const pack = nextLang === 'ta' ? randomPick(TA_WORDS) : randomPick(EN_WORDS)
    setWord(pack.word)
    setHint(pack.hint)
    setTamil('tamil' in pack ? String(pack.tamil) : '')
    setGuessed([])
    setMisses(0)
    setStarted(true)
    setRound((n) => n + 1)
  }

  function guess(letter: string) {
    if (!started || won || lost || guessed.includes(letter)) return
    unlockAudio()
    const hit = word.includes(letter)
    play(hit ? 'score' : 'out')
    setGuessed((g) => [...g, letter])
    if (!hit) setMisses((n) => n + 1)
  }

  useEffect(() => {
    if (won) play('win')
    if (lost) play('lose')
  }, [won, lost])

  return (
    <GameShell title="Hangman" onExit={() => { clearLocalMatch('hangman'); onExit() }} points={MAX - misses} pointsLabel="lives" gameId="hangman" clockOn={started} finished={won || lost} score={won ? MAX - misses : 0} round={round}>
      {!started ? (
        <div className="space-y-3 pt-3">
          <p className="text-sm font-bold">Guess the word. Tamil mode uses playground spellings we wrote ourselves.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setLang('en')} className={`rounded-2xl py-3 text-sm font-extrabold ${lang === 'en' ? 'bg-ink text-[#fff7e9]' : 'bg-white'}`}>
              English
            </button>
            <button type="button" onClick={() => setLang('ta')} className={`rounded-2xl py-3 text-sm font-extrabold ${lang === 'ta' ? 'bg-ink text-[#fff7e9]' : 'bg-white'}`}>
              Tamil
            </button>
          </div>
          <button type="button" onClick={() => start(lang)} className="w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
            Start
          </button>
        </div>
      ) : (
        <div className="pt-3 text-center">
          <p className="text-xs font-extrabold text-[#913a22] uppercase">Wrong {misses}/{MAX}</p>
          <p className="mt-3 font-display text-3xl font-extrabold tracking-[0.18em]">{shown}</p>
          {tamil && <p className="mt-1 text-lg font-bold">{tamil}</p>}
          <p className="mt-2 text-sm font-semibold text-[#594e60]">{hint}</p>
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {KEYS.map((letter) => (
              <button
                key={letter}
                type="button"
                disabled={guessed.includes(letter) || won || lost}
                onClick={() => guess(letter)}
                className="rounded-lg bg-white py-2 text-xs font-extrabold disabled:opacity-30"
              >
                {letter}
              </button>
            ))}
          </div>
          {(won || lost) && (
            <div className="mt-4">
              <ResultBanner text={won ? 'You saved the word.' : `Out. The word was ${word}.`} />
              <button type="button" onClick={() => start()} className="mt-3 w-full rounded-2xl bg-[#c2410c] py-3 text-sm font-extrabold text-white">
                New word
              </button>
            </div>
          )}
        </div>
      )}
    </GameShell>
  )
}
