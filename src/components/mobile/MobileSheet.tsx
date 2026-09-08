import { useCallback, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

export type SheetSnap = 'peek' | 'half' | 'full'

const PEEK_PX = 128

function snapHeights(): Record<SheetSnap, number> {
  const h = window.innerHeight
  return { peek: PEEK_PX, half: Math.round(h * 0.5), full: Math.round(h * 0.92) }
}

interface MobileSheetProps {
  snap: SheetSnap
  onSnapChange: (snap: SheetSnap) => void
  header?: ReactNode
  children: ReactNode
}

/**
 * Bottom sheet 3 nấc kéo bằng ngón tay. Sheet cao cố định 92dvh, trượt bằng
 * translateY; kéo ở vùng handle/header, nội dung bên dưới scroll tự nhiên.
 */
export function MobileSheet({ snap, onSnapChange, header, children }: MobileSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ startY: number; startVisible: number; moved: boolean } | null>(null)

  const applyVisible = useCallback((visible: number, animate: boolean) => {
    const el = sheetRef.current
    if (!el) return
    const full = snapHeights().full
    el.style.transition = animate ? '' : 'none'
    el.style.transform = `translateY(${Math.max(full - visible, 0)}px)`
  }, [])

  useEffect(() => {
    applyVisible(snapHeights()[snap], true)
  }, [snap, applyVisible])

  useEffect(() => {
    const onResize = () => applyVisible(snapHeights()[snap], false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [snap, applyVisible])

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { startY: e.clientY, startVisible: snapHeights()[snap], moved: false }
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    const delta = drag.current.startY - e.clientY
    if (Math.abs(delta) > 4) drag.current.moved = true
    const heights = snapHeights()
    const visible = Math.min(
      Math.max(drag.current.startVisible + delta, heights.peek * 0.6),
      heights.full
    )
    applyVisible(visible, false)
  }

  const endDrag = (e: React.PointerEvent) => {
    if (!drag.current) return
    const delta = drag.current.startY - e.clientY
    const visible = drag.current.startVisible + delta
    drag.current = null
    const heights = snapHeights()
    const nearest = (Object.entries(heights) as [SheetSnap, number][]).reduce((best, cur) =>
      Math.abs(cur[1] - visible) < Math.abs(best[1] - visible) ? cur : best
    )[0]
    if (nearest === snap) applyVisible(heights[snap], true)
    else onSnapChange(nearest)
  }

  return (
    <div className="m-sheet" ref={sheetRef}>
      <div
        className="m-sheet__grip"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={() => {
          if (snap === 'peek') onSnapChange('half')
        }}
      >
        <span className="m-sheet__handle" />
        {header}
      </div>
      <div className="m-sheet__body">{children}</div>
    </div>
  )
}
