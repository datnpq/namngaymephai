import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Search, Smartphone, X } from 'lucide-react'
import { CHARGING_APPS, appStoreLinks } from '../utils/chargingApps'
import { getBrandMeta, VETC_LOGO } from '../utils/brands'
import { isVetcPartner } from '../utils/networks'
import { normalizeText } from '../utils/text'
import { nativePlatform } from '../platform'
import { track } from '../analytics'

interface ChargingAppsModalProps {
  brandCounts: Record<string, number>
  onFilterBrand?: (brand: string) => void
  onClose: () => void
}

type AppTab = 'all' | 'vetc' | 'bike'

export function ChargingAppsModal({
  brandCounts,
  onFilterBrand,
  onClose
}: ChargingAppsModalProps) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<AppTab>('all')
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const filtered = useMemo(() => {
    const q = normalizeText(query.trim())
    return CHARGING_APPS.filter((app) => {
      if (tab === 'vetc' && !app.roaming && !isVetcPartner(app.brand)) return false
      if (tab === 'bike' && app.vehicle !== 'bike' && app.vehicle !== 'all') return false
      if (q) {
        const hay = normalizeText(`${app.name} ${app.brand} ${app.note ?? ''}`)
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [query, tab])

  return (
    <div
      className="cm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apps-title"
      onClick={onClose}
    >
      <div className="cm-modal apps-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cm-close" aria-label="Đóng" onClick={onClose}>
          <X size={18} />
        </button>

        <div className="vp-head">
          <p className="cm-kicker">
            <Smartphone size={12} aria-hidden="true" /> Ứng dụng sạc
          </p>
          <h2 id="apps-title">Danh mục ứng dụng sạc tại Việt Nam</h2>
          <p>
            Liên kết tải chính thức trên cửa hàng ứng dụng cho {CHARGING_APPS.length} ứng dụng sạc ô tô và xe máy điện.
          </p>
        </div>

        <div className="apps-controls">
          <div className="search-field">
            <Search className="search-field__icon" size={15} strokeWidth={2.2} aria-hidden="true" />
            <input
              type="text"
              className="search-field__input"
              placeholder="Tìm tên ứng dụng hoặc hãng sạc…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Tìm ứng dụng sạc"
            />
            {query && (
              <button
                type="button"
                className="search-field__clear"
                onClick={() => setQuery('')}
                aria-label="Xóa từ khóa"
              >
                <X size={13} strokeWidth={2.4} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="apps-tabs" role="tablist" aria-label="Lọc ứng dụng sạc">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'all'}
              className={`apps-tab ${tab === 'all' ? 'apps-tab--active' : ''}`}
              onClick={() => setTab('all')}
            >
              Tất cả ({CHARGING_APPS.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'vetc'}
              className={`apps-tab ${tab === 'vetc' ? 'apps-tab--active' : ''}`}
              onClick={() => setTab('vetc')}
            >
              <img className="vetc-logo" src={VETC_LOGO} alt="" /> Đối tác VETC
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'bike'}
              className={`apps-tab ${tab === 'bike' ? 'apps-tab--active' : ''}`}
              onClick={() => setTab('bike')}
            >
              Xe máy điện
            </button>
          </div>
        </div>

        <div className="vp-body apps-list">
          {filtered.length === 0 ? (
            <p className="apps-empty">Không thấy ứng dụng nào khớp với “{query}”.</p>
          ) : (
            filtered.map((app) => {
              const meta = getBrandMeta(app.brand)
              const count = brandCounts[app.brand] ?? 0
              const links = appStoreLinks(app, nativePlatform, ua)
              return (
                <div className="apps-row" key={app.id}>
                  <img
                    className="apps-row__logo"
                    src={meta.logo}
                    alt=""
                    aria-hidden="true"
                  />
                  <div className="apps-row__info">
                    <div className="apps-row__head">
                      <strong>{app.name}</strong>
                      {app.brand !== app.name && (
                        <span className="apps-row__brand">{app.brand}</span>
                      )}
                      {app.roaming && (
                        <span className="badge badge--active">Liên mạng</span>
                      )}
                      {!app.roaming && isVetcPartner(app.brand) && (
                        <span className="badge badge--neutral"><img className="vetc-logo" src={VETC_LOGO} alt="" /> VETC</span>
                      )}
                    </div>
                    {app.note && <p className="apps-row__note">{app.note}</p>}
                    <div className="apps-row__actions">
                      {links.map((l) => (
                        <a
                          key={l.store}
                          className="apps-store-btn"
                          href={l.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track('click_outbound', { item_id: app.id })}
                        >
                          <span>{l.label}</span>
                          <ExternalLink size={11} strokeWidth={2.3} aria-hidden="true" />
                        </a>
                      ))}
                      {count > 0 && onFilterBrand && (
                        <button
                          type="button"
                          className="apps-filter-btn"
                          onClick={() => {
                            onFilterBrand(app.brand)
                            onClose()
                          }}
                        >
                          Xem {count.toLocaleString('vi-VN')} trạm
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
