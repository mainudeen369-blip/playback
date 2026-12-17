import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

process.env.JSON_DB_PATH = path.join(os.tmpdir(), `pb-react-${Date.now()}.json`)

const { addReactionClip, publicReactionPack, removeReactionClip, reactionFile } = await import('../src/_reactions.js')

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

function check(name, ok, detail = '') {
  if (!ok) {
    console.error(`FAIL ${name} ${detail}`)
    process.exit(1)
  }
  console.log(`PASS ${name}`)
}

const bad = addReactionClip({ lang: 'xx', action: 'ludo.cut', mime: 'image/png', buffer: png, originalName: 'x.png' })
check('rejects unknown language', Boolean(bad.error))

const added = addReactionClip({
  lang: 'en',
  action: 'ludo.cut',
  mime: 'image/png',
  buffer: png,
  originalName: 'bean.png',
})
check('stores an English cut clip', Boolean(added.clip?.id), JSON.stringify(added))

const pack = publicReactionPack('en')
check('English pack is Mr. Bean', pack.actor.includes('Bean'))
check('cut clip appears in the public pack', pack.clips['ludo.cut']?.some((c) => c.id === added.clip.id))

const ta = publicReactionPack('ta')
check('Tamil falls back to English until a Tamil clip exists', ta.clips['ludo.cut']?.some((c) => c.id === added.clip.id))
check('Tamil pack names Vadivelu', ta.actor.includes('Vadivelu'))

const file = reactionFile(added.clip.id)
check('media file exists on disk', Boolean(file?.filePath && fs.existsSync(file.filePath)))
fs.unlinkSync(file.filePath)
const restored = reactionFile(added.clip.id)
check('clip bytes survive a missing media file', Boolean(restored?.filePath && fs.existsSync(restored.filePath)))

const gone = removeReactionClip(added.clip.id)
check('deletes the clip', gone.ok === true)
check('file is removed', !reactionFile(added.clip.id))

console.log('\nReaction storage passed')
