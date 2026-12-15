const MUTE_KEY = 'playback.soundMuted'

let ctx: AudioContext | null = null
let muted = false

try {
  muted = localStorage.getItem(MUTE_KEY) === '1'
} catch {
  /* ignore */
}

function getCtx() {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) ctx = new AC()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function isSoundMuted() {
  return muted
}

export function setSoundMuted(next: boolean) {
  muted = next
  try {
    localStorage.setItem(MUTE_KEY, next ? '1' : '0')
  } catch {
    /* ignore */
  }
}

export function toggleSoundMuted() {
  setSoundMuted(!muted)
  if (!muted) play('tap')
  return muted
}

type Tone = {
  freq: number
  dur: number
  type?: OscillatorType
  gain?: number
  delay?: number
}

function beep(tones: Tone[]) {
  if (muted) return
  const audio = getCtx()
  if (!audio) return
  const now = audio.currentTime
  for (const t of tones) {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = t.type || 'sine'
    osc.frequency.value = t.freq
    const g = t.gain ?? 0.08
    const start = now + (t.delay || 0)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(g, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + t.dur)
    osc.connect(gain)
    gain.connect(audio.destination)
    osc.start(start)
    osc.stop(start + t.dur + 0.02)
  }
}

export type Sfx =
  | 'tap'
  | 'score'
  | 'out'
  | 'win'
  | 'lose'
  | 'unfold'
  | 'deal'
  | 'join'
  | 'whoosh'
  | 'tick'
  | 'book'
  | 'box'

export function play(sfx: Sfx) {
  switch (sfx) {
    case 'tap':
      beep([{ freq: 520, dur: 0.06, type: 'triangle', gain: 0.05 }])
      break
    case 'tick':
      beep([{ freq: 880, dur: 0.04, type: 'square', gain: 0.03 }])
      break
    case 'score':
      beep([
        { freq: 440, dur: 0.08, type: 'triangle', gain: 0.07 },
        { freq: 660, dur: 0.1, type: 'triangle', gain: 0.07, delay: 0.07 },
      ])
      break
    case 'out':
      beep([
        { freq: 220, dur: 0.12, type: 'sawtooth', gain: 0.05 },
        { freq: 160, dur: 0.18, type: 'sawtooth', gain: 0.05, delay: 0.1 },
      ])
      break
    case 'win':
      beep([
        { freq: 523, dur: 0.1, type: 'triangle', gain: 0.08 },
        { freq: 659, dur: 0.1, type: 'triangle', gain: 0.08, delay: 0.1 },
        { freq: 784, dur: 0.18, type: 'triangle', gain: 0.09, delay: 0.2 },
      ])
      break
    case 'lose':
      beep([
        { freq: 392, dur: 0.12, type: 'triangle', gain: 0.06 },
        { freq: 311, dur: 0.2, type: 'triangle', gain: 0.06, delay: 0.12 },
      ])
      break
    case 'unfold':
      beep([
        { freq: 300, dur: 0.08, type: 'sine', gain: 0.05 },
        { freq: 500, dur: 0.14, type: 'sine', gain: 0.07, delay: 0.06 },
        { freq: 720, dur: 0.12, type: 'triangle', gain: 0.05, delay: 0.14 },
      ])
      break
    case 'deal':
      beep([
        { freq: 380, dur: 0.05, type: 'triangle', gain: 0.04 },
        { freq: 420, dur: 0.05, type: 'triangle', gain: 0.04, delay: 0.06 },
        { freq: 460, dur: 0.05, type: 'triangle', gain: 0.04, delay: 0.12 },
      ])
      break
    case 'join':
      beep([
        { freq: 600, dur: 0.08, type: 'sine', gain: 0.06 },
        { freq: 900, dur: 0.12, type: 'sine', gain: 0.06, delay: 0.08 },
      ])
      break
    case 'whoosh':
      beep([{ freq: 180, dur: 0.2, type: 'sine', gain: 0.04 }])
      break
    case 'book':
      beep([
        { freq: 240, dur: 0.06, type: 'triangle', gain: 0.05 },
        { freq: 360, dur: 0.1, type: 'triangle', gain: 0.05, delay: 0.05 },
      ])
      break
    case 'box':
      beep([{ freq: 700, dur: 0.07, type: 'square', gain: 0.035 }])
      break
  }
}

/** Unlock audio on first user gesture (required by browsers). */
export function unlockAudio() {
  getCtx()
  play('tap')
}
