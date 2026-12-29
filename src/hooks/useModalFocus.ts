import { useEffect, useRef } from 'react'

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]'

/**
 * Cho hộp thoại dựng bằng div (role="dialog"): đưa con trỏ vào hộp khi mở, giữ phím Tab bên trong,
 * và trả con trỏ về nút đã mở hộp khi đóng. Hộp dùng <dialog> đã có sẵn những thứ này.
 */
export function useModalFocus<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    // Đưa vào cả hộp chứ không vào ô nhập, để điện thoại không tự bật bàn phím.
    el.tabIndex = -1
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      // Có hộp khác mở chồng lên thì hộp đó giữ phím Tab.
      if (e.key !== 'Tab' || !el.contains(document.activeElement)) return
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.offsetParent !== null)
      if (!items.length) return e.preventDefault()
      const first = items[0]
      const last = items[items.length - 1]
      const at = document.activeElement
      if (e.shiftKey ? at === first || at === el : at === last) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [])
  return ref
}
