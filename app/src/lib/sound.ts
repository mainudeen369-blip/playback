const MUTE_KEY = 'playback.soundMuted'
const TURN_VOICE_KEY = 'playback.turnVoiceOff'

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

export function isTurnVoiceOff() {
  try {
    return localStorage.getItem(TURN_VOICE_KEY) === '1'
  } catch {
    return false
  }
}

export function setTurnVoiceOff(next: boolean) {
  try {
    localStorage.setItem(TURN_VOICE_KEY, next ? '1' : '0')
  } catch {
    /* ignore */
  }
  if (next) stopSpeech()
}

export function stopSpeech() {
  pendingSpeech = null
  try {
    window.speechSynthesis?.cancel()
  } catch {
    /* speech is optional */
  }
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

function noiseBurst(dur: number, gainValue: number, delay = 0, filterFreq = 1800) {
  if (muted) return
  const audio = getCtx()
  if (!audio) return
  const now = audio.currentTime + delay
  const buffer = audio.createBuffer(1, Math.max(1, Math.floor(audio.sampleRate * dur)), audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
  const src = audio.createBufferSource()
  src.buffer = buffer
  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = filterFreq
  filter.Q.value = 0.8
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(audio.destination)
  src.start(now)
  src.stop(now + dur + 0.02)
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
  | 'dice'
  | 'hop'
  | 'six'
  | 'home'
  | 'capture'
  | 'climb'
  | 'slide'

let pendingSpeech: { text: string; lang: string } | null = null
let speechArmed = false

function pickVoice(lang: string) {
  const voices = window.speechSynthesis.getVoices()
  const prefixes = lang === 'ta' ? ['ta-in', 'ta'] : lang === 'hi' ? ['hi-in', 'hi'] : ['en-in', 'en-gb', 'en-us', 'en']
  const ranked = voices
    .map((voice) => {
      const code = voice.lang.toLowerCase()
      const name = voice.name.toLowerCase()
      let score = 0
      prefixes.forEach((prefix, index) => {
        if (code.startsWith(prefix)) score = Math.max(score, 80 - index * 12)
      })
      if (/heera|ravi|google|natural|neural|premium/.test(name)) score += 14
      if (voice.localService) score += 4
      if (/zira|female/.test(name)) score += 3
      if (/david|mark|robot/.test(name)) score -= 2
      return { voice, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
  return ranked[0]?.voice || voices.find((voice) => voice.default) || voices[0] || null
}

function speakCapture() {
  if (muted || typeof window === 'undefined' || !window.speechSynthesis) return
  try {
    window.speechSynthesis.cancel()
    const line = new SpeechSynthesisUtterance('Uh oh!')
    const voice = pickVoice('en')
    if (voice) line.voice = voice
    line.lang = voice?.lang || 'en-IN'
    line.rate = 0.86
    line.pitch = 1.28
    line.volume = 1
    window.speechSynthesis.speak(line)
  } catch {
    /* speech is optional */
  }
}

function speakNow(text: string, lang: string) {
  try {
    window.speechSynthesis.resume()
  } catch {
    /* some browsers pause speech until a gesture */
  }
  const line = new SpeechSynthesisUtterance(text)
  const voice = pickVoice(lang)
  if (voice) line.voice = voice
  line.lang = voice?.lang || (lang === 'ta' ? 'ta-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN')
  line.rate = 0.92
  line.pitch = 1.02
  line.volume = 1
  window.speechSynthesis.speak(line)
}

function utter(text: string, lang: string) {
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) {
    pendingSpeech = { text, lang }
    window.speechSynthesis.addEventListener(
      'voiceschanged',
      () => {
        if (pendingSpeech?.text === text && !muted && !isTurnVoiceOff()) utter(text, lang)
      },
      { once: true },
    )
    return
  }
  const busy = window.speechSynthesis.speaking || window.speechSynthesis.pending
  if (busy) window.speechSynthesis.cancel()
  window.setTimeout(() => {
    if (muted || isTurnVoiceOff() || pendingSpeech?.text !== text) return
    speakNow(text, lang)
  }, busy ? 90 : 20)
}

function armSpeechRetry() {
  if (speechArmed || typeof window === 'undefined') return
  speechArmed = true
  const retry = () => {
    if (!pendingSpeech || muted || isTurnVoiceOff()) return
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      pendingSpeech = null
      return
    }
    const next = pendingSpeech
    pendingSpeech = null
    try {
      utter(next.text, next.lang)
    } catch {
      /* speech is optional */
    }
  }
  window.addEventListener('pointerdown', retry)
  window.addEventListener('keydown', retry)
}

export function speak(text: string, lang = 'en') {
  if (muted || isTurnVoiceOff() || typeof window === 'undefined' || !window.speechSynthesis || !text) return
  pendingSpeech = { text, lang }
  armSpeechRetry()
  try {
    utter(text, lang)
    window.setTimeout(() => {
      if (pendingSpeech?.text === text && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
        pendingSpeech = null
      }
    }, 700)
  } catch {
    /* speech is optional */
  }
}

export function play(sfx: Sfx) {
  if (typeof window !== 'undefined') {
    ;(window as unknown as { __playbackSfx?: string }).__playbackSfx = sfx
  }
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
    case 'dice':
      noiseBurst(0.05, 0.07, 0, 1400 + Math.random() * 900)
      beep([
        { freq: 160 + Math.random() * 80, dur: 0.04, type: 'square', gain: 0.028 },
        { freq: 420 + Math.random() * 120, dur: 0.03, type: 'triangle', gain: 0.02, delay: 0.02 },
      ])
      break
    case 'hop':
      noiseBurst(0.045, 0.05, 0, 900)
      beep([{ freq: 540 + Math.random() * 80, dur: 0.05, type: 'triangle', gain: 0.04 }])
      break
    case 'six':
      beep([
        { freq: 523, dur: 0.08, type: 'triangle', gain: 0.08 },
        { freq: 659, dur: 0.08, type: 'triangle', gain: 0.08, delay: 0.08 },
        { freq: 784, dur: 0.14, type: 'triangle', gain: 0.09, delay: 0.16 },
      ])
      break
    case 'home':
      beep([
        { freq: 392, dur: 0.08, type: 'sine', gain: 0.06 },
        { freq: 523, dur: 0.1, type: 'sine', gain: 0.07, delay: 0.08 },
        { freq: 784, dur: 0.16, type: 'triangle', gain: 0.08, delay: 0.16 },
      ])
      break
    case 'climb':
      beep([
        { freq: 392, dur: 0.08, type: 'triangle', gain: 0.06 },
        { freq: 523, dur: 0.08, type: 'triangle', gain: 0.06, delay: 0.08 },
        { freq: 659, dur: 0.12, type: 'triangle', gain: 0.07, delay: 0.16 },
      ])
      break
    case 'slide':
      noiseBurst(0.22, 0.06, 0, 700)
      beep([
        { freq: 420, dur: 0.1, type: 'sine', gain: 0.05 },
        { freq: 260, dur: 0.16, type: 'sine', gain: 0.05, delay: 0.08 },
        { freq: 160, dur: 0.18, type: 'triangle', gain: 0.04, delay: 0.16 },
      ])
      break
    case 'capture':
      beep([
        { freq: 587, dur: 0.14, type: 'triangle', gain: 0.1 },
        { freq: 392, dur: 0.22, type: 'triangle', gain: 0.11, delay: 0.16 },
        { freq: 294, dur: 0.2, type: 'sine', gain: 0.07, delay: 0.36 },
      ])
      speakCapture()
      break
  }
}

/** Unlock audio on first user gesture (required by browsers). */
export function unlockAudio() {
  getCtx()
  try {
    window.speechSynthesis?.getVoices()
    window.speechSynthesis?.resume()
  } catch {
    /* speech is optional */
  }
  play('tap')
}
