import { tr } from '../i18n'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BadgeCheck, Sparkles, Users } from 'lucide-react'
import type { Station } from '../types'
import type { Current } from '../community/rules'
import { formatCommunityFact, POINTS } from '../community/rules'

const KW_PRESETS = [7, 11, 22, 30, 60, 120, 150]

interface CommunityReportProps {
  station: Station
  signedIn: boolean
  loginEnabled: boolean
  /** Mở sẵn form (đi từ "Báo trạm mới" sang trạm đã có). */
  startOpen?: boolean
  onSignIn: () => void
  onReport: (pillars: number, maxKw: number, current: Current) => Promise<unknown>
}

// Khối "Cộng đồng" trong chi tiết trạm: xem số trụ & kW do mọi người báo, và góp thêm.
export function CommunityReport({ station, signedIn, loginEnabled, startOpen = false, onSignIn, onReport }: CommunityReportProps) {
  const fact = station.community
  const [open, setOpen] = useState(startOpen)
  const boxRef = useRef<HTMLElement>(null)
  const [pillars, setPillars] = useState(fact?.pillars ?? 1)
  const [maxKw, setMaxKw] = useState<string>(String(fact?.maxKw ?? ''))
  const [current, setCurrent] = useState<Current>(fact?.current ?? 'AC')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setOpen(startOpen)
    setError(null)
    setPillars(station.community?.pillars ?? 1)
    setMaxKw(String(station.community?.maxKw ?? ''))
    setCurrent(station.community?.current ?? 'AC')
  }, [station.id, station.community, startOpen])

  useEffect(() => {
    if (startOpen) boxRef.current?.scrollIntoView({ block: 'center' })
  }, [startOpen])

  if (!loginEnabled && !fact) return null

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onReport(pillars, Number(maxKw), current)
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chưa gửi được, thử lại sau.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section ref={boxRef} className="community-box" aria-label={tr("Thông tin từ cộng đồng")}>
      <header className="community-box__head">
        <Users size={15} strokeWidth={2.3} aria-hidden="true" />
        <h3>{tr("Cộng đồng Nằm Ngay Mé Phải")}</h3>
      </header>

      {fact ? (
        <p className="community-box__fact">
          <strong>{tr(formatCommunityFact(fact))}</strong>
          <span className={`community-chip ${fact.confirmed ? 'community-chip--ok' : ''}`}>
            {fact.confirmed ? <><BadgeCheck size={12} aria-hidden="true" /> {tr("Đã xác nhận")}</> : tr('Chưa xác nhận')}
          </span>
        </p>
      ) : (
        <p className="community-box__empty">{tr("Trạm này chưa có ai báo số trụ & kW. Làm người mở đường đi!")}</p>
      )}

      {!loginEnabled ? null : !signedIn ? (
        <button type="button" className="community-cta" onClick={onSignIn}>
          <Sparkles size={15} aria-hidden="true" /> {tr("Đăng nhập để góp & tích điểm")}
        </button>
      ) : !open ? (
        <button type="button" className="community-cta" onClick={() => setOpen(true)}>
          <Sparkles size={15} aria-hidden="true" />
          {tr(fact ? 'Xác nhận hoặc sửa' : 'Báo số trụ & kW')}{!fact && <> · +{POINTS.report} {tr("điểm")}</>}
        </button>
      ) : (
        <form className="community-form" onSubmit={submit}>
          <div className="community-form__row" role="group" aria-labelledby="cm-pillars">
            <span id="cm-pillars">{tr("Số trụ")}</span>
            <span className="community-stepper">
              <button type="button" aria-label={tr("Bớt một trụ")} onClick={() => setPillars((p) => Math.max(1, p - 1))}>−</button>
              <output aria-live="polite" key={pillars}>{pillars}</output>
              <button type="button" aria-label={tr("Thêm một trụ")} onClick={() => setPillars((p) => Math.min(50, p + 1))}>+</button>
            </span>
          </div>

          <fieldset className="community-form__row">
            <legend>{tr("Công suất lớn nhất")}</legend>
            <div className="community-presets">
              {KW_PRESETS.map((kw) => (
                <button
                  type="button"
                  key={kw}
                  aria-pressed={Number(maxKw) === kw}
                  onClick={() => {
                    setMaxKw(String(kw))
                    setCurrent(kw >= 30 ? 'DC' : 'AC')
                  }}
                >
                  {kw}
                </button>
              ))}
              <input
                type="number"
                inputMode="decimal"
                min={3}
                max={400}
                step="any"
                placeholder={tr("kW khác")}
                aria-label={tr("Công suất kW")}
                value={maxKw}
                onChange={(e) => setMaxKw(e.target.value)}
              />
            </div>
          </fieldset>

          <fieldset className="community-form__row">
            <legend>{tr("Loại dòng")}</legend>
            <div className="community-presets">
              {(['AC', 'DC', 'AC+DC'] as Current[]).map((c) => (
                <button type="button" key={c} aria-pressed={current === c} onClick={() => setCurrent(c)}>
                  {tr(c === 'AC+DC' ? 'Cả hai' : c)}
                </button>
              ))}
            </div>
          </fieldset>

          {error && <p className="community-form__error" role="alert">{tr(error)}</p>}
          <div className="community-form__actions">
            <button type="button" onClick={() => setOpen(false)}>{tr("Hủy")}</button>
            <button type="submit" className="community-cta" disabled={busy || !maxKw}>
              {tr(busy ? 'Đang gửi…' : 'Gửi báo cáo')}
            </button>
          </div>
          <p className="community-form__hint">
            +{POINTS.report} {tr("điểm khi gửi, thêm +")}{POINTS.confirmed} {tr("khi có người báo trùng khớp.")}
          </p>
        </form>
      )}
    </section>
  )
}
