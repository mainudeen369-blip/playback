import { useState } from 'react'
import { api } from '../api/client'

export function mediaUrl(url: string) {
  if (!url || url.startsWith('http') || url.startsWith('blob:') || url.startsWith('data:')) return url
  return `${api.base}${url}`
}

export default function ReactionMedia({
  url,
  mime,
  fallback = '😂',
  className = 'reaction-media',
  emojiClassName = 'reaction-emoji reaction-emoji-tray',
}: {
  url?: string
  mime?: string
  fallback?: string
  className?: string
  emojiClassName?: string
}) {
  const [failed, setFailed] = useState(!url)
  const src = url ? mediaUrl(url) : ''
  if (failed || !src) return <span className={emojiClassName}>{fallback}</span>
  if (mime?.startsWith('video/')) {
    return <video src={src} autoPlay muted playsInline loop={false} className={className} onError={() => setFailed(true)} />
  }
  return (
    <img
      src={src}
      alt=""
      className={className}
      onError={() => setFailed(true)}
      onLoad={(event) => {
        const img = event.currentTarget
        if (img.naturalWidth < 8 || img.naturalHeight < 8) setFailed(true)
      }}
    />
  )
}
