// ids là bản để xem khi ngoại tuyến. Chỉ guest và pending mới được gửi lên.
export interface SavedLocal {
  ids: string[]
  guest: string[]
  owner: string | null
  pending: [string, boolean][]
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter(v => typeof v === 'string'))] : []
}

export function parseSaved(value: unknown): SavedLocal {
  if (value && typeof value === 'object' && 'ids' in value) {
    const data = value as Partial<SavedLocal>
    return {
      ids: strings(data.ids),
      guest: strings(data.guest),
      owner: typeof data.owner === 'string' ? data.owner : null,
      pending: Array.isArray(data.pending) ? data.pending.filter(p =>
        Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'boolean') : []
    }
  }
  // Danh sách v1 chưa phân biệt trạm khách lưu và trạm đã đồng bộ.
  const ids = strings(value)
  return { ids, guest: ids, owner: null, pending: [] }
}

export function startSync(local: SavedLocal, uid: string): SavedLocal {
  const pending = new Map(local.owner === uid ? local.pending : [])
  for (const id of local.guest) pending.set(id, true)
  const ids = local.owner && local.owner !== uid ? local.guest : local.ids
  return { ids, guest: [], owner: uid, pending: [...pending] }
}

export function applyChanges(ids: string[], pending: SavedLocal['pending']): string[] {
  const result = new Set(ids)
  for (const [id, add] of pending) {
    if (add) result.add(id)
    else result.delete(id)
  }
  return [...result]
}

export function toggleLocal(local: SavedLocal, id: string, signedIn: boolean): SavedLocal {
  const add = !local.ids.includes(id)
  const ids = applyChanges(local.ids, [[id, add]])
  if (!signedIn) return { ...local, ids, guest: applyChanges(local.guest, [[id, add]]) }
  return { ...local, ids, pending: [...new Map(local.pending).set(id, add)] }
}
