import { useEffect, useState } from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

function getErrorMessage(error) {
  return error.response?.data?.message || 'Something went wrong. Please try again.'
}

function todayAsInputValue() {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}

function formatDate(value) {
  const date = typeof value === 'string'
    ? new Date(`${value.slice(0, 10)}T12:00:00`)
    : value
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
  }).format(date)
}

function formatTime(value) {
  const [hours, minutes] = String(value).slice(0, 5).split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function formatPrice(value) {
  const amount = Number(value)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)
}

function fieldError(error) {
  return <p className="form-error" role="alert">{error}</p>
}

export function BookingUserOnly({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <main className="container auth-loading" role="status">Checking your sign-in...</main>
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  if (!['customer', 'provider'].includes(user.role)) {
    return <Navigate to="/" replace />
  }
  return children
}

export function LoginPage() {
  const { user, loading, acceptAuthentication } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [values, setValues] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user?.role === 'customer') {
    return <Navigate to="/my-bookings" replace />
  }
  if (!loading && user?.role === 'provider') {
    return <Navigate to="/provider/dashboard" replace />
  }
  if (!loading && user?.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />
  }

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/auth/login', values)
      acceptAuthentication(data)
      const returnLocation = location.state?.from
      const returnPath = returnLocation
        ? `${returnLocation.pathname || ''}${returnLocation.search || ''}${returnLocation.hash || ''}`
        : ''
      const destination = data.user.role === 'admin'
        ? '/admin/dashboard'
        : returnPath || (data.user.role === 'provider' ? '/provider/dashboard' : '/my-bookings')
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-main">
      <section className="auth-panel" aria-labelledby="login-heading">
        <p className="eyebrow">ServeEase account</p>
        <h1 id="login-heading">Welcome back</h1>
        <p className="auth-intro">Sign in to manage your bookings or provider workspace.</p>
        <form className="form-stack" onSubmit={submit}>
          <label className="field">
            <span>Email address</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              value={values.email}
              onChange={update}
              maxLength="150"
              required
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              value={values.password}
              onChange={update}
              required
            />
          </label>
          {error && fieldError(error)}
          <button className="button form-submit" type="submit" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          New to ServeEase? <Link to="/register">Create a customer account</Link>
        </p>
        <p className="auth-switch">
          Offering services? <Link to="/register/provider">Create a provider account</Link>
        </p>
      </section>
    </main>
  )
}

export function RegisterPage() {
  const { user, loading, acceptAuthentication } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: '',
    pincode: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user?.role === 'customer') {
    return <Navigate to="/my-bookings" replace />
  }
  if (!loading && user?.role === 'provider') {
    return <Navigate to="/provider/dashboard" replace />
  }
  if (!loading && user?.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />
  }

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (values.password !== values.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const { data } = await api.post('/auth/register', { ...values, role: 'customer' })
      acceptAuthentication(data)
      navigate('/my-bookings', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-main">
      <section className="auth-panel auth-panel-wide" aria-labelledby="register-heading">
        <p className="eyebrow">Get started</p>
        <h1 id="register-heading">Create your customer account</h1>
        <p className="auth-intro">Your details help us manage appointments and service requests.</p>
        <form className="form-stack" onSubmit={submit}>
          <div className="form-grid">
            <label className="field">
              <span>Full name</span>
              <input name="name" autoComplete="name" value={values.name} onChange={update} maxLength="100" required />
            </label>
            <label className="field">
              <span>Email address</span>
              <input type="email" name="email" autoComplete="email" value={values.email} onChange={update} maxLength="150" required />
            </label>
            <label className="field">
              <span>Mobile number</span>
              <input type="tel" name="phone" autoComplete="tel" value={values.phone} onChange={update} maxLength="15" required />
            </label>
            <label className="field">
              <span>City</span>
              <input name="city" autoComplete="address-level2" value={values.city} onChange={update} maxLength="100" required />
            </label>
            <label className="field field-span-all">
              <span>Address</span>
              <input name="address" autoComplete="street-address" value={values.address} onChange={update} maxLength="255" required />
            </label>
            <label className="field">
              <span>Pincode</span>
              <input name="pincode" autoComplete="postal-code" value={values.pincode} onChange={update} minLength="3" maxLength="10" required />
            </label>
            <label className="field">
              <span>Password</span>
              <input type="password" name="password" autoComplete="new-password" value={values.password} onChange={update} minLength="8" maxLength="72" required />
            </label>
            <label className="field field-span-all">
              <span>Confirm password</span>
              <input type="password" name="confirmPassword" autoComplete="new-password" value={values.confirmPassword} onChange={update} minLength="8" maxLength="72" required />
            </label>
          </div>
          {error && fieldError(error)}
          <button className="button form-submit" type="submit" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
        <p className="auth-switch">
          Are you a service provider? <Link to="/register/provider">Create a provider account</Link>
        </p>
      </section>
    </main>
  )
}

export function NewBookingPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const serviceId = searchParams.get('serviceId')
  const [date, setDate] = useState(todayAsInputValue)
  const [serviceState, setServiceState] = useState({ service: null, loading: true, error: '' })
  const [availability, setAvailability] = useState({ slots: [], loading: false, error: '' })
  const [selectedTime, setSelectedTime] = useState('')
  const [values, setValues] = useState(() => ({
    serviceAddress: user?.address || '',
    customerRequirements: '',
  }))
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    if (!serviceId || !/^\d+$/.test(serviceId)) {
      setServiceState({ service: null, loading: false, error: 'Select a valid service from the directory.' })
      return () => {
        active = false
      }
    }

    api.get(`/services/${serviceId}`)
      .then(({ data }) => {
        if (active) setServiceState({ service: data.service, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setServiceState({ service: null, loading: false, error: getErrorMessage(error) })
      })

    return () => {
      active = false
    }
  }, [serviceId])

  useEffect(() => {
    const service = serviceState.service
    if (!service || !date) return undefined

    let active = true
    setSelectedTime('')
    setAvailability({ slots: [], loading: true, error: '' })
    api.get(`/providers/${service.providerId}/availability`, {
      params: { serviceId: service.id, date },
    })
      .then(({ data }) => {
        if (active) setAvailability({ slots: data.slots, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setAvailability({ slots: [], loading: false, error: getErrorMessage(error) })
      })

    return () => {
      active = false
    }
  }, [serviceState.service, date])

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setSubmitError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (!serviceState.service || !selectedTime) {
      setSubmitError('Choose an available appointment time.')
      return
    }

    setSubmitError('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/bookings', {
        serviceId: serviceState.service.id,
        appointmentDate: date,
        startTime: selectedTime,
        serviceAddress: values.serviceAddress,
        customerRequirements: values.customerRequirements,
      })
      navigate(`/bookings/${data.booking.id}`, { replace: true, state: { created: true } })
    } catch (error) {
      setSubmitError(getErrorMessage(error))
      if (error.response?.status === 409) {
        api.get(`/providers/${serviceState.service.providerId}/availability`, {
          params: { serviceId: serviceState.service.id, date },
        })
          .then(({ data }) => setAvailability({ slots: data.slots, loading: false, error: '' }))
          .catch((availabilityError) => setAvailability({
            slots: [],
            loading: false,
            error: getErrorMessage(availabilityError),
          }))
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (serviceState.loading || serviceState.error) {
    return (
      <main className="container customer-page">
        <CustomerPageState loading={serviceState.loading} error={serviceState.error} />
      </main>
    )
  }

  const { service } = serviceState
  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Appointment request</p>
          <h1>Book a service</h1>
          <p>Choose a date and an available one-hour appointment slot.</p>
        </div>
      </section>
      <section className="container booking-layout">
        <form className="booking-form filter-panel" onSubmit={submit}>
          <div className="filter-heading">
            <h2>Appointment details</h2>
            <p>Your time is confirmed only after the request is accepted by the provider.</p>
          </div>
          <div className="form-stack">
            <label className="field">
              <span>Appointment date</span>
              <input
                type="date"
                min={todayAsInputValue()}
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </label>
            <fieldset className="slot-fieldset">
              <legend>Available time slots</legend>
              {availability.loading && <p className="inline-status" role="status">Checking availability...</p>}
              {availability.error && fieldError(availability.error)}
              {!availability.loading && !availability.error && availability.slots.length === 0 && (
                <p className="inline-status">No one-hour slots are available for this date. Choose another date.</p>
              )}
              {!availability.loading && availability.slots.length > 0 && (
                <div className="slot-grid">
                  {availability.slots.map((slot) => (
                    <button
                      className={`slot-button${selectedTime === slot ? ' is-selected' : ''}`}
                      type="button"
                      key={slot}
                      aria-pressed={selectedTime === slot}
                      onClick={() => {
                        setSelectedTime(slot)
                        setSubmitError('')
                      }}
                    >
                      {formatTime(slot)}
                    </button>
                  ))}
                </div>
              )}
            </fieldset>
            <label className="field">
              <span>Service address</span>
              <input
                name="serviceAddress"
                autoComplete="street-address"
                value={values.serviceAddress}
                onChange={update}
                minLength="5"
                maxLength="255"
                required
              />
            </label>
            <label className="field">
              <span>Additional requirements <small>(optional)</small></span>
              <textarea
                name="customerRequirements"
                value={values.customerRequirements}
                onChange={update}
                rows="4"
                maxLength="2000"
                placeholder="Share details that will help the provider prepare."
              />
            </label>
          </div>
          {submitError && fieldError(submitError)}
          <button className="button form-submit" type="submit" disabled={submitting || availability.loading}>
            {submitting ? 'Submitting request...' : 'Confirm booking request'}
          </button>
        </form>
        <aside className="booking-summary">
          <p className="eyebrow">Booking summary</p>
          <h2>{service.name}</h2>
          <p>{service.categoryName} · {service.providerName}</p>
          <p>{service.city || service.serviceArea || 'Location not listed'}</p>
          <div className="booking-summary-price">
            <span>Estimated total</span>
            <strong>{formatPrice(service.price)}</strong>
          </div>
          <p className="summary-note">One-hour appointment. The price is read from the service listing and cannot be changed in the booking request.</p>
          <Link className="text-link" to={`/providers/${service.providerId}`}>View provider profile</Link>
        </aside>
      </section>
    </main>
  )
}

export function MyBookingsPage() {
  const [state, setState] = useState({ bookings: [], pagination: null, loading: true, error: '' })
  const [page, setPage] = useState(1)

  useEffect(() => {
    let active = true
    setState((current) => ({ ...current, loading: true, error: '' }))
    api.get('/bookings/my', { params: { page, limit: 20 } })
      .then(({ data }) => {
        if (active) setState({ bookings: data.bookings, pagination: data.pagination, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setState({ bookings: [], pagination: null, loading: false, error: getErrorMessage(error) })
      })

    return () => {
      active = false
    }
  }, [page])

  function updateBooking(updated) {
    setState((current) => ({
      ...current,
      bookings: current.bookings.map((booking) => booking.id === updated.id ? updated : booking),
    }))
  }

  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Your bookings</p>
          <h1>My bookings</h1>
          <p>Review requests, appointments, and your booking history.</p>
        </div>
      </section>
      <section className="container customer-page">
        <div className="customer-heading">
          <div>
            <h2>Booking history</h2>
            <p>Pending requests are not confirmed until the provider accepts.</p>
          </div>
          <Link className="button" to="/services">Find a service</Link>
        </div>
        <CustomerPageState
          loading={state.loading}
          error={state.error}
          empty={state.bookings.length === 0}
          emptyTitle="No bookings yet"
          emptyMessage="Browse approved services and send a booking request when you find the right fit."
          action={<Link className="button" to="/services">Browse services</Link>}
        >
          <div className="booking-list">
            {state.bookings.map((booking) => (
              <BookingCard
                booking={booking}
                key={booking.id}
                onUpdate={updateBooking}
              />
            ))}
          </div>
          {state.pagination?.totalPages > 1 && (
            <nav className="pagination" aria-label="Booking history pages">
              <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page} of {state.pagination.totalPages}</span>
              <button className="button button-secondary" type="button" disabled={page >= state.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
            </nav>
          )}
        </CustomerPageState>
      </section>
    </main>
  )
}

function BookingCard({ booking, onUpdate }) {
  const [showCancellation, setShowCancellation] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function cancelBooking(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { data } = await api.patch(`/bookings/${booking.id}/cancel`, {
        cancellationReason: reason,
      })
      onUpdate(data.booking)
      setShowCancellation(false)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <article className="booking-card">
      <div className="booking-card-heading">
        <div>
          <p className="eyebrow">Booking #{booking.id}</p>
          <h3>{booking.serviceName}</h3>
        </div>
        <span className={`status-badge status-${booking.status}`}>{capitalize(booking.status)}</span>
      </div>
      <div className="booking-card-details">
        <p><span>Provider</span><strong>{booking.providerName}</strong></p>
        <p><span>Date</span><strong>{formatDate(booking.appointmentDate)}</strong></p>
        <p><span>Time</span><strong>{formatTime(booking.startTime)} – {formatTime(booking.endTime)}</strong></p>
        <p><span>Estimated price</span><strong>{formatPrice(booking.estimatedPrice)}</strong></p>
      </div>
      <div className="booking-card-actions">
        <Link className="text-link" to={`/bookings/${booking.id}`}>View booking details</Link>
        {['pending', 'confirmed'].includes(booking.status) && (
          <button className="button button-secondary" type="button" onClick={() => setShowCancellation((visible) => !visible)}>
            {showCancellation ? 'Keep booking' : 'Cancel booking'}
          </button>
        )}
      </div>
      {showCancellation && (
        <form className="cancel-form" onSubmit={cancelBooking}>
          <label className="field">
            <span>Cancellation reason <small>(optional)</small></span>
            <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows="2" maxLength="500" />
          </label>
          {error && fieldError(error)}
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? 'Cancelling...' : 'Confirm cancellation'}
          </button>
        </form>
      )}
    </article>
  )
}

export function BookingDetailPage() {
  const { id: bookingId } = useParams()
  const [state, setState] = useState({ booking: null, loading: true, error: '' })
  const [reviewValues, setReviewValues] = useState({ rating: '5', comment: '' })
  const [reviewState, setReviewState] = useState({ submitting: false, error: '' })

  useEffect(() => {
    let active = true
    api.get(`/bookings/${bookingId}`)
      .then(({ data }) => {
        if (active) setState({ booking: data.booking, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setState({ booking: null, loading: false, error: getErrorMessage(error) })
      })

    return () => {
      active = false
    }
  }, [bookingId])

  async function submitReview(event) {
    event.preventDefault()
    setReviewState({ submitting: true, error: '' })
    try {
      const { data } = await api.post(`/bookings/${bookingId}/review`, {
        rating: Number(reviewValues.rating),
        comment: reviewValues.comment,
      })
      setState((current) => ({
        ...current,
        booking: { ...current.booking, review: data.review },
      }))
      setReviewState({ submitting: false, error: '' })
    } catch (error) {
      setReviewState({ submitting: false, error: getErrorMessage(error) })
    }
  }

  if (state.loading || state.error) {
    return (
      <main className="container customer-page">
        <CustomerPageState loading={state.loading} error={state.error} />
      </main>
    )
  }

  const { booking } = state
  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Booking details</p>
          <h1>Booking #{booking.id}</h1>
          <p>{booking.serviceName} with {booking.providerName}</p>
        </div>
      </section>
      <section className="container customer-page">
        <article className="booking-detail-panel">
          <div className="booking-card-heading">
            <h2>{booking.serviceName}</h2>
            <span className={`status-badge status-${booking.status}`}>{capitalize(booking.status)}</span>
          </div>
          <div className="booking-card-details booking-detail-grid">
            <p><span>Provider</span><strong>{booking.providerName}</strong></p>
            <p><span>Date</span><strong>{formatDate(booking.appointmentDate)}</strong></p>
            <p><span>Time</span><strong>{formatTime(booking.startTime)} – {formatTime(booking.endTime)}</strong></p>
            <p><span>Estimated total</span><strong>{formatPrice(booking.estimatedPrice)}</strong></p>
            <p><span>Service address</span><strong>{booking.serviceAddress}</strong></p>
            <p><span>Request status</span><strong>{capitalize(booking.status)}</strong></p>
            {booking.customerRequirements && (
              <p className="booking-detail-span"><span>Your requirements</span><strong>{booking.customerRequirements}</strong></p>
            )}
            {booking.cancellationReason && (
              <p className="booking-detail-span"><span>Cancellation reason</span><strong>{booking.cancellationReason}</strong></p>
            )}
          </div>
          {booking.status === 'pending' && (
            <p className="inline-status">Your request is pending provider confirmation.</p>
          )}
          {booking.status === 'confirmed' && (
            <p className="inline-status">The provider confirmed your appointment.</p>
          )}
          {booking.review ? (
            <div className="profile-copy">
              <h3>Your review</h3>
              <p><strong>{booking.review.rating}/5</strong> - {booking.review.comment}</p>
            </div>
          ) : booking.status === 'completed' && (
            <form className="provider-panel form-stack" onSubmit={submitReview}>
              <div>
                <h3>Review this service</h3>
                <p>Reviews are available after a booking is completed.</p>
              </div>
              <label className="field">
                <span>Rating</span>
                <select
                  value={reviewValues.rating}
                  onChange={(event) => {
                    setReviewValues((current) => ({ ...current, rating: event.target.value }))
                    setReviewState((current) => ({ ...current, error: '' }))
                  }}
                  required
                >
                  <option value="5">5 - Excellent</option>
                  <option value="4">4 - Good</option>
                  <option value="3">3 - Average</option>
                  <option value="2">2 - Below expectations</option>
                  <option value="1">1 - Poor</option>
                </select>
              </label>
              <label className="field">
                <span>Your feedback</span>
                <textarea
                  value={reviewValues.comment}
                  onChange={(event) => {
                    setReviewValues((current) => ({ ...current, comment: event.target.value }))
                    setReviewState((current) => ({ ...current, error: '' }))
                  }}
                  rows="4"
                  maxLength="2000"
                  required
                />
              </label>
              {reviewState.error && fieldError(reviewState.error)}
              <button className="button" type="submit" disabled={reviewState.submitting}>
                {reviewState.submitting ? 'Submitting...' : 'Submit review'}
              </button>
            </form>
          )}
          <Link className="button button-secondary" to="/my-bookings">Back to my bookings</Link>
        </article>
      </section>
    </main>
  )
}

function CustomerPageState({
  loading,
  error,
  empty = false,
  emptyTitle = 'Nothing to show',
  emptyMessage = '',
  action,
  children,
}) {
  if (loading) return <p className="page-state" role="status">Loading...</p>
  if (error) {
    return (
      <div className="page-state page-state-error" role="alert">
        <strong>Unable to load content</strong>
        <p>{error}</p>
      </div>
    )
  }
  if (empty) {
    return (
      <div className="page-state">
        <strong>{emptyTitle}</strong>
        <p>{emptyMessage}</p>
        {action}
      </div>
    )
  }
  return children
}

function capitalize(value) {
  return value ? value[0].toUpperCase() + value.slice(1) : ''
}
