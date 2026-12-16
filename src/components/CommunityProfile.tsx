import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { Award, Car, Crown, LogOut, Pencil, Trophy, X } from 'lucide-react'
import type { AuthUser } from '../firebase'
import { LEVELS, POINTS, formatCommunityFact } from '../community/rules'
import { useCountUp } from '../hooks/useCountUp'
import { fetchLeaderboard, type Leader, type MyReport, type Profile, type ProfilePatch, type VehicleStats } from '../community/api'
import type { VehicleOption } from '../community/vehicles'

interface CommunityProfileProps {
  user: AuthUser
  profile: Profile | null
  reports: MyReport[]
  stationName: (id: string) => string | null
  vehicle: VehicleOption | null
  onSaveProfile: (patch: ProfilePatch) => Promise<Profile>
  onPickVehicle: () => void
  onOpenStation: (id: string) => void
  onSignOut: () => void
  onClose: () => void
}

// Hồ sơ thành viên Nằm Ngay Mé Phải Community: cấp bậc, huy hiệu, đóng góp và bảng xếp hạng.
export function CommunityProfile(props: CommunityProfileProps) {
  const { user, profile, reports, stationName, vehicle, onSaveProfile, onPickVehicle, onOpenStation, onSignOut, onClose } = props
  const [tab, setTab] = useState<'me' | 'top'>('me')
  const [leaders, setLeaders] = useState<Leader[] | null>(null)
  const [vehicleStats, setVehicleStats] = useState<VehicleStats | null>(null)
  const [leaderError, setLeaderError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState(profile?.nickname ?? '')
  const [nickError, setNickError] = useState<string | null>(null)

  useEffect(() => {
    if (tab !== 'top' || leaders) return
    fetchLeaderboard().then((res) => {
      setLeaders(res.leaders)
      setVehicleStats(res.vehicles)
    }, (err: Error) => setLeaderError(err.message))
  }, [tab, leaders])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function saveNickname(event: FormEvent) {
    event.preventDefault()
    setNickError(null)
    try {
      await onSaveProfile({ nickname })
      setEditing(false)
      setLeaders(null)
    } catch (err) {
      setNickError(err instanceof Error ? err.message : 'Chưa đổi được tên')
    }
  }

  const levelIndex = profile ? LEVELS.findIndex((l) => l.name === profile.level) : 0
  const shownPoints = useCountUp(profile?.points ?? 0, 900)
  const toNext = profile?.nextLevel ? profile.nextLevel.min - profile.points : 0

  return (
    <div className="cm-backdrop" role="dialog" aria-modal="true" aria-labelledby="cm-title" onClick={onClose}>
      <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cm-close" aria-label="Đóng hồ sơ" onClick={onClose}>
          <X size={18} />
        </button>

        <div className="cm-hero" data-level={levelIndex}>
          {user.photoUrl ? (
            <img className="cm-avatar" src={user.photoUrl} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className="cm-avatar cm-avatar--empty" aria-hidden="true">⚡</span>
          )}
          <p className="cm-kicker">Nằm Ngay Mé Phải Community</p>
          {editing ? (
            <form className="cm-nick-form" onSubmit={saveNickname}>
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={24}
                aria-label="Tên hiển thị"
                autoFocus
              />
              <button type="submit">Lưu</button>
              {nickError && <span role="alert">{nickError}</span>}
            </form>
          ) : (
            <h2 id="cm-title" className="cm-name">
              {profile?.nickname ?? 'Thành viên mới'}
              <button
                type="button"
                className="cm-edit"
                aria-label="Đổi tên hiển thị"
                onClick={() => {
                  setNickname(profile?.nickname ?? '')
                  setEditing(true)
                }}
              >
                <Pencil size={13} />
              </button>
            </h2>
          )}
          <p className="cm-level">
            {levelIndex === LEVELS.length - 1 ? <Crown size={16} aria-hidden="true" /> : <Award size={16} aria-hidden="true" />}
            {profile?.level ?? 'Lính mới'}
          </p>
          <div className="cm-points">
            <strong>{shownPoints}</strong> điểm
          </div>
          <div className="cm-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={Math.round((profile?.progress ?? 0) * 100)}>
            <span style={{ width: `${Math.round((profile?.progress ?? 0) * 100)}%` }} />
          </div>
          <p className="cm-next">
            {profile?.nextLevel
              ? `Còn ${toNext} điểm nữa lên ${profile.nextLevel.name}`
              : 'Bạn là Trùm sò rồi đó!'}
          </p>
        </div>

        <div className="cm-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'me'} onClick={() => setTab('me')}>Của tôi</button>
          <button role="tab" aria-selected={tab === 'top'} onClick={() => setTab('top')}>
            <Trophy size={14} aria-hidden="true" /> Bảng xếp hạng
          </button>
        </div>

        {tab === 'me' ? (
          <div className="cm-body">
            <h3>Xe của tôi</h3>
            <button type="button" className="cm-vehicle" onClick={onPickVehicle}>
              <Car size={18} aria-hidden="true" />
              <span>
                <strong>{vehicle?.label ?? 'Chưa khai báo xe'}</strong>
                <small>
                  {vehicle
                    ? profile?.vehicle !== vehicle.id ? 'Chỉ trên máy này · Bấm để lưu vào hồ sơ' : profile.vehiclePublic ? 'Đang hiện trên bảng xếp hạng' : 'Chỉ mình bạn thấy'
                    : 'Khai báo để app ưu tiên trạm hợp xe, nhận huy hiệu Chính chủ'}
                </small>
              </span>
              <em>{vehicle ? 'Đổi' : 'Chọn xe'}</em>
            </button>

            <h3>Huy hiệu</h3>
            <ul className="cm-badges">
              {(profile?.badges ?? []).map((b, i) => (
                <li key={b.id} className={b.earned ? 'is-earned' : ''} title={b.description} style={{ '--i': i } as CSSProperties}>
                  <span className="cm-badge-icon" aria-hidden="true">{b.earned ? '🏅' : '🔒'}</span>
                  <strong>{b.name}</strong>
                  <small>{b.description}</small>
                </li>
              ))}
            </ul>

            <h3>Cách tích điểm</h3>
            <ul className="cm-howto">
              <li>Mở một trạm chưa có số liệu, bấm <b>Báo số trụ & kW</b>: +{POINTS.report} điểm</li>
              <li>Có người báo trùng khớp với bạn: thêm +{POINTS.confirmed} điểm cho cả hai</li>
              <li>Cấp bậc: {LEVELS.map((l) => `${l.name} (${l.min})`).join(' → ')}</li>
            </ul>

            <h3>Đóng góp gần đây ({profile?.reportCount ?? 0})</h3>
            {reports.length === 0 ? (
              <p className="cm-empty">Chưa có đóng góp nào. Mở một trạm VinFast gần bạn và báo số trụ nhé!</p>
            ) : (
              <ul className="cm-reports">
                {reports.map((r) => (
                  <li key={r.stationId}>
                    <button type="button" onClick={() => onOpenStation(r.stationId)}>
                      <span>{stationName(r.stationId) ?? r.stationId}</span>
                      <small>
                        {formatCommunityFact(r)} · {r.confirmed ? 'đã xác nhận' : 'chờ xác nhận'}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <button type="button" className="cm-logout" onClick={onSignOut}>
              <LogOut size={15} aria-hidden="true" /> Đăng xuất (trạm đã lưu vẫn còn trên máy)
            </button>
          </div>
        ) : (
          <div className="cm-body">
            {leaderError ? (
              <p className="cm-empty">{leaderError}</p>
            ) : !leaders ? (
              <p className="cm-empty">Đang tải…</p>
            ) : leaders.length === 0 && !vehicleStats ? (
              <p className="cm-empty">Bảng xếp hạng còn trống. Người góp đầu tiên sẽ đứng số 1!</p>
            ) : (
              <>
              {vehicleStats && (
                <div className="cm-fleet">
                  <h3>Cộng đồng đang chạy</h3>
                  <p>{vehicleStats.nonVinFast}% thành viên đi xe ngoài VinFast</p>
                  <ul>
                    {vehicleStats.brands.map((b) => (
                      <li key={b.brand}>
                        <span>{b.brand}</span>
                        <i style={{ width: `${b.share}%` }} />
                        <b>{b.share}%</b>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <ol className="cm-leaders">
                {leaders.map((l) => (
                  <li key={l.rank} style={{ '--i': l.rank - 1 } as CSSProperties} className={l.rank <= 3 ? `is-top is-top-${l.rank}` : ''}>
                    <span className="cm-rank">{l.rank <= 3 ? ['🥇', '🥈', '🥉'][l.rank - 1] : l.rank}</span>
                    <span className="cm-leader-name">
                      {l.nickname}
                      <small>{l.level} · {l.reportCount} trạm{l.vehicle ? ` · ${l.vehicle}` : ''}</small>
                    </span>
                    <strong>{l.points}</strong>
                  </li>
                ))}
              </ol>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
