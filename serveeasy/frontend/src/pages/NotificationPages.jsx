import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

function errorMessage(error) {
  return error.response?.data?.message || 'Unable to load notifications. Please try again.'
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function NotificationOnly({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <main className="container auth-loading" role="status">Checking your sign-in...</main>
  if (!user) return <Navigate to="/login" replace />
  return children
}

export function NotificationsPage() {
  const [page, setPage] = useState(1)
  const [state, setState] = useState({
    notifications: [],
    unreadCount: 0,
    pagination: null,
    loading: true,
    error: '',
  })
  const [actionError, setActionError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    api.get('/notifications', { params: { page, limit: 20 } })
      .then(({ data }) => {
        if (active) setState({
          notifications: data.notifications,
          unreadCount: data.unreadCount,
          pagination: data.pagination,
          loading: false,
          error: '',
        })
      })
      .catch((error) => {
        if (active) setState({
          notifications: [],
          unreadCount: 0,
          pagination: null,
          loading: false,
          error: errorMessage(error),
        })
      })
    return () => { active = false }
  }, [page])

  async function markRead(notificationId) {
    setActionError('')
    try {
      await api.patch(`/notifications/${notificationId}/read`)
      setState((current) => ({
        ...current,
        notifications: current.notifications.map((notification) => (
          notification.id === notificationId && !notification.readAt
            ? { ...notification, readAt: new Date().toISOString() }
            : notification
        )),
        unreadCount: Math.max(0, current.unreadCount - (
          current.notifications.some((notification) => notification.id === notificationId && !notification.readAt)
            ? 1
            : 0
        )),
      }))
      window.dispatchEvent(new Event('serveease:notifications-updated'))
      return true
    } catch (error) {
      setActionError(errorMessage(error))
      return false
    }
  }

  async function markAllRead() {
    setActionError('')
    try {
      await api.patch('/notifications/read-all')
      const readAt = new Date().toISOString()
      setState((current) => ({
        ...current,
        notifications: current.notifications.map((notification) => ({ ...notification, readAt })),
        unreadCount: 0,
      }))
      window.dispatchEvent(new Event('serveease:notifications-updated'))
    } catch (error) {
      setActionError(errorMessage(error))
    }
  }

  async function dismiss(notificationId) {
    setActionError('')
    try {
      await api.delete(`/notifications/${notificationId}`)
      setState((current) => {
        const dismissed = current.notifications.find((notification) => notification.id === notificationId)
        return {
          ...current,
          notifications: current.notifications.filter((notification) => notification.id !== notificationId),
          unreadCount: Math.max(0, current.unreadCount - (dismissed && !dismissed.readAt ? 1 : 0)),
          pagination: current.pagination
            ? { ...current.pagination, total: Math.max(0, current.pagination.total - 1) }
            : current.pagination,
        }
      })
      window.dispatchEvent(new Event('serveease:notifications-updated'))
    } catch (error) {
      setActionError(errorMessage(error))
    }
  }

  async function openNotification(notification) {
    if (!notification.readAt) {
      const marked = await markRead(notification.id)
      if (!marked) return
    }
    if (notification.link) navigate(notification.link)
  }

  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Your account</p>
          <h1>Notifications</h1>
          <p>Booking, profile, and account updates from ServeEase.</p>
        </div>
      </section>
      <section className="container notification-page">
        <div className="customer-heading">
          <div>
            <h2>Inbox</h2>
            <p>{state.unreadCount} unread notifications</p>
          </div>
          <button
            className="button button-secondary"
            type="button"
            onClick={markAllRead}
            disabled={state.unreadCount === 0 || state.loading}
          >
            Mark all as read
          </button>
        </div>
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {state.loading ? (
          <p className="page-state" role="status">Loading notifications...</p>
        ) : state.error ? (
          <div className="page-state page-state-error" role="alert">
            <strong>Unable to load notifications</strong>
            <p>{state.error}</p>
          </div>
        ) : state.notifications.length === 0 ? (
          <div className="page-state">
            <strong>You’re all caught up</strong>
            <p>New booking and account updates will appear here.</p>
            <Link className="button" to="/">Return to ServeEase</Link>
          </div>
        ) : (
          <div className="notification-list">
            {state.notifications.map((notification) => (
              <article className={`notification-card${notification.readAt ? '' : ' notification-unread'}`} key={notification.id}>
                <div className="notification-copy">
                  <div className="notification-heading">
                    <h3>{notification.title}</h3>
                    {!notification.readAt && <span className="notification-dot" aria-label="Unread" />}
                  </div>
                  <p>{notification.message}</p>
                  <time dateTime={notification.createdAt}>{formatDate(notification.createdAt)}</time>
                </div>
                <div className="notification-actions">
                  {notification.link && (
                    <button className="text-link" type="button" onClick={() => openNotification(notification)}>
                      View
                    </button>
                  )}
                  {!notification.readAt && (
                    <button className="text-link" type="button" onClick={() => markRead(notification.id)}>
                      Mark read
                    </button>
                  )}
                  <button className="text-link" type="button" onClick={() => dismiss(notification.id)}>
                    Dismiss
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
        {state.pagination?.totalPages > 1 && (
          <nav className="pagination" aria-label="Notification pages">
            <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page} of {state.pagination.totalPages}</span>
            <button className="button button-secondary" type="button" disabled={page >= state.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        )}
      </section>
    </main>
  )
}
