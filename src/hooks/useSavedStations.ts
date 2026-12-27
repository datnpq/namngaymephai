import { useEffect, useRef, useState } from 'react'
import type { AuthUser } from '../firebase'
import { savedStationStore } from '../firebase'
import { track } from '../analytics'
import { applyChanges, parseSaved, startSync, toggleLocal, type SavedLocal } from '../utils/savedStations'

const STORAGE_KEY = 'nnmp.savedStations.v2'

function readSaved() {
  try {
    return parseSaved(JSON.parse(localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem('nnmp.savedStations.v1') ?? '[]'))
  } catch {
    return parseSaved([])
  }
}

export function useSavedStations(user: AuthUser | null = null) {
  const [initial] = useState(readSaved)
  const local = useRef(initial)
  const [saved, setSaved] = useState(() => new Set(initial.ids))
  const [temporary, setTemporary] = useState(false)
  const [syncError, setSyncError] = useState(false)
  const send = useRef<((ids: string[], add: boolean) => void) | null>(null)
  const uid = user?.uid ?? null

  function persist(next: SavedLocal) {
    if (local.current.ids !== next.ids) setSaved(new Set(next.ids))
    local.current = next
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
  }

  useEffect(() => {
    setSyncError(false)
    if (!uid) return
    persist(startSync(local.current, uid))
    let stopped = false
    let unsubscribe: (() => void) | undefined
    const writing = new Map<string, symbol>()
    const failed = () => { if (!stopped) setSyncError(true) }

    savedStationStore(uid).then(store => {
      if (stopped) return
      const write = (ids: string[], add: boolean) => {
        if (!ids.length) return
        // Một lần bấm mới hơn phải thắng phản hồi của lần bấm trước.
        const token = Symbol()
        for (const id of ids) writing.set(id, token)
        store.change(ids, add).then(() => {
          if (stopped) return
          const pending = new Map(local.current.pending)
          for (const id of ids) {
            if (writing.get(id) !== token) continue
            writing.delete(id)
            pending.delete(id)
          }
          persist({ ...local.current, pending: [...pending] })
        }, failed)
      }
      send.current = write
      let first = true
      unsubscribe = store.watch(cloud => {
        if (stopped) return
        const current = local.current
        const remote = new Set(cloud)
        // Không phát lại thao tác đã được máy chủ ghi nhận trước khi đóng trang.
        const pending = current.pending.filter(([id, add]) => writing.has(id) || remote.has(id) !== add)
        const ids = applyChanges(cloud, pending)
        persist({ ...current, ids, pending })
        if (first) {
          first = false
          const unsent = pending.filter(([id]) => !writing.has(id))
          for (const add of [true, false]) {
            write(unsent.filter(([, value]) => value === add).map(([id]) => id), add)
          }
        }
        if (!pending.length) setSyncError(false)
      }, failed)
    }).catch(failed)
    return () => {
      stopped = true
      send.current = null
      unsubscribe?.()
    }
  }, [uid])

  function toggleSaved(id: string) {
    const next = toggleLocal(local.current, id, !!uid)
    const adding = next.ids.includes(id)
    persist(next)
    track(adding ? 'save_station' : 'unsave_station', { item_id: id })
    if (uid) send.current?.([id], adding)
  }

  return { saved, toggleSaved, temporary, syncError }
}
