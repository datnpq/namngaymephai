// Nút Back của Android: đóng lớp đang mở trên cùng trước, hết lớp mới rời app.
import { useEffect, useRef } from 'react'
import { isNative } from '../platform.ts'
import type { AppLink } from './links.ts'
import { onAppLink } from './bridge.ts'

interface BackEntry {
  run: () => void
}

// Lớp mở sau nằm cuối mảng và được đóng trước.
const stack: BackEntry[] = []

/** Khi `active`, nút Back gọi `onBack` (ví dụ đóng chi tiết trạm). Trên web không làm gì. */
export function useBackHandler(active: boolean, onBack: () => void): void {
  const latest = useRef(onBack)
  latest.current = onBack
  useEffect(() => {
    if (!isNative || !active) return
    const entry: BackEntry = { run: () => latest.current() }
    stack.push(entry)
    return () => {
      const i = stack.indexOf(entry)
      if (i >= 0) stack.splice(i, 1)
    }
  }, [active])
}

/** Trả về false khi không còn gì để đóng: lúc đó app được phép thoát. */
export function handleBack(): boolean {
  // Hộp thoại lồng nhau: đóng cái trong cùng (mở sau) trước.
  const open = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
  const dialog = open.length ? open[open.length - 1] : null
  if (dialog) {
    dialog.close()
    return true
  }
  const top = stack[stack.length - 1]
  if (!top) return false
  top.run()
  return true
}

/** Nhận link mở app (https://namngaymephai.com/app/?station=...). Trên web không làm gì. */
export function useAppLinks(onLink: (link: AppLink) => void): void {
  const latest = useRef(onLink)
  latest.current = onLink
  useEffect(() => {
    if (!isNative) return
    return onAppLink((link) => latest.current(link))
  }, [])
}
