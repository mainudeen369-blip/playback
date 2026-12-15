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
    return code ? code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : null
  } catch {
    return null
  }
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
