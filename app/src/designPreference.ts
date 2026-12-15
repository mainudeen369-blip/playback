export type DesignId = 'design1' | 'design2'

const STORAGE_KEY = 'playback.design'

export function loadDesign(): DesignId {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (value === 'design1' || value === 'design2') return value
  } catch {
    /* ignore */
  }
  return 'design1'
}

export function saveDesign(id: DesignId) {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    /* ignore */
  }
}
