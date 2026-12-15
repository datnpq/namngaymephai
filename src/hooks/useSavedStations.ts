import { useEffect, useRef, useState } from 'react'
import type { AuthUser } from '../firebase'
import { loadCloudSaved, saveCloudSaved } from '../firebase'
import { track } from '../analytics'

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

// Lưu trên máy; khi đăng nhập thì gộp với bản trên tài khoản (không ghi đè) và đồng bộ.
export function useSavedStations(user: AuthUser | null = null) {
  const [saved, setSaved] = useState(readSaved)
  const [temporary, setTemporary] = useState(false)
  const [syncError, setSyncError] = useState(false)
  const savedRef = useRef(saved)
  savedRef.current = saved
  const uid = user?.uid ?? null

  function persistLocal(next: Set<string>) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
  }

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    loadCloudSaved(uid)
      .then((cloud) => {
        if (cancelled) return
        const merged = new Set([...savedRef.current, ...cloud])
        setSaved(merged)
        persistLocal(merged)
        setSyncError(false)
        if (merged.size !== cloud.length) return saveCloudSaved(uid, [...merged])
      })
      .catch(() => !cancelled && setSyncError(true))
    return () => {
      cancelled = true
    }
  }, [uid])

  function toggleSaved(id: string) {
    const next = new Set(saved)
    const adding = !next.has(id)
    if (adding) next.add(id)
    else next.delete(id)
    setSaved(next)
    persistLocal(next)
    track(adding ? 'save_station' : 'unsave_station', { item_id: id })
    if (uid) {
      saveCloudSaved(uid, [...next]).then(() => setSyncError(false), () => setSyncError(true))
    }
  }

  return { saved, toggleSaved, temporary, syncError }
}
