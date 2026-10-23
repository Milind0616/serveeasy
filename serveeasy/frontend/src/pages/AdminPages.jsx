import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

function errorMessage(error) {
  return error.response?.data?.message || 'Unable to complete this action. Please try again.'
}

function titleCase(value) {
  return value ? `${value[0].toUpperCase()}${value.slice(1)}` : ''
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })
    .format(new Date(value))
}

function AdminPageState({ loading, error, children }) {
  if (loading) return <p className="page-state" role="status">Loading...</p>
  if (error) {
    return <div className="page-state page-state-error" role="alert"><strong>Unable to load content</strong><p>{error}</p></div>
  }
  return children
}

export function AdminOnly({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <main className="container auth-loading" role="status">Checking your sign-in...</main>
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (user.role !== 'admin') return <Navigate to="/" replace />
  return children
}

export function AdminLayout() {
  const { user } = useAuth()
  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Administration</p>
          <h1>Welcome, {user.name}</h1>
          <p>Review provider applications and manage marketplace access.</p>
        </div>
      </section>
      <section className="container provider-workspace">
        <nav className="provider-nav" aria-label="Administrator dashboard">
          <NavLink to="/admin/dashboard" end>Provider verification</NavLink>
          <NavLink to="/admin/dashboard/users">User management</NavLink>
          <NavLink to="/admin/dashboard/messages">Contact inbox</NavLink>
        </nav>
        <Outlet />
      </section>
    </main>
  )
}

export function AdminUsersPage() {
  const { user: currentUser } = useAuth()
  const [role, setRole] = useState('all')
  const [status, setStatus] = useState('all')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [state, setState] = useState({
    users: [],
    pagination: null,
    loading: true,
    error: '',
  })
  const [updating, setUpdating] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    api.get('/admin/users', {
      params: { role, status, q: search, page, limit: 20 },
    })
      .then(({ data }) => {
        if (active) setState({
          users: data.users,
          pagination: data.pagination,
          loading: false,
          error: '',
        })
      })
      .catch((error) => {
        if (active) setState({
          users: [],
          pagination: null,
          loading: false,
          error: errorMessage(error),
        })
      })
    return () => { active = false }
  }, [page, role, search, status])

  function submitSearch(event) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
    setState((current) => ({ ...current, loading: true, error: '' }))
  }

  async function toggleActive(account) {
    const nextStatus = !account.isActive
    const action = nextStatus ? 'reactivate' : 'deactivate'
    if (!window.confirm(`Are you sure you want to ${action} ${account.name}'s account?`)) return

    setUpdating(account.id)
    setNotice('')
    try {
      await api.put(`/admin/users/${account.id}/status`, { isActive: nextStatus })
      if (status !== 'all' && ((status === 'active') !== nextStatus)) {
        setState((current) => ({
          ...current,
          users: current.users.filter((item) => item.id !== account.id),
          pagination: current.pagination
            ? { ...current.pagination, total: Math.max(0, current.pagination.total - 1) }
            : current.pagination,
        }))
      } else {
        setState((current) => ({
          ...current,
          users: current.users.map((item) => (
            item.id === account.id ? { ...item, isActive: nextStatus } : item
          )),
        }))
      }
      setNotice(`Account ${nextStatus ? 'reactivated' : 'deactivated'}. Existing bookings and history were preserved.`)
    } catch (error) {
      setNotice(errorMessage(error))
    } finally {
      setUpdating(null)
    }
  }

  function changeFilter(setter) {
    return (event) => {
      setter(event.target.value)
      setPage(1)
      setState((current) => ({ ...current, loading: true, error: '' }))
    }
  }

  return (
    <section className="provider-page">
      <div className="customer-heading">
        <div>
          <h2>User management</h2>
          <p>Search accounts and temporarily deactivate or reactivate access without deleting account history.</p>
        </div>
      </div>
      <form className="admin-user-filters" onSubmit={submitSearch} role="search">
        <label className="field">
          <span>Name, email, or phone</span>
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength="100"
            placeholder="Search users"
          />
        </label>
        <label className="provider-filter">
          <span>Account type</span>
          <select value={role} onChange={changeFilter(setRole)}>
            <option value="all">All roles</option>
            <option value="customer">Customers</option>
            <option value="provider">Providers</option>
            <option value="admin">Administrators</option>
          </select>
        </label>
        <label className="provider-filter">
          <span>Account status</span>
          <select value={status} onChange={changeFilter(setStatus)}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <button className="button" type="submit">Search users</button>
      </form>
      {notice && <p className="inline-status" role="status">{notice}</p>}
      <AdminPageState loading={state.loading} error={state.error}>
        {state.users.length === 0 ? (
          <div className="page-state">
            <strong>No users found</strong>
            <p>Try a different search term or account filter.</p>
          </div>
        ) : (
          <div className="booking-list">
            {state.users.map((account) => (
              <article className="provider-panel admin-provider-card" key={account.id}>
                <div className="provider-panel-heading">
                  <div>
                    <p className="eyebrow">{titleCase(account.role)} · Account #{account.id}</p>
                    <h3>{account.name}</h3>
                  </div>
                  <span className={`status-badge ${account.isActive ? 'status-confirmed' : 'status-cancelled'}`}>
                    {account.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="provider-profile-details">
                  <p><span>Email</span><strong>{account.email}</strong></p>
                  <p><span>Phone</span><strong>{account.phone}</strong></p>
                  <p><span>City</span><strong>{account.city || 'Not listed'}</strong></p>
                  <p><span>Joined</span><strong>{formatDate(account.createdAt)}</strong></p>
                  {account.role === 'provider' && (
                    <p><span>Provider verification</span><strong>{titleCase(account.verificationStatus)}</strong></p>
                  )}
                  <p><span>Related bookings</span><strong>{account.bookingCount}</strong></p>
                </div>
                {account.id === currentUser.id ? (
                  <p className="inline-status">Your current administrator account cannot be deactivated here.</p>
                ) : (
                  <div className="provider-booking-actions">
                    <button
                      className={`button${account.isActive ? ' button-secondary' : ''}`}
                      type="button"
                      disabled={updating === account.id}
                      onClick={() => toggleActive(account)}
                    >
                      {updating === account.id
                        ? 'Saving...'
                        : account.isActive ? 'Deactivate account' : 'Reactivate account'}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
        {state.pagination?.totalPages > 1 && (
          <nav className="pagination" aria-label="User account pages">
            <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page} of {state.pagination.totalPages}</span>
            <button className="button button-secondary" type="button" disabled={page >= state.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        )}
      </AdminPageState>
    </section>
  )
}

export function AdminMessagesPage() {
  const [status, setStatus] = useState('new')
  const [page, setPage] = useState(1)
  const [state, setState] = useState({
    messages: [],
    pagination: null,
    loading: true,
    error: '',
  })
  const [updating, setUpdating] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    api.get('/admin/contact-messages', { params: { status, page, limit: 20 } })
      .then(({ data }) => {
        if (active) setState({
          messages: data.messages,
          pagination: data.pagination,
          loading: false,
          error: '',
        })
      })
      .catch((error) => {
        if (active) setState({
          messages: [],
          pagination: null,
          loading: false,
          error: errorMessage(error),
        })
      })
    return () => { active = false }
  }, [page, status])

  async function markRead(messageId) {
    setUpdating(messageId)
    setNotice('')
    try {
      await api.patch(`/admin/contact-messages/${messageId}/read`)
      if (status === 'new') {
        setState((current) => ({
          ...current,
          messages: current.messages.filter((message) => message.id !== messageId),
          pagination: current.pagination
            ? { ...current.pagination, total: Math.max(0, current.pagination.total - 1) }
            : current.pagination,
        }))
      } else {
        setState((current) => ({
          ...current,
          messages: current.messages.map((message) => (
            message.id === messageId
              ? { ...message, status: 'read', readAt: new Date().toISOString() }
              : message
          )),
        }))
      }
      setNotice('Message marked as read.')
    } catch (error) {
      setNotice(errorMessage(error))
    } finally {
      setUpdating(null)
    }
  }

  return (
    <section className="provider-page">
      <div className="customer-heading">
        <div>
          <h2>Contact inbox</h2>
          <p>Messages submitted through the public Contact page.</p>
        </div>
        <label className="provider-filter">
          <span>Filter messages</span>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value)
              setPage(1)
              setState((current) => ({ ...current, loading: true, error: '' }))
            }}
          >
            <option value="new">New</option>
            <option value="read">Read</option>
            <option value="all">All</option>
          </select>
        </label>
      </div>
      {notice && <p className="inline-status" role="status">{notice}</p>}
      <AdminPageState loading={state.loading} error={state.error}>
        {state.messages.length === 0 ? (
          <div className="page-state">
            <strong>{status === 'new' ? 'No new messages' : 'No messages found'}</strong>
            <p>Contact messages matching this filter will appear here.</p>
          </div>
        ) : (
          <div className="booking-list">
            {state.messages.map((message) => (
              <article className="provider-panel admin-provider-card" key={message.id}>
                <div className="provider-panel-heading">
                  <div>
                    <p className="eyebrow">Message #{message.id} · {formatDate(message.createdAt)}</p>
                    <h3>{message.subject}</h3>
                  </div>
                  <span className={`status-badge ${message.status === 'new' ? 'status-pending' : 'status-confirmed'}`}>
                    {titleCase(message.status)}
                  </span>
                </div>
                <div className="provider-profile-details">
                  <p><span>From</span><strong>{message.name}</strong></p>
                  <p><span>Email</span><a href={`mailto:${message.email}`}>{message.email}</a></p>
                  <p className="booking-detail-span"><span>Message</span><strong>{message.message}</strong></p>
                </div>
                {message.status === 'new' && (
                  <div className="provider-booking-actions">
                    <button
                      className="button"
                      type="button"
                      disabled={updating === message.id}
                      onClick={() => markRead(message.id)}
                    >
                      {updating === message.id ? 'Saving...' : 'Mark as read'}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
        {state.pagination?.totalPages > 1 && (
          <nav className="pagination" aria-label="Contact message pages">
            <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page} of {state.pagination.totalPages}</span>
            <button className="button button-secondary" type="button" disabled={page >= state.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        )}
      </AdminPageState>
    </section>
  )
}

export function AdminProvidersPage() {
  const [status, setStatus] = useState('pending')
  const [page, setPage] = useState(1)
  const [state, setState] = useState({
    providers: [],
    pagination: null,
    loading: true,
    error: '',
  })
  const [updating, setUpdating] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    api.get('/admin/providers', { params: { status, page, limit: 20 } })
      .then(({ data }) => {
        if (active) setState({
          providers: data.providers,
          pagination: data.pagination,
          loading: false,
          error: '',
        })
      })
      .catch((error) => {
        if (active) setState({
          providers: [],
          pagination: null,
          loading: false,
          error: errorMessage(error),
        })
      })
    return () => { active = false }
  }, [page, status])

  async function changeStatus(providerId, nextStatus) {
    setUpdating(providerId)
    setNotice('')
    try {
      await api.patch(`/admin/providers/${providerId}/verification`, { status: nextStatus })
      if (status === 'pending') {
        setState((current) => ({
          ...current,
          providers: current.providers.filter((provider) => provider.id !== providerId),
          pagination: current.pagination
            ? { ...current.pagination, total: Math.max(0, current.pagination.total - 1) }
            : current.pagination,
        }))
      } else {
        setState((current) => ({
          ...current,
          providers: current.providers.map((provider) => (
            provider.id === providerId
              ? { ...provider, verificationStatus: nextStatus }
              : provider
          )),
        }))
      }
      setNotice(`Provider ${nextStatus}.`)
    } catch (error) {
      setNotice(errorMessage(error))
    } finally {
      setUpdating(null)
    }
  }

  function updateStatus(event) {
    setStatus(event.target.value)
    setPage(1)
    setNotice('')
    setState((current) => ({ ...current, loading: true, error: '' }))
  }

  return (
    <section className="provider-page">
      <div className="customer-heading">
        <div>
          <h2>Provider applications</h2>
          <p>Only approved providers with active service listings appear in customer search.</p>
        </div>
        <label className="provider-filter">
          <span>Filter applications</span>
          <select value={status} onChange={updateStatus}>
            <option value="pending">Pending review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="all">All providers</option>
          </select>
        </label>
      </div>
      {notice && <p className="inline-status" role="status">{notice}</p>}
      <AdminPageState loading={state.loading} error={state.error}>
        {state.providers.length === 0 ? (
          <div className="page-state">
            <strong>{status === 'pending' ? 'No pending applications' : 'No providers found'}</strong>
            <p>Provider applications matching this filter will appear here.</p>
          </div>
        ) : (
          <div className="booking-list">
            {state.providers.map((provider) => (
              <article className="provider-panel admin-provider-card" key={provider.id}>
                <div className="provider-panel-heading">
                  <div>
                    <p className="eyebrow">Provider #{provider.id}</p>
                    <h3>{provider.name}</h3>
                  </div>
                  <span className={`status-badge status-${provider.verificationStatus}`}>
                    {provider.verificationStatus}
                  </span>
                </div>
                <div className="provider-profile-details">
                  <p><span>Email</span><strong>{provider.email}</strong></p>
                  <p><span>Phone</span><strong>{provider.phone}</strong></p>
                  <p><span>City / service area</span><strong>{provider.city || provider.serviceArea || 'Not listed'}</strong></p>
                  <p><span>Experience</span><strong>{provider.experience} years</strong></p>
                  <p><span>Applied</span><strong>{formatDate(provider.createdAt)}</strong></p>
                  <p><span>Active services</span><strong>{provider.activeServiceCount} of {provider.serviceCount}</strong></p>
                  <p className="booking-detail-span"><span>Description</span><strong>{provider.description || 'No description provided.'}</strong></p>
                </div>
                {provider.activeServiceCount === 0 && (
                  <p className="inline-status">This provider needs at least one active service listing to appear in search after approval.</p>
                )}
                <div className="provider-booking-actions">
                  {provider.verificationStatus !== 'approved' && (
                    <button
                      className="button"
                      type="button"
                      disabled={updating === provider.id}
                      onClick={() => changeStatus(provider.id, 'approved')}
                    >
                      {updating === provider.id ? 'Saving...' : 'Approve provider'}
                    </button>
                  )}
                  {provider.verificationStatus !== 'rejected' && (
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={updating === provider.id}
                      onClick={() => changeStatus(provider.id, 'rejected')}
                    >
                      Reject provider
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        {state.pagination?.totalPages > 1 && (
          <nav className="pagination" aria-label="Provider application pages">
            <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page} of {state.pagination.totalPages}</span>
            <button className="button button-secondary" type="button" disabled={page >= state.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        )}
      </AdminPageState>
    </section>
  )
}
