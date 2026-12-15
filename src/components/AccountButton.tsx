import { LogIn, UserRound } from 'lucide-react'
import type { AuthUser } from '../firebase'

interface AccountButtonProps {
  user: AuthUser | null
  busy: boolean
  onSignIn: () => void
  onOpenProfile: () => void
}

export function AccountButton({ user, busy, onSignIn, onOpenProfile }: AccountButtonProps) {
  if (!user) {
    return (
      <button
        type="button"
        className="theme-switch account-btn"
        aria-label="Đăng nhập Google: lưu trạm & vào Community"
        title="Đăng nhập Google: lưu trạm & vào Community"
        disabled={busy}
        onClick={onSignIn}
      >
        <LogIn size={17} />
      </button>
    )
  }
  const label = `Hồ sơ Community của ${user.name}`
  return (
    <button
      type="button"
      className="theme-switch account-btn account-btn--in"
      aria-label={label}
      title={label}
      disabled={busy}
      onClick={onOpenProfile}
    >
      {user.photoUrl ? (
        <img src={user.photoUrl} alt="" referrerPolicy="no-referrer" />
      ) : (
        <UserRound size={17} />
      )}
    </button>
  )
}
