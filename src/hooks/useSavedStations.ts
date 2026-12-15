import { useState } from 'react'

const STORAGE_KEY = 'nnmp.savedStations.v1'

function readSaved(): Set<string> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (Array.isArray(ids)) return new Set(ids.filter((id) => typeof id === 'string'))
  } catch {
    // Trình duyệt có thể chặn bộ nhớ trong chế độ riêng tư.
  }
  return new Set()
}

export function useSavedStations() {
  const [saved, setSaved] = useState(readSaved)
  const [temporary, setTemporary] = useState(false)

  function toggleSaved(id: string) {
    const next = new Set(saved)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSaved(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
  }

  return { saved, toggleSaved, temporary }
}
