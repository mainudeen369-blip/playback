export function roomJoinUrl(code: string) {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = ''
  url.searchParams.set('join', code.toUpperCase())
  return url.toString()
}

export function readJoinCodeFromUrl() {
  try {
    const code = new URLSearchParams(window.location.search).get('join')
    return code ? readRoomCode(code) : null
  } catch {
    return null
  }
}

export function readRoomCode(text: string) {
  const raw = String(text || '').trim()
  if (!raw) return ''
  const fromQuery = raw.match(/(?:\?|&|#|\/)join=([A-Za-z0-9]{4,6})/i) || raw.match(/\bjoin[=:\s]+([A-Za-z0-9]{4,6})\b/i)
  if (fromQuery) return fromQuery[1].toUpperCase()
  try {
    const url = new URL(raw)
    const fromUrl = url.searchParams.get('join')
    if (fromUrl) return fromUrl.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  } catch {
    /* not a full URL */
  }
  const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (compact.length >= 4 && compact.length <= 6 && raw.replace(/\s/g, '').length <= 8) return compact
  const tokens = raw.toUpperCase().match(/\b[A-HJ-NP-Z2-9]{4}\b/g)
  if (tokens?.length) return tokens[tokens.length - 1]
  return compact.slice(0, 6)
}

export function clearJoinCodeFromUrl() {
  try {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('join')) return
    url.searchParams.delete('join')
    const next = `${url.pathname}${url.search}${url.hash}`
    window.history.replaceState({}, '', next || '/')
  } catch {
    /* ignore */
  }
}

export async function shareRoomInvite(code: string) {
  const url = roomJoinUrl(code)
  const text = `Join my Playback room ${code}`
  if (typeof navigator.share === 'function') {
    await navigator.share({ title: 'Playback — join room', text, url })
    return 'shared' as const
  }
  await navigator.clipboard.writeText(url)
  return 'copied' as const
}

export async function copyRoomLink(code: string) {
  await navigator.clipboard.writeText(roomJoinUrl(code))
}
