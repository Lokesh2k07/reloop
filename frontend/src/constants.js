export const CATEGORIES = [
  { id: 'organic', label: 'Organic', emoji: '🥬', color: 'bg-amber-100 text-amber-900 border-amber-400' },
  { id: 'plastic', label: 'Plastic', emoji: '🧴', color: 'bg-sky-100 text-sky-900 border-sky-400' },
  { id: 'paper', label: 'Paper', emoji: '📦', color: 'bg-orange-100 text-orange-900 border-orange-400' },
  { id: 'e-waste', label: 'E-Waste', emoji: '🔌', color: 'bg-purple-100 text-purple-900 border-purple-400' },
  { id: 'hazardous', label: 'Hazardous', emoji: '🔋', color: 'bg-rose-100 text-rose-900 border-rose-400' },
  { id: 'reusable', label: 'Reusable', emoji: '🫙', color: 'bg-teal-100 text-teal-900 border-teal-400' },
]

export const WEIGHT_PRESETS = [
  { id: 'handful', label: 'Handful', kg: 0.3, hint: '~0.3 kg' },
  { id: 'bag', label: 'Bag', kg: 2.0, hint: '~2 kg' },
  { id: 'sack', label: 'Sack', kg: 10.0, hint: '~10 kg' },
]

export const DEMO_SAMPLES = [
  { id: 'organic', label: 'Kitchen Scraps', emoji: '🥬', note: 'High confidence' },
  { id: 'plastic', label: 'PET Bottles', emoji: '🧴', note: 'High confidence' },
  { id: 'paper', label: 'Cardboard Box', emoji: '📦', note: 'High confidence' },
  { id: 'e-waste', label: 'Old Charger', emoji: '🔌', note: 'High confidence' },
  { id: 'hazardous', label: 'Used Batteries', emoji: '🔋', note: 'High confidence' },
  { id: 'reusable', label: 'Mixed Jars (Unclear)', emoji: '🫙', note: 'Low confidence test' },
]

export function getCategoryMeta(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[5]
}

export function makeDemoPhotoDataUrl(emoji, title) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
    <rect width="320" height="200" rx="16" fill="#F5EFE6"/>
    <text x="160" y="95" font-size="56" text-anchor="middle">${emoji}</text>
    <text x="160" y="145" font-family="sans-serif" font-size="16" font-weight="bold" fill="#292524" text-anchor="middle">${title}</text>
    <text x="160" y="170" font-family="sans-serif" font-size="12" fill="#78716C" text-anchor="middle">Demo Sample Photo</text>
  </svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function resizeImageToMax1024(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read image file'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file'))
      img.onload = () => {
        const MAX = 1024
        let { width, height } = img
        if (width > MAX || height > MAX) {
          if (width >= height) {
            height = Math.round((height * MAX) / width)
            width = MAX
          } else {
            width = Math.round((width * MAX) / height)
            height = MAX
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

const TOKEN_STORAGE_KEY = 'reloop_creator_tokens_v1'

export function getStoredCreatorTokens() {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveCreatorToken(token) {
  if (!token) return
  const existing = getStoredCreatorTokens()
  if (!existing.includes(token)) {
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify([token, ...existing]))
  }
}
