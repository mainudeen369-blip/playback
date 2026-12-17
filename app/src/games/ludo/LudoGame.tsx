import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { useLanguage } from '../../i18n/LanguageContext'
import { isTurnVoiceOff, play, setTurnVoiceOff, speak, stopSpeech, unlockAudio } from '../../lib/sound'
import type { ReactionEvent, ReactionFx } from '../../reactions/types'
import GameShell from '../GameShell'
import { useDiceRoll } from '../shared/Dice'
import { ModeSetup, type PlayMode } from '../shared/kit'
import { clearLocalMatch, readLocalMatch, writeLocalMatch } from '../../lib/playSession'
import { SAFE_ABS, absPath } from './board'
import LudoTable from './LudoTable'

type Props = { onExit: () => void }

const ROLL_MS = 15000
const HOP_MS = 360
const SEE_DICE_MS = 1100
const HOLD_RESULT_MS = 1400
const COMPUTER_THINK_MS = 1700

type Token = { pos: number }

type LudoSave = {
  started: boolean
  mode: PlayMode
  names: [string, string]
  tokens: Token[][]
  turn: number
  dice: number | null
  sixes: number
  walkReady: boolean
  round: number
  msg: string
}

function startTokens(): Token[][] {
  return [
    Array.from({ length: 4 }, () => ({ pos: -1 })),
    Array.from({ length: 4 }, () => ({ pos: -1 })),
  ]
}

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

export default function LudoGame({ onExit }: Props) {
  const { user } = useAuth()
  const { lang, t } = useLanguage()
  const myName = user?.displayName?.trim() || 'You'
  const saved = useRef(readLocalMatch<LudoSave>('ludo'))
  const boot = saved.current?.started ? saved.current : null
  const [mode, setMode] = useState<PlayMode>(boot?.mode || 'computer')
  const [turnAlert, setTurnAlert] = useState('')
  const [turnVoiceOff, setTurnVoiceOffState] = useState(() => isTurnVoiceOff())
  const lastTurn = useRef<number | null>(boot ? boot.turn : null)
  const [names, setNames] = useState<[string, string]>(boot?.names || [myName, 'Computer'])
  const [started, setStarted] = useState(Boolean(boot))
  const [round, setRound] = useState(boot?.round || 0)
  const [tokens, setTokens] = useState(() => boot?.tokens || startTokens())
  const [shown, setShown] = useState(() => boot?.tokens || startTokens())
  const [turn, setTurn] = useState(boot?.turn || 0)
  const [dice, setDice] = useState<number | null>(boot?.dice ?? null)
  const [sixes, setSixes] = useState(boot?.sixes || 0)
  const [busy, setBusy] = useState(false)
  const [walkReady, setWalkReady] = useState(Boolean(boot?.dice != null && boot?.walkReady))
  const [msg, setMsg] = useState(boot?.msg || 'Roll. A 6 leaves the yard.')
  const [rollUntil, setRollUntil] = useState(() => (boot ? (boot.dice == null ? Date.now() + ROLL_MS : 0) : 0))
  const [now, setNow] = useState(Date.now())
  const diceRoll = useDiceRoll()
  const [fx, setFx] = useState<ReactionFx | null>(null)
  const fxSeq = useRef(0)
  const paceGen = useRef(0)
  const live = useRef({ tokens, turn, dice, sixes, names, mode, busy, walkReady })
  live.current = { tokens, turn, dice, sixes, names, mode, busy, walkReady }
  const homeCount = (p: number) => tokens[p].filter((t) => t.pos === 57).length
  const winner = homeCount(0) === 4 ? 0 : homeCount(1) === 4 ? 1 : null

  useEffect(() => {
    if (boot?.dice != null) diceRoll.show(boot.dice)
  }, [])

  useEffect(() => {
    if (!started) return
    writeLocalMatch('ludo', { started: true, mode, names, tokens, turn, dice, sixes, walkReady, round, msg })
  }, [started, mode, names, tokens, turn, dice, sixes, walkReady, round, msg])

  function start() {
    unlockAudio()
    play('deal')
    diceRoll.reset()
    paceGen.current += 1
    setStarted(true)
    setRound((n) => n + 1)
    setTokens(startTokens())
    setShown(startTokens())
    setTurn(0)
    setDice(null)
    setSixes(0)
    setBusy(false)
    setWalkReady(false)
    setMsg('Roll. A 6 leaves the yard.')
    setRollUntil(Date.now() + ROLL_MS)
    setNow(Date.now())
  }

  function armRoll() {
    setRollUntil(Date.now() + ROLL_MS)
    setNow(Date.now())
  }

  function showFx(events: ReactionEvent[]) {
    if (!events.length) return
    fxSeq.current += 1
    setFx({ seq: fxSeq.current, events })
  }

  function canMove(player: number, token: Token, n: number) {
    if (token.pos === 57) return false
    if (token.pos === -1) return n === 6
    return token.pos + n <= 57
  }

  function applyMove(player: number, index: number, n: number, current = tokens) {
    const next = current.map((row) => row.map((t) => ({ ...t })))
    const token = next[player][index]
    if (token.pos === -1 && n === 6) token.pos = 0
    else token.pos += n
    let captured = false
    const abs = absPath(player, token.pos)
    if (abs != null && !SAFE_ABS.has(abs)) {
      const other = 1 - player
      next[other].forEach((t) => {
        if (absPath(other, t.pos) === abs) {
          t.pos = -1
          captured = true
        }
      })
    }
    if (captured) play('capture')
    else if (token.pos === 57) play('home')
    return next
  }

  function movable(player: number, n: number, current = tokens) {
    return current[player].map((t, i) => (canMove(player, t, n) ? i : -1)).filter((i) => i >= 0)
  }

  function finishTurn(n: number, keep: boolean) {
    setWalkReady(false)
    if (n === 6 && keep) {
      setSixes((s) => s + 1)
      setDice(null)
      armRoll()
      return
    }
    setSixes(0)
    setDice(null)
    setTurn((t) => 1 - t)
    armRoll()
  }

  function settle(n: number) {
    const { turn: who, sixes: run, names: labels, tokens: current, mode: playMode } = live.current
    const gen = paceGen.current
    const human = playMode === 'friend' || who === 0
    if (n === 6) play('six')
    const nextSixes = n === 6 ? run + 1 : 0
    if (nextSixes >= 3) {
      setDice(n)
      setWalkReady(false)
      setMsg(`${labels[who]} rolled a third 6. Turn lost.`)
      play('out')
      showFx([{ kind: 'ludo.three_sixes', playerId: String(who), at: 'dice' }])
      window.setTimeout(() => {
        if (paceGen.current !== gen) return
        setSixes(0)
        setDice(null)
        setTurn(1 - who)
        armRoll()
      }, HOLD_RESULT_MS)
      return
    }
    setDice(n)
    setWalkReady(false)
    setRollUntil(0)
    const options = movable(who, n, current)
    if (options.length === 0) {
      setMsg(`${labels[who]} rolled ${n}. No move.`)
      showFx([{ kind: 'ludo.no_move', playerId: String(who), at: 'dice' }])
      window.setTimeout(() => {
        if (paceGen.current !== gen) return
        finishTurn(n, n === 6)
      }, HOLD_RESULT_MS)
      return
    }
    if (n === 6) showFx([{ kind: 'ludo.six', playerId: String(who), at: 'dice' }])
    setMsg(`${labels[who]} rolled ${n}. Watch the number.`)
    window.setTimeout(() => {
      if (paceGen.current !== gen) return
      setWalkReady(true)
      setMsg(human ? `${labels[who]}, ${t('yourTurn')}. Rolled ${n}. Tap a glowing coin.` : `${labels[who]} rolled ${n}. Watch the coin.`)
    }, SEE_DICE_MS)
  }

  function roll() {
    if (!started || winner != null || dice != null || diceRoll.rolling || busy) return
    if (rollUntil && Date.now() >= rollUntil) return
    unlockAudio()
    setRollUntil(0)
    diceRoll.spin((n) => settle(n))
  }

  async function walkToken(player: number, index: number, from: number, to: number) {
    const steps: number[] = []
    if (from === -1) steps.push(0)
    else {
      for (let pos = from + 1; pos <= to; pos++) steps.push(pos)
    }
    for (const pos of steps) {
      await wait(HOP_MS)
      play('hop')
      setShown((prev) => {
        const next = prev.map((row) => row.map((t) => ({ ...t })))
        next[player][index] = { pos }
        return next
      })
    }
  }

  async function move(index: number) {
    const { dice: n, turn: who, tokens: current, names: labels, walkReady: ready } = live.current
    if (n == null || winner != null || diceRoll.rolling || live.current.busy || !ready) return
    if (!canMove(who, current[who][index], n)) return
    setBusy(true)
    const from = current[who][index].pos
    const dest = from === -1 ? 0 : from + n
    await walkToken(who, index, from, dest)
    const next = applyMove(who, index, n, current)
    setTokens(next)
    setShown(next)
    const home = next[who].every((t) => t.pos === 57)
    const captured = next.some((row, player) => player !== who && row.some((token, index) => token.pos === -1 && current[player][index].pos >= 0))
    const events: ReactionEvent[] = []
    if (from === -1) events.push({ kind: 'ludo.leave_home', playerId: String(who), tokenIndex: index, pos: 0 })
    else {
      const abs = absPath(who, dest)
      if (abs != null && SAFE_ABS.has(abs)) {
        events.push({ kind: 'ludo.star', playerId: String(who), tokenIndex: index, pos: dest })
      }
    }
    if (next[who][index].pos === 57) events.push({ kind: 'ludo.home', playerId: String(who), tokenIndex: index, pos: 57 })
    if (captured) {
      events.push({ kind: 'ludo.cut', playerId: String(who), tokenIndex: index, pos: dest })
      next.forEach((row, player) => {
        if (player === who) return
        row.forEach((token, tokenIndex) => {
          if (token.pos === -1 && current[player][tokenIndex].pos >= 0) {
            events.push({ kind: 'ludo.cut_victim', playerId: String(player), tokenIndex, pos: -1 })
          }
        })
      })
    }
    if (home) events.push({ kind: 'ludo.win', playerId: String(who), at: 'center' })
    showFx(events)
    if (home) {
      play('win')
      setMsg(`${labels[who]} brought all tokens home.${captured ? ' Cut. Coin sent home.' : ''}`)
      setRollUntil(0)
      setBusy(false)
      return
    }
    setMsg(
      captured
        ? `${labels[who]} cut a coin. It goes home.${n === 6 ? ' Six! Roll again.' : ''}`
        : `${labels[who]} moved. ${n === 6 ? 'Six! Roll again.' : ''}`,
    )
    await wait(HOLD_RESULT_MS)
    finishTurn(n, n === 6)
    setBusy(false)
  }

  const canPick = useCallback(
    (player: number, index: number) =>
      dice != null && walkReady && !diceRoll.rolling && !busy && player === turn && canMove(player, shown[player][index], dice),
    [busy, dice, diceRoll.rolling, shown, turn, walkReady],
  )

  useEffect(() => {
    if (!started || winner != null) return
    const tick = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(tick)
  }, [started, winner])

  useEffect(() => {
    if (!started || winner != null || dice != null || diceRoll.rolling || busy || !rollUntil) return
    if (now < rollUntil) return
    const who = live.current.turn
    setMsg(`${live.current.names[who]} did not roll. Next player.`)
    setSixes(0)
    setDice(null)
    setTurn(1 - who)
    setNow(Date.now())
    setRollUntil(Date.now() + ROLL_MS)
  }, [started, winner, dice, diceRoll.rolling, busy, rollUntil, now])

  useEffect(() => {
    if (!started || winner != null) {
      setTurnAlert('')
      return
    }
    const who = names[turn]
    const humanTurn = mode === 'friend' || turn === 0
    const canMoveNow = dice != null && movable(turn, dice).length > 0
    if (diceRoll.phase !== 'idle') setTurnAlert(`${who} rolling`)
    else if (canMoveNow && busy) setTurnAlert(`${who} moving`)
    else if (canMoveNow && !walkReady) setTurnAlert(`${who} rolled ${dice}`)
    else if (canMoveNow && humanTurn && dice === 6) setTurnAlert(t('playPlease'))
    else if (canMoveNow && humanTurn) setTurnAlert('Tap a glowing coin')
    else if (canMoveNow) setTurnAlert(`${who} rolled ${dice}`)
    else if (dice != null) setTurnAlert(`No move · ${dice}`)
    else if (humanTurn) setTurnAlert('Your turn')
    else setTurnAlert(`${who} playing`)
    if (!humanTurn) {
      lastTurn.current = turn
      return
    }
    if (lastTurn.current === turn) return
    lastTurn.current = turn
    play('join')
    if (!turnVoiceOff) speak(`${who}, ${t('yourTurn')}`, lang)
  }, [started, turn, winner, mode, names, lang, t, turnVoiceOff, dice, diceRoll.phase, busy, tokens, walkReady])

  function muteTurnVoice() {
    setTurnVoiceOff(true)
    setTurnVoiceOffState(true)
    stopSpeech()
  }

  useEffect(() => {
    if (!started || mode !== 'computer' || turn !== 1 || winner != null || diceRoll.rolling || busy) return
    if (dice != null && !walkReady) return
    const delay = dice == null ? COMPUTER_THINK_MS : 500
    const timer = window.setTimeout(() => {
      if (live.current.busy || live.current.turn !== 1) return
      if (live.current.dice == null) {
        roll()
        return
      }
      if (!live.current.walkReady) return
      const options = movable(1, live.current.dice, live.current.tokens)
      if (!options.length) return
      const pick =
        options.find((i) => live.current.tokens[1][i].pos === -1 && live.current.dice === 6) ??
        [...options].sort((a, b) => live.current.tokens[1][b].pos - live.current.tokens[1][a].pos)[0]
      void move(pick)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [started, mode, turn, dice, winner, tokens, diceRoll.rolling, busy, walkReady])

  return (
    <GameShell
      title="Ludo"
      onExit={() => {
        clearLocalMatch('ludo')
        onExit()
      }}
      points={homeCount(0)}
      pointsLabel="home"
      gameId="ludo"
      clockOn={started}
      finished={winner != null}
      score={winner === 0 ? 1 : 0}
      round={round}
      focus={started}
      fit={started}
      reactOn={false}
      reactWith={mode === 'computer' ? names[1] : undefined}
    >
      {!started ? (
        <ModeSetup mode={mode} setMode={setMode} names={names} setNames={setNames} onStart={start} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <p className="sr-only">{msg}</p>
          <LudoTable
            seats={names.map((name, p) => ({
              name,
              home: homeCount(p),
              active: turn === p && winner == null,
              you: p === 0,
            }))}
            tokens={shown}
            turn={turn}
            canPick={canPick}
            onPick={(index) => void move(index)}
            diceFace={diceRoll.face}
            dicePhase={diceRoll.phase}
            canRoll={winner == null && (mode === 'friend' || turn === 0) && dice == null && !diceRoll.rolling && !busy && (!rollUntil || now < rollUntil)}
            onRoll={roll}
            hint={
              winner != null
                ? `${names[winner]} wins`
                : diceRoll.phase !== 'idle'
                  ? `${names[turn]} is rolling`
                  : dice != null && movable(turn, dice).length === 0
                    ? `${names[turn]} rolled ${dice}. No move.`
                    : dice != null && !walkReady
                      ? `${names[turn]} rolled ${dice}. Watch the number.`
                      : dice != null && (mode === 'computer' && turn === 1)
                        ? `${names[turn]} rolled ${dice}. Watch the coin.`
                        : dice === 6
                          ? `${names[turn]}, ${t('playPlease')}`
                        : dice != null
                          ? `${names[turn]}, ${t('yourTurn')}. Tap a glowing coin.`
                          : mode === 'computer' && turn === 1
                            ? 'Computer is playing'
                            : `${names[turn]}, ${t('yourTurn')}. Tap the dice.`
            }
            timer={winner == null && dice == null && rollUntil ? Math.min(15, Math.max(0, Math.ceil((rollUntil - now) / 1000))) : null}
            alert={turnAlert}
            voiceOff={turnVoiceOff}
            muteLabel={t('turnOffVoice')}
            voiceOffLabel={t('voiceOff')}
            onMuteVoice={muteTurnVoice}
            celebration={
              winner != null
                ? {
                    title: t('congrats'),
                    detail: `${names[winner]} wins Ludo`,
                    actionLabel: t('playAgain'),
                    onAction: start,
                  }
                : null
            }
            fx={fx}
            playPlease={dice === 6 && walkReady && !busy && winner == null && movable(turn, dice).length > 0}
            playPleaseLabel={t('playPlease')}
          />
        </div>
      )}
    </GameShell>
  )
}
