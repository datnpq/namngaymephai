import { LogIn, LogOut } from 'lucide-react'
import type { AuthUser } from '../firebase'

interface AccountButtonProps {
  user: AuthUser | null
  busy: boolean
  onSignIn: () => void
  onSignOut: () => void
}

export function AccountButton({ user, busy, onSignIn, onSignOut }: AccountButtonProps) {
  if (!user) {
    return (
      <button
        type="button"
        className="theme-switch account-btn"
        aria-label="Đăng nhập Google để đồng bộ trạm đã lưu"
        title="Đăng nhập Google để đồng bộ trạm đã lưu"
        disabled={busy}
        onClick={onSignIn}
      >
        <LogIn size={17} />
      </button>
    )
  }
  const label = `Đăng xuất (${user.name})`
  return (
    <button
      type="button"
      className="theme-switch account-btn account-btn--in"
      aria-label={label}
      title={label}
      disabled={busy}
      onClick={() => {
        if (window.confirm('Đăng xuất khỏi ' + user.name + '? Trạm đã lưu vẫn còn trên máy này.')) onSignOut()
      }}
    >
      {user.photoUrl ? (
        <img src={user.photoUrl} alt="" referrerPolicy="no-referrer" />
      ) : (
        <LogOut size={17} />
      )}
    </button>
  )
}
