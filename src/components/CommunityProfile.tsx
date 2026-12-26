import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { Award, Car, Crown, LogOut, MapPinPlus, Pencil, Trash2, TriangleAlert, Trophy, X } from 'lucide-react'
import type { AuthUser } from '../firebase'
import { LEVELS, POINTS, formatCommunityFact } from '../community/rules'
import { useCountUp } from '../hooks/useCountUp'
import { cachedLeaderboard, fetchMySubmissions, loadLeaderboard, type LeaderboardData, type MyReport, type Profile, type ProfilePatch } from '../community/api'
import type { MySubmission, SubmissionStatus } from '../community/submissions'
import { getBrandMeta } from '../utils/brands'
import type { VehicleOption } from '../community/vehicles'
import { LeaderName } from './LeaderName'
import { readHiddenNames, writeHiddenName } from '../community/hiddenNames'
import { deleteMyAccount, deletionErrorMessage, type DeletionOutcome, type DeletionStage } from '../accountDeletion'
import { WEB_ORIGIN } from '../platform'
import { track } from '../analytics'

const DELETION_STAGE_TEXT: Record<DeletionStage, string> = {
  reauth: 'Đang chờ bạn xác nhận lại tài khoản…',
  community: 'Đang xóa hồ sơ Community…',
  saved: 'Đang xóa trạm đã lưu trên tài khoản…',
  auth: 'Đang gỡ tài khoản đăng nhập…'
}

const SUBMISSION_STATUS_TEXT: Record<SubmissionStatus, string> = {
  pending: 'chờ duyệt',
  approved: 'đã duyệt, đang trên bản đồ',
  rejected: 'không được duyệt'
}

interface CommunityProfileProps {
  user: AuthUser
  profile: Profile | null
  reports: MyReport[]
  stationName: (id: string) => string | null
  vehicle: VehicleOption | null
  onSaveProfile: (patch: ProfilePatch) => Promise<Profile>
  onPickVehicle: () => void
  onOpenStation: (id: string) => void
  onAddStation: () => void
  onSignOut: () => void
  /** Xóa tài khoản xong (đã đăng xuất sẵn): đóng hồ sơ và báo cho người dùng, kể cả khi còn sót bản ghi rỗng. */
  onDeleted: (outcome: DeletionOutcome) => void
  onClose: () => void
}

// Hồ sơ thành viên Nằm Ngay Mé Phải Community: cấp bậc, huy hiệu, đóng góp và bảng xếp hạng.
export function CommunityProfile(props: CommunityProfileProps) {
  const { user, profile, reports, stationName, vehicle, onSaveProfile, onPickVehicle, onOpenStation, onAddStation, onSignOut, onDeleted, onClose } = props
  const [tab, setTab] = useState<'me' | 'top'>('me')
  // Bảng xếp hạng: vẽ ngay bản lần trước (nếu có), tải bản mới ngay khi mở hồ sơ chứ không đợi bấm tab.
  const [board, setBoard] = useState<LeaderboardData | null>(cachedLeaderboard)
  const [leaderError, setLeaderError] = useState<string | null>(null)
  const [submissions, setSubmissions] = useState<MySubmission[] | null>(null)
  const [submissionsError, setSubmissionsError] = useState(false)
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState(profile?.nickname ?? '')
  const [nickError, setNickError] = useState<string | null>(null)
  // Xóa tài khoản: idle → confirm (nói rõ mất gì, phải tick đồng ý) → working.
  const [removal, setRemoval] = useState<'idle' | 'confirm' | 'working'>('idle')
  const [agreed, setAgreed] = useState(false)
  const [removalStage, setRemovalStage] = useState<DeletionStage | null>(null)
  const [removalError, setRemovalError] = useState<string | null>(null)
  const removing = removal === 'working'
  const providerName = user.method === 'apple' ? 'Apple' : 'Google'
  // Tên mình đã báo thì ẩn ngay trên máy này, không đợi duyệt.
  const [hiddenNames, setHiddenNames] = useState(readHiddenNames)
  const hideName = (id: string) => setHiddenNames(writeHiddenName(id))

  const refreshBoard = useCallback((fresh = false) => {
    let alive = true
    loadLeaderboard(fresh).then((data) => {
      if (!alive) return
      setBoard(data)
      setLeaderError(null)
    }, (err: Error) => {
      // Đang có bản cũ trên màn hình thì giữ nguyên, không báo lỗi.
      if (alive) setLeaderError(err.message)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => refreshBoard(), [refreshBoard])

  useEffect(() => {
    let alive = true
    fetchMySubmissions().then((list) => alive && setSubmissions(list), () => alive && setSubmissionsError(true))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || removal === 'working') return // đang xóa thì không cho đóng giữa chừng
      if (removal === 'confirm') setRemoval('idle')
      else onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, removal])

  async function saveNickname(event: FormEvent) {
    event.preventDefault()
    setNickError(null)
    try {
      await onSaveProfile({ nickname })
      setEditing(false)
      refreshBoard(true)
    } catch (err) {
      setNickError(err instanceof Error ? err.message : 'Chưa đổi được tên')
    }
  }

  function openRemoval() {
    setAgreed(false)
    setRemovalError(null)
    setRemovalStage(null)
    setRemoval('confirm')
  }

  // Gọi thẳng từ cú bấm: trên web bước xác nhận lại mở popup Google.
  async function removeAccount() {
    if (!agreed || removing) return
    setRemoval('working')
    setRemovalError(null)
    let outcome: DeletionOutcome
    try {
      outcome = await deleteMyAccount(setRemovalStage)
    } catch (err) {
      setRemovalError(deletionErrorMessage(err, user.method))
      setRemovalStage(null)
      setRemoval('confirm')
      return
    }
    track('delete_account')
    onDeleted(outcome)
  }

  const levelIndex = profile ? LEVELS.findIndex((l) => l.name === profile.level) : 0
  const shownPoints = useCountUp(profile?.points ?? 0, 900)
  const toNext = profile?.nextLevel ? profile.nextLevel.min - profile.points : 0

  return (
    <div className="cm-backdrop" role="dialog" aria-modal="true" aria-labelledby={removal === 'idle' ? 'cm-title' : 'cm-delete-title'}
      onClick={removing ? undefined : onClose}>
      <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cm-close" aria-label="Đóng hồ sơ" onClick={onClose} disabled={removing}>
          <X size={18} />
        </button>

        {removal !== 'idle' ? (
          <div className="cm-delete">
            <span className="cm-delete-icon" aria-hidden="true"><TriangleAlert size={26} /></span>
            <h2 id="cm-delete-title">Xóa tài khoản vĩnh viễn?</h2>
            <p className="cm-delete-who">
              Tài khoản <b>{profile?.nickname ?? user.name}</b> sẽ bị xóa khỏi Nằm Ngay Mé Phải.{' '}
              <strong>Việc này không thể hoàn tác.</strong>
            </p>

            <h3>Sẽ bị xóa hẳn</h3>
            <ul className="cm-delete-list is-gone">
              <li>Các xác nhận camping của bạn</li>
              <li>Hồ sơ Community: tên hiển thị, {profile?.points ?? 0} điểm, cấp bậc, huy hiệu và vị trí trên bảng xếp hạng</li>
              <li>Xe đã khai báo trong hồ sơ</li>
              <li>Danh sách trạm đã lưu đang đồng bộ trên tài khoản</li>
              <li>Tài khoản đăng nhập của bạn ở Nằm Ngay Mé Phải (tài khoản {providerName} của bạn thì không bị đụng tới)</li>
            </ul>

            <h3>Được giữ lại</h3>
            <ul className="cm-delete-list">
              <li>Số trụ &amp; kW bạn đã góp cho các trạm, ở dạng ẩn danh, không còn gắn với bạn</li>
              <li>Trạm mới bạn báo đã được duyệt, hoặc đang chờ duyệt mà có người khác cùng báo, cũng ở dạng ẩn danh. Các đề xuất còn lại bị xóa</li>
              <li>Trạm đã lưu và xe đã chọn trên máy này, giống như khi đăng xuất</li>
            </ul>

            <p className="cm-delete-note">
              Đăng nhập lại sau này sẽ là một tài khoản mới tinh, điểm và cấp bậc cũ không khôi phục được.
              Để chắc là chính bạn, {providerName} {user.method === 'apple' ? 'sẽ' : 'có thể'} hỏi lại tài khoản trước khi xóa.{' '}
              <a href={`${WEB_ORIGIN}/xoa-tai-khoan/`} target="_blank" rel="noopener noreferrer">Xem chi tiết</a>
            </p>

            <label className="cm-delete-agree">
              <input type="checkbox" checked={agreed} disabled={removing} onChange={(e) => setAgreed(e.target.checked)} />
              <span>Tôi hiểu là không khôi phục được và vẫn muốn xóa tài khoản</span>
            </label>

            {removalError && <p className="cm-delete-error" role="alert">{removalError}</p>}
            <p className="cm-delete-status" role="status" aria-live="polite">
              {removing ? DELETION_STAGE_TEXT[removalStage ?? 'reauth'] : ''}
            </p>

            <div className="cm-delete-actions">
              <button type="button" className="cm-delete-cancel" onClick={() => setRemoval('idle')} disabled={removing} autoFocus>
                Giữ tài khoản
              </button>
              <button type="button" className="cm-delete-confirm" onClick={removeAccount} disabled={!agreed || removing}>
                <Trash2 size={15} aria-hidden="true" /> {removing ? 'Đang xóa…' : 'Xóa vĩnh viễn'}
              </button>
            </div>
          </div>
        ) : (
        <>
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
              {profile?.nickname ?? user.name}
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
          {profile?.nameHidden && (
            <p className="cm-name-hidden">Tên này đang bị ẩn trên bảng xếp hạng vì có người báo không phù hợp, chờ duyệt lại.</p>
          )}
          <p className="cm-level">
            {levelIndex === LEVELS.length - 1 ? <Crown size={16} aria-hidden="true" /> : <Award size={16} aria-hidden="true" />}
            {profile?.level ?? 'Lính mới'}
          </p>
          <div className="cm-points">
            {profile ? <strong>{shownPoints}</strong> : <span className="cm-skel cm-skel--score" aria-hidden="true" />} điểm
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
          <button role="tab" aria-selected={tab === 'top'} onClick={() => { track('leaderboard_open'); setTab('top') }}>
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
              <li>Báo trạm chưa có trên bản đồ, được duyệt: +{POINTS.newStationOther} điểm (trạm VinFast +{POINTS.newStation}). Bạn báo trùng một trạm đang chờ duyệt: +{POINTS.newStationConfirm} điểm khi trạm đó được duyệt</li>
              <li>Góp thông tin bãi camping lần đầu được 5 điểm và huy hiệu Dân Camping.</li>
              <li>Cấp bậc: {LEVELS.map((l) => `${l.name} (${l.min})`).join(' → ')}</li>
            </ul>

            <h3>Trạm mới bạn đã báo</h3>
            <button type="button" className="community-cta cm-add" onClick={onAddStation}>
              <MapPinPlus size={16} aria-hidden="true" /> Báo trạm mới
            </button>
            {submissionsError ? (
              <p className="cm-empty">Chưa tải được danh sách trạm bạn đã báo, mở lại hồ sơ để thử lại.</p>
            ) : submissions?.length === 0 ? (
              <p className="cm-empty">Chưa có trạm nào. Thấy trạm chưa có trên bản đồ thì báo giúp mọi người nhé!</p>
            ) : submissions && (
              <ul className="cm-reports">
                {submissions.map((s) => {
                  const body = (
                    <>
                      <span>{s.name}</span>
                      <small>{getBrandMeta(s.brand).name} · {SUBMISSION_STATUS_TEXT[s.status]}{s.own ? '' : ' · bạn cùng báo'}</small>
                    </>
                  )
                  const { stationId } = s
                  return (
                    <li key={s.key}>
                      {stationId ? <button type="button" onClick={() => onOpenStation(stationId)}>{body}</button> : <div>{body}</div>}
                    </li>
                  )
                })}
              </ul>
            )}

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

            <div className="cm-account-actions">
              <button type="button" className="cm-logout" onClick={onSignOut}>
                <LogOut size={15} aria-hidden="true" /> Đăng xuất (trạm đã lưu vẫn còn trên máy)
              </button>
              <button type="button" className="cm-delete-open" onClick={openRemoval}>
                <Trash2 size={15} aria-hidden="true" /> Xóa tài khoản
              </button>
              <p className="cm-legal">
                <a href={`${WEB_ORIGIN}/chinh-sach-bao-mat/`} target="_blank" rel="noopener">Chính sách bảo mật</a>
                {' · '}
                <a href={`${WEB_ORIGIN}/dieu-khoan/`} target="_blank" rel="noopener">Điều khoản</a>
              </p>
            </div>
          </div>
        ) : (
          <div className="cm-body">
            {!board && leaderError ? (
              <p className="cm-empty">{leaderError}</p>
            ) : !board ? (
              <ol className="cm-leaders cm-leaders--loading" aria-busy="true" aria-label="Đang tải bảng xếp hạng">
                {[0, 1, 2, 3, 4].map((i) => (
                  <li key={i} aria-hidden="true">
                    <span className="cm-skel cm-skel--rank" />
                    <span className="cm-skel cm-skel--name" />
                    <span className="cm-skel cm-skel--points" />
                  </li>
                ))}
              </ol>
            ) : board.leaders.length === 0 && !board.hunters?.length && !board.vehicles ? (
              <p className="cm-empty">Bảng xếp hạng còn trống. Người góp đầu tiên sẽ đứng số 1!</p>
            ) : (
              <>
              {board.hunters && (
                <section className="cm-month" aria-labelledby="cm-month-title">
                  <h3 id="cm-month-title">Thợ săn trụ tháng này</h3>
                  {board.hunters.length === 0 ? (
                    <p className="cm-empty">Tháng này chưa ai góp. Báo một trạm mới là lên số 1 liền!</p>
                  ) : (
                    <ol className="cm-leaders">
                      {board.hunters.map((h) => (
                        <li key={h.rank} style={{ '--i': h.rank - 1 } as CSSProperties} className={h.rank <= 3 ? `is-top is-top-${h.rank}` : ''}>
                          <span className="cm-rank">{h.rank <= 3 ? ['🥇', '🥈', '🥉'][h.rank - 1] : h.rank}</span>
                          <LeaderName id={h.id} nickname={h.nickname} own={Boolean(h.id) && h.id === profile?.publicId} hidden={hiddenNames} onHide={hideName}>
                            <small>{h.stations} trạm mới · {h.reports} lần báo số trụ</small>
                          </LeaderName>
                          <strong>{h.points}</strong>
                        </li>
                      ))}
                    </ol>
                  )}
                  <button type="button" className="community-cta cm-add" onClick={onAddStation}>
                    <MapPinPlus size={16} aria-hidden="true" /> Báo trạm mới
                  </button>
                </section>
              )}
              {board.vehicles && (
                <div className="cm-fleet">
                  <h3>Cộng đồng đang chạy</h3>
                  <p>{board.vehicles.nonVinFast}% thành viên đi xe ngoài VinFast</p>
                  <ul>
                    {board.vehicles.brands.map((b) => (
                      <li key={b.brand}>
                        <span>{b.brand}</span>
                        <i style={{ width: `${b.share}%` }} />
                        <b>{b.share}%</b>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {board.leaders.length > 0 && <h3>Từ trước đến nay</h3>}
              <ol className="cm-leaders">
                {board.leaders.map((l) => (
                  <li key={l.rank} style={{ '--i': l.rank - 1 } as CSSProperties} className={l.rank <= 3 ? `is-top is-top-${l.rank}` : ''}>
                    <span className="cm-rank">{l.rank <= 3 ? ['🥇', '🥈', '🥉'][l.rank - 1] : l.rank}</span>
                          <LeaderName id={l.id} nickname={l.nickname} own={Boolean(l.id) && l.id === profile?.publicId} hidden={hiddenNames} onHide={hideName}>
                            <small>{l.level} · {l.reportCount} trạm{l.vehicle ? ` · ${l.vehicle}` : ''}</small>
                          </LeaderName>
                    <strong>{l.points}</strong>
                  </li>
                ))}
              </ol>
              </>
            )}
          </div>
        )}
        </>
        )}
      </div>
    </div>
  )
}
