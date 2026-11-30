import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const pricingTypes = [
  { value: 'fixed', label: 'Fixed price' },
  { value: 'hourly', label: 'Per hour' },
  { value: 'starting_from', label: 'Starting from' },
]
const blankService = {
  name: '',
  description: '',
  categoryId: '',
  price: '',
  pricingType: 'fixed',
  isActive: true,
}

function getErrorMessage(error) {
  return error.response?.data?.message || 'Something went wrong. Please try again.'
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })
    .format(new Date(`${String(value).slice(0, 10)}T12:00:00`))
}

function formatTime(value) {
  const [hours, minutes] = String(value).slice(0, 5).split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(date)
}

function formatPrice(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value))
}

function titleCase(value) {
  return value ? value[0].toUpperCase() + value.slice(1) : ''
}

function PageFeedback({ loading, error, empty, isEmpty = false, children }) {
  if (loading) return <p className="page-state" role="status">Loading...</p>
  if (error) {
    return <div className="page-state page-state-error" role="alert"><strong>Unable to load content</strong><p>{error}</p></div>
  }
  if (isEmpty && empty) {
    return <div className="page-state"><strong>{empty.title}</strong><p>{empty.message}</p>{empty.action}</div>
  }
  return children
}

export function ProviderOnly({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <main className="container auth-loading" role="status">Checking your sign-in...</main>
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (user.role !== 'provider') return <Navigate to="/" replace />
  return children
}

export function ProviderLayout() {
  const { user } = useAuth()

  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Provider workspace</p>
          <h1>Welcome, {user.name}</h1>
          <p>Manage your availability, service listings, and customer requests.</p>
        </div>
      </section>
      <section className="container provider-workspace">
        <nav className="provider-nav" aria-label="Provider dashboard">
          <NavLink to="/provider/dashboard" end>Overview</NavLink>
          <NavLink to="/provider/dashboard/bookings">Booking requests</NavLink>
          <NavLink to="/provider/dashboard/availability">Availability</NavLink>
          <NavLink to="/provider/dashboard/services">Services</NavLink>
        </nav>
        <Outlet />
      </section>
    </main>
  )
}

export function ProviderDashboardHome() {
  const [state, setState] = useState({ dashboard: null, loading: true, error: '' })

  useEffect(() => {
    let active = true
    api.get('/provider/dashboard')
      .then(({ data }) => {
        if (active) setState({ dashboard: data, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setState({ dashboard: null, loading: false, error: getErrorMessage(error) })
      })
    return () => { active = false }
  }, [])

  if (state.loading || state.error) {
    return <PageFeedback loading={state.loading} error={state.error} />
  }
  const { dashboard } = state
  return (
    <div className="provider-page">
      {dashboard.provider.verificationStatus !== 'approved' && (
        <div className="inline-status" role="status">
          Your profile is <strong>{dashboard.provider.verificationStatus}</strong>. Public listings and customer bookings are available after approval.
        </div>
      )}
      <div className="provider-stats">
        <article><span>Pending requests</span><strong>{dashboard.pendingBookings}</strong></article>
        <article><span>Service listings</span><strong>{dashboard.services.length}</strong></article>
        <article><span>Available weekdays</span><strong>{new Set(dashboard.availability.map((item) => item.dayOfWeek)).size}</strong></article>
      </div>
      <div className="provider-panel">
        <div className="provider-panel-heading">
          <div>
            <p className="eyebrow">Your profile</p>
            <h2>{dashboard.provider.name}</h2>
          </div>
          <span className={`status-badge status-${dashboard.provider.verificationStatus}`}>
            {titleCase(dashboard.provider.verificationStatus)}
          </span>
        </div>
        <div className="provider-profile-details">
          <p><span>Contact email</span><strong>{dashboard.provider.email}</strong></p>
          <p><span>Phone</span><strong>{dashboard.provider.phone}</strong></p>
          <p><span>City</span><strong>{dashboard.provider.city || 'Not set'}</strong></p>
          <p><span>Experience</span><strong>{dashboard.provider.experience} years</strong></p>
        </div>
      </div>
      <div className="provider-quick-links">
        <Link className="provider-quick-card" to="/provider/dashboard/bookings">
          <strong>Review booking requests</strong><span>{dashboard.pendingBookings} waiting for a response</span>
        </Link>
        <Link className="provider-quick-card" to="/provider/dashboard/availability">
          <strong>Set your weekly availability</strong><span>Choose the hours customers can book</span>
        </Link>
        <Link className="provider-quick-card" to="/provider/dashboard/services">
          <strong>Manage service listings</strong><span>Update offerings, prices, and visibility</span>
        </Link>
      </div>
    </div>
  )
}

function emptySchedule() {
  return weekdays.map((dayOfWeek) => ({
    dayOfWeek,
    enabled: false,
    startTime: '09:00',
    endTime: '17:00',
  }))
}

export function ProviderAvailabilityPage() {
  const [days, setDays] = useState(emptySchedule)
  const [state, setState] = useState({ loading: true, loaded: false, error: '', saving: false, message: '' })

  useEffect(() => {
    let active = true
    api.get('/provider/availability')
      .then(({ data }) => {
        if (active) {
          setDays(data.days)
          setState({ loading: false, loaded: true, error: '', saving: false, message: '' })
        }
      })
      .catch((error) => {
        if (active) setState({ loading: false, loaded: false, error: getErrorMessage(error), saving: false, message: '' })
      })
    return () => { active = false }
  }, [])

  function updateDay(dayOfWeek, field, value) {
    setDays((current) => current.map((day) => (
      day.dayOfWeek === dayOfWeek ? { ...day, [field]: value } : day
    )))
    setState((current) => ({ ...current, error: '', message: '' }))
  }

  async function saveSchedule(event) {
    event.preventDefault()
    setState((current) => ({ ...current, saving: true, error: '', message: '' }))
    try {
      const { data } = await api.put('/provider/availability', { days })
      setDays(data.days)
      setState({ loading: false, loaded: true, error: '', saving: false, message: 'Your weekly availability has been saved.' })
    } catch (error) {
      setState((current) => ({ ...current, saving: false, error: getErrorMessage(error), message: '' }))
    }
  }

  return (
    <section className="provider-page">
      <div className="customer-heading">
        <div>
          <h2>Weekly availability</h2>
          <p>Customers can request one-hour appointments during these hours.</p>
        </div>
      </div>
      {state.loading || !state.loaded ? <PageFeedback loading={state.loading} error={!state.loading ? state.error : ''} /> : (
        <form className="provider-panel provider-schedule" onSubmit={saveSchedule}>
          {days.map((day) => (
            <div className="schedule-row" key={day.dayOfWeek}>
              <label className="schedule-day">
                <input
                  type="checkbox"
                  checked={day.enabled}
                  onChange={(event) => updateDay(day.dayOfWeek, 'enabled', event.target.checked)}
                />
                <span>{day.dayOfWeek}</span>
              </label>
              {day.enabled ? (
                <div className="schedule-times">
                  <label className="field">
                    <span className="visually-hidden">{day.dayOfWeek} start time</span>
                    <input type="time" value={day.startTime} onChange={(event) => updateDay(day.dayOfWeek, 'startTime', event.target.value)} required />
                  </label>
                  <span>to</span>
                  <label className="field">
                    <span className="visually-hidden">{day.dayOfWeek} end time</span>
                    <input type="time" value={day.endTime} onChange={(event) => updateDay(day.dayOfWeek, 'endTime', event.target.value)} required />
                  </label>
                </div>
              ) : <span className="schedule-off">Not available</span>}
            </div>
          ))}
          {state.error && <p className="form-error" role="alert">{state.error}</p>}
          {state.message && <p className="inline-status" role="status">{state.message}</p>}
          <button className="button" type="submit" disabled={state.saving}>
            {state.saving ? 'Saving schedule...' : 'Save availability'}
          </button>
        </form>
      )}
    </section>
  )
}

function servicePayload(service) {
  return {
    name: service.name,
    description: service.description || '',
    categoryId: Number(service.categoryId),
    price: Number(service.price),
    pricingType: service.pricingType,
    isActive: Boolean(service.isActive),
  }
}

export function ProviderServicesPage() {
  const [state, setState] = useState({ services: [], categories: [], loading: true, error: '' })
  const [values, setValues] = useState(blankService)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    api.get('/provider/services')
      .then(({ data }) => {
        if (active) setState({ services: data.services, categories: data.categories, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setState({ services: [], categories: [], loading: false, error: getErrorMessage(error) })
      })
    return () => { active = false }
  }, [])

  function update(event) {
    const { name, value, type, checked } = event.target
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    setMessage('')
  }

  function editService(service) {
    setValues(servicePayload(service))
    setEditingId(service.id)
    setMessage('')
  }

  function resetForm() {
    setValues(blankService)
    setEditingId(null)
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    try {
      const url = editingId ? `/provider/services/${editingId}` : '/provider/services'
      const { data } = editingId
        ? await api.put(url, values)
        : await api.post(url, values)
      setState((current) => ({
        ...current,
        services: editingId
          ? current.services.map((service) => service.id === editingId ? data.service : service)
          : [...current.services, data.service],
      }))
      setMessage(editingId ? 'Service listing updated.' : 'Service listing created.')
      resetForm()
    } catch (error) {
      setMessage(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="provider-page">
      <div className="customer-heading">
        <div>
          <h2>Service listings</h2>
          <p>Manage the services customers can discover and book.</p>
        </div>
      </div>
      <PageFeedback loading={state.loading} error={state.error}>
        <form className="provider-panel form-stack" onSubmit={submit}>
          <div className="provider-panel-heading">
            <h3>{editingId ? 'Edit service' : 'Add a service'}</h3>
            {editingId && <button className="text-link" type="button" onClick={resetForm}>Cancel editing</button>}
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Service name</span>
              <input name="name" value={values.name} onChange={update} maxLength="150" required />
            </label>
            <label className="field">
              <span>Category</span>
              <select name="categoryId" value={values.categoryId} onChange={update} required>
                <option value="">Choose a category</option>
                {state.categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Price (INR)</span>
              <input name="price" type="number" min="0" max="99999999.99" step="0.01" value={values.price} onChange={update} required />
            </label>
            <label className="field">
              <span>Pricing type</span>
              <select name="pricingType" value={values.pricingType} onChange={update}>
                {pricingTypes.map((pricing) => <option value={pricing.value} key={pricing.value}>{pricing.label}</option>)}
              </select>
            </label>
            <label className="field field-span-all">
              <span>Description <small>(optional)</small></span>
              <textarea name="description" value={values.description} onChange={update} maxLength="8000" rows="3" />
            </label>
            <label className="schedule-day">
              <input type="checkbox" name="isActive" checked={values.isActive} onChange={update} />
              <span>Visible to customers</span>
            </label>
          </div>
          {message && <p className={message.includes('listing') ? 'inline-status' : 'form-error'} role="status">{message}</p>}
          <button className="button" type="submit" disabled={saving}>
            {saving ? 'Saving service...' : editingId ? 'Save changes' : 'Add service'}
          </button>
        </form>
        <div className="provider-service-list">
          {state.services.length === 0 ? (
            <div className="page-state"><strong>No services listed yet</strong><p>Add a service above to prepare your provider profile.</p></div>
          ) : state.services.map((service) => (
            <article className="provider-panel provider-service-card" key={service.id}>
              <div className="provider-panel-heading">
                <div>
                  <p className="eyebrow">{service.categoryName}</p>
                  <h3>{service.name}</h3>
                </div>
                <span className={`status-badge ${service.isActive ? 'status-confirmed' : 'status-cancelled'}`}>
                  {service.isActive ? 'Visible' : 'Hidden'}
                </span>
              </div>
              <p>{service.description || 'No description provided.'}</p>
              <div className="service-meta">
                <strong>{formatPrice(service.price)} <small>{service.pricingType.replace('_', ' ')}</small></strong>
                <button className="button button-secondary button-small" type="button" onClick={() => editService(service)}>Edit listing</button>
              </div>
            </article>
          ))}
        </div>
      </PageFeedback>
    </section>
  )
}

function appointmentHasEnded(booking) {
  return new Date(`${booking.appointmentDate}T${booking.endTime}`).getTime() <= Date.now()
}

export function ProviderBookingsPage() {
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ bookings: [], pagination: null, loading: true, error: '' })

  useEffect(() => {
    let active = true
    const params = { page, limit: 20 }
    if (filter !== 'all') params.status = filter
    api.get('/provider/bookings', { params })
      .then(({ data }) => {
        if (active) setState({ bookings: data.bookings, pagination: data.pagination, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setState({ bookings: [], pagination: null, loading: false, error: getErrorMessage(error) })
      })
    return () => { active = false }
  }, [filter, page])

  function changeFilter(event) {
    setFilter(event.target.value)
    setPage(1)
  }

  function updateBooking(updated) {
    setState((current) => ({
      ...current,
      bookings: current.bookings.map((booking) => booking.id === updated.id ? updated : booking),
    }))
  }

  return (
    <section className="provider-page">
      <div className="customer-heading">
        <div>
          <h2>Booking requests</h2>
          <p>Review customer details and keep appointment statuses up to date.</p>
        </div>
        <label className="provider-filter">
          <span>Filter by status</span>
          <select value={filter} onChange={changeFilter}>
            <option value="all">All bookings</option>
            {['pending', 'confirmed', 'completed', 'rejected', 'cancelled'].map((status) => (
              <option value={status} key={status}>{titleCase(status)}</option>
            ))}
          </select>
        </label>
      </div>
      <PageFeedback
        loading={state.loading}
        error={state.error}
        empty={{
          title: 'No booking requests',
          message: filter === 'all' ? 'Customer requests for your services will appear here.' : `There are no ${filter} bookings.`,
        }}
        isEmpty={state.bookings.length === 0}
      >
        <div className="booking-list">
          {state.bookings.map((booking) => (
            <ProviderBookingCard booking={booking} key={booking.id} onUpdate={updateBooking} />
          ))}
        </div>
        {state.pagination?.totalPages > 1 && (
          <nav className="pagination" aria-label="Provider booking pages">
            <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page} of {state.pagination.totalPages}</span>
            <button className="button button-secondary" type="button" disabled={page >= state.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        )}
      </PageFeedback>
    </section>
  )
}

function ProviderBookingCard({ booking, onUpdate }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function changeStatus(status) {
    setError('')
    setSubmitting(true)
    try {
      const { data } = await api.patch(`/provider/bookings/${booking.id}/status`, { status, reason })
      onUpdate(data.booking)
      setReason('')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  const needsReason = ['pending', 'confirmed'].includes(booking.status)
  return (
    <article className="booking-card">
      <div className="booking-card-heading">
        <div>
          <p className="eyebrow">Booking #{booking.id}</p>
          <h3>{booking.serviceName}</h3>
        </div>
        <span className={`status-badge status-${booking.status}`}>{titleCase(booking.status)}</span>
      </div>
      <div className="booking-card-details provider-booking-details">
        <p><span>Customer</span><strong>{booking.customerName}</strong></p>
        <p><span>Phone</span><strong>{booking.customerPhone}</strong></p>
        <p><span>Date and time</span><strong>{formatDate(booking.appointmentDate)} · {formatTime(booking.startTime)}–{formatTime(booking.endTime)}</strong></p>
        <p><span>Estimated price</span><strong>{formatPrice(booking.estimatedPrice)}</strong></p>
        <p className="booking-detail-span"><span>Service address</span><strong>{booking.serviceAddress}</strong></p>
        {booking.customerRequirements && <p className="booking-detail-span"><span>Customer requirements</span><strong>{booking.customerRequirements}</strong></p>}
        {booking.cancellationReason && <p className="booking-detail-span"><span>Reason</span><strong>{booking.cancellationReason}</strong></p>}
      </div>
      {needsReason && (
        <label className="field provider-reason">
          <span>{booking.status === 'pending' ? 'Reason for declining (required to decline)' : 'Reason for cancellation (required to cancel)'}</span>
          <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength="500" rows="2" />
        </label>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {needsReason && (
        <div className="provider-booking-actions">
          {booking.status === 'pending' && (
            <>
              <button className="button" type="button" disabled={submitting} onClick={() => changeStatus('confirmed')}>Confirm request</button>
              <button className="button button-secondary" type="button" disabled={submitting || !reason.trim()} onClick={() => changeStatus('rejected')}>Decline</button>
            </>
          )}
          <button className="button button-secondary" type="button" disabled={submitting || !reason.trim()} onClick={() => changeStatus('cancelled')}>Cancel appointment</button>
        </div>
      )}
      {booking.status === 'confirmed' && (
        <div className="provider-booking-actions">
          <button
            className="button"
            type="button"
            disabled={submitting || !appointmentHasEnded(booking)}
            onClick={() => changeStatus('completed')}
          >
            Mark completed
          </button>
          {!appointmentHasEnded(booking) && <span className="schedule-off">Available after the appointment ends</span>}
        </div>
      )}
    </article>
  )
}

export function ProviderRegisterPage() {
  const { user, loading, acceptAuthentication } = useAuth()
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [values, setValues] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: '',
    serviceCategory: '',
    customServiceCategory: '',
    servicesOffered: '',
    experience: '',
    description: '',
    servicePricing: '',
    profileImage: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/categories')
      .then(({ data }) => { if (active) setCategories(data.categories) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)) })
    return () => { active = false }
  }, [])

  if (!loading && user?.role === 'provider') return <Navigate to="/provider/dashboard" replace />
  if (!loading && user?.role === 'customer') return <Navigate to="/my-bookings" replace />
  if (!loading && user?.role === 'admin') return <Navigate to="/admin/dashboard" replace />

  function update(event) {
    setValues((current) => ({
      ...current,
      [event.target.name]: event.target.value,
      ...(event.target.name === 'serviceCategory' && event.target.value !== 'Other'
        ? { customServiceCategory: '' }
        : {}),
    }))
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (values.password !== values.confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const request = {
        ...values,
        role: 'provider',
        experience: Number(values.experience),
        servicePricing: Number(values.servicePricing),
        servicesOffered: values.servicesOffered.split(/[\n,]/).map((service) => service.trim()).filter(Boolean),
      }
      const { data } = await api.post('/auth/register', request)
      acceptAuthentication(data)
      navigate('/provider/dashboard', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-main">
      <section className="auth-panel auth-panel-wide" aria-labelledby="provider-register-heading">
        <p className="eyebrow">Provider account</p>
        <h1 id="provider-register-heading">Join ServeEase as a provider</h1>
        <p className="auth-intro">Create your profile and manage services, availability, and customer requests.</p>
        <form className="form-stack" onSubmit={submit}>
          <div className="form-grid">
            <label className="field"><span>Full name</span><input name="name" value={values.name} onChange={update} maxLength="100" required /></label>
            <label className="field"><span>Email address</span><input type="email" name="email" value={values.email} onChange={update} maxLength="150" required /></label>
            <label className="field"><span>Phone</span><input type="tel" name="phone" value={values.phone} onChange={update} maxLength="15" required /></label>
            <label className="field"><span>City</span><input name="city" value={values.city} onChange={update} maxLength="100" required /></label>
            <label className="field field-span-all"><span>Address</span><input name="address" value={values.address} onChange={update} maxLength="255" required /></label>
            <label className="field">
              <span>Primary service category</span>
              <select name="serviceCategory" value={values.serviceCategory} onChange={update} required>
                <option value="">Choose a category</option>
                {categories.map((category) => <option value={category.name} key={category.id}>{category.name}</option>)}
              </select>
            </label>
            {values.serviceCategory === 'Other' && (
              <label className="field">
                <span>Custom service category</span>
                <input
                  name="customServiceCategory"
                  value={values.customServiceCategory}
                  onChange={update}
                  maxLength="100"
                  placeholder="For example: Pest Control"
                  required
                />
              </label>
            )}
            <label className="field"><span>Years of experience</span><input name="experience" type="number" min="0" max="70" value={values.experience} onChange={update} required /></label>
            <label className="field">
              <span>Services offered <small>(comma or line separated)</small></span>
              <textarea name="servicesOffered" value={values.servicesOffered} onChange={update} rows="3" required />
            </label>
            <label className="field"><span>Starting price (INR)</span><input name="servicePricing" type="number" min="0" max="99999999.99" step="0.01" value={values.servicePricing} onChange={update} required /></label>
            <label className="field field-span-all"><span>Profile description</span><textarea name="description" value={values.description} onChange={update} rows="4" maxLength="2000" required /></label>
            <label className="field field-span-all"><span>Profile image URL <small>(optional)</small></span><input type="url" name="profileImage" value={values.profileImage} onChange={update} /></label>
            <label className="field"><span>Password</span><input type="password" name="password" minLength="8" maxLength="72" value={values.password} onChange={update} required /></label>
            <label className="field"><span>Confirm password</span><input type="password" name="confirmPassword" minLength="8" maxLength="72" value={values.confirmPassword} onChange={update} required /></label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button form-submit" type="submit" disabled={submitting}>{submitting ? 'Creating account...' : 'Create provider account'}</button>
        </form>
        <p className="auth-switch">Already have a provider account? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  )
}
