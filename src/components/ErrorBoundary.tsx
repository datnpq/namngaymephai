import { tr } from '../i18n'
import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App render error:', error, info)
  }

  handleReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations()
        await Promise.all(regs.map((r) => r.unregister()))
      }
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
    } catch {
      /* ignore cache cleanup errors */
    }
    window.location.reload()
  }

  render() {
    if (this.state.error) {
      return (
        <div className="app-error">
          <h1>{tr("Không thể hiển thị bản đồ trạm sạc")}</h1>
          <p>{tr("Đã có lỗi xảy ra khi tải giao diện (")}{tr(this.state.error.message)}).</p>
          <button type="button" className="btn btn--near-me btn--retry" onClick={this.handleReload}>
            {tr("Tải lại trang")}
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
