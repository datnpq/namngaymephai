import { useCallback, useEffect, useRef } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { ReactNode } from 'react'

export type SheetSnap = 'peek' | 'half' | 'full'

const SNAP_ORDER: SheetSnap[] = ['peek', 'half', 'full']
const PEEK_PX = 78

function snapHeights(fullHeight?: number): Record<SheetSnap, number> {
  const h = window.innerHeight
  const full = fullHeight && fullHeight > 0 ? fullHeight : Math.round(h * 0.92)
  return { peek: PEEK_PX, half: Math.min(316, Math.round(h * 0.40)), full }
}

interface MobileSheetProps {
  snap: SheetSnap
  onSnapChange: (snap: SheetSnap) => void
  header?: ReactNode
  headerAction?: ReactNode
  children: ReactNode
}

/**
 * Bottom sheet 3 nấc kéo bằng ngón tay. Sheet cao cố định 92dvh, trượt bằng
 * translateY; kéo ở vùng handle/header, nội dung bên dưới scroll tự nhiên.
 */
export function MobileSheet({
  snap,
  onSnapChange,
  header,
  headerAction,
  children
}: MobileSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ startY: number; startVisible: number; moved: boolean } | null>(null)
  const wasMovedRef = useRef(false)

  const applyVisible = useCallback((visible: number, animate: boolean) => {
    const el = sheetRef.current
    if (!el) return
    const full = snapHeights(el.offsetHeight).full
    el.style.transition = animate ? '' : 'none'
    el.style.transform = `translateY(${Math.max(full - visible, 0)}px)`
  }, [])

  useEffect(() => {
    const el = sheetRef.current
    applyVisible(snapHeights(el?.offsetHeight)[snap], true)
  }, [snap, applyVisible])

  useEffect(() => {
    const onResize = () => {
      const el = sheetRef.current
      applyVisible(snapHeights(el?.offsetHeight)[snap], false)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [snap, applyVisible])

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return
    const el = sheetRef.current
    drag.current = {
      startY: e.clientY,
      startVisible: snapHeights(el?.offsetHeight)[snap],
      moved: false
    }
    wasMovedRef.current = false
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const delta = drag.current.startY - e.clientY
    if (Math.abs(delta) > 4) {
      drag.current.moved = true
      wasMovedRef.current = true
    }
    const heights = snapHeights(sheetRef.current?.offsetHeight)
    const visible = Math.min(
      Math.max(drag.current.startVisible + delta, heights.peek * 0.6),
      heights.full
    )
    applyVisible(visible, false)
  }

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const delta = drag.current.startY - e.clientY
    const visible = drag.current.startVisible + delta
    drag.current = null
    const heights = snapHeights(sheetRef.current?.offsetHeight)
    let target = (Object.entries(heights) as [SheetSnap, number][]).reduce((best, cur) =>
      Math.abs(cur[1] - visible) < Math.abs(best[1] - visible) ? cur : best
    )[0]

    // Vuốt nhanh vượt ngưỡng 48px: chuyển nấc theo hướng vuốt
    if (target === snap && Math.abs(delta) > 48) {
      const idx = SNAP_ORDER.indexOf(snap)
      const nextIdx = delta > 0 ? Math.min(idx + 1, SNAP_ORDER.length - 1) : Math.max(idx - 1, 0)
      target = SNAP_ORDER[nextIdx]
    }

    if (target === snap) applyVisible(heights[snap], true)
    else onSnapChange(target)
  }

  const toggleSnap = () => {
    onSnapChange(snap === 'peek' ? 'half' : 'peek')
  }

  return (
    <div className="m-sheet" ref={sheetRef}>
      <div
        className="m-sheet__grip"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button, a')) return
          if (wasMovedRef.current) {
            wasMovedRef.current = false
            return
          }
          toggleSnap()
        }}
      >
        <span className="m-sheet__handle" />
        <div className="m-sheet__header-row">
          <div className="m-sheet__header-main">{header}</div>
          <div className="m-sheet__header-actions">
            {headerAction}
            <button
              type="button"
              className="m-sheet__toggle"
              onClick={toggleSnap}
              aria-label={snap === 'peek' ? 'Mở danh sách trạm' : 'Thu gọn để xem bản đồ'}
            >
              {snap === 'peek' ? (
                <ChevronUp size={16} strokeWidth={2.3} aria-hidden="true" />
              ) : (
                <ChevronDown size={16} strokeWidth={2.3} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
      <div className="m-sheet__body">{children}</div>
    </div>
  )
}
