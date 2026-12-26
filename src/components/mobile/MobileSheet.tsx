import { tr } from '../../i18n'
import { useCallback, useEffect, useRef } from 'react'
import { ChevronDown, ChevronUp, ChevronsUp, ChevronsDown } from 'lucide-react'
import type { ReactNode } from 'react'

export type SheetSnap = 'peek' | 'half' | 'full'

const SNAP_ORDER: SheetSnap[] = ['peek', 'half', 'full']
// Đo theo khung ứng dụng, kể cả lúc thanh địa chỉ di động đổi kích thước.
function snapHeights(el: HTMLDivElement | null): Record<SheetSnap, number> {
  const h = el?.parentElement?.clientHeight || window.innerHeight
  const full = Math.max(100, h - 62)
  const peek = Math.max(72, (el?.firstElementChild?.clientHeight ?? 0) + 4)
  const half = Math.min(316, Math.round(h * .4))
  return { peek, half: Math.min(full, Math.max(peek + 32, half)), full }
}

interface MobileSheetProps {
  snap: SheetSnap
  onSnapChange: (snap: SheetSnap) => void
  header?: ReactNode
  headerAction?: ReactNode
  children: ReactNode
}

// Đổi chiều cao thật để cuộn tới mục cuối ở mọi nấc.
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

  const frame = useRef(0)

  // Khi đang kéo chỉ đổi chiều cao của chính bảng. Biến --sheet-height nằm trên gốc .m-app,
  // đổi nó mỗi lần di ngón tay bắt WebKit tính lại kiểu cho cả ứng dụng (giật trên iPhone).
  // Thả tay mới ghi biến đó một lần để nút bản đồ dời theo.
  const applyVisible = useCallback((visible: number, animate: boolean, live = false) => {
    const el = sheetRef.current
    if (!el) return
    el.style.transition = animate ? '' : 'none'
    if (live) {
      el.style.height = visible + 'px'
      return
    }
    el.style.height = ''
    el.parentElement?.style.setProperty('--sheet-height', visible + 'px')
  }, [])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  useEffect(() => {
    const el = sheetRef.current
    if (!el) return
    applyVisible(snapHeights(el)[snap], true)
    const observer = new ResizeObserver(() => {
      if (!drag.current) applyVisible(snapHeights(el)[snap], true)
    })
    if (el.parentElement) observer.observe(el.parentElement)
    if (el.firstElementChild) observer.observe(el.firstElementChild)
    return () => observer.disconnect()
  }, [snap, applyVisible])

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return
    const el = sheetRef.current
    drag.current = {
      startY: e.clientY,
      startVisible: el?.offsetHeight ?? snapHeights(el)[snap],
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
    const heights = snapHeights(sheetRef.current)
    const visible = Math.min(
      Math.max(drag.current.startVisible + delta, heights.peek * 0.6),
      heights.full
    )
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => applyVisible(visible, false, true))
  }

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    cancelAnimationFrame(frame.current)
    const delta = drag.current.startY - e.clientY
    const visible = drag.current.startVisible + delta
    drag.current = null
    const heights = snapHeights(sheetRef.current)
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
    <div className="m-sheet" data-snap={snap} ref={sheetRef}>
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
            {tr(headerAction)}
            {snap !== 'peek' && <button
              type="button"
              className="m-sheet__toggle"
              aria-label={tr(snap === 'full' ? 'Xem cùng bản đồ' : 'Mở rộng bảng')}
              onClick={() => onSnapChange(snap === 'full' ? 'half' : 'full')}
            >
              {snap === 'full' ? <ChevronsDown size={19} /> : <ChevronsUp size={19} />}
            </button>}
            <button
              type="button"
              className="m-sheet__toggle"
              onClick={toggleSnap}
              aria-label={tr(snap === 'peek' ? 'Mở bảng thông tin' : 'Thu gọn để xem bản đồ')}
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
      <div className="m-sheet__body" inert={snap === 'peek'}>{children}</div>
    </div>
  )
}
