import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useNavigate,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import {
  BookingDetailPage,
  BookingUserOnly,
  LoginPage,
  MyBookingsPage,
  NewBookingPage,
  RegisterPage,
} from './pages/CustomerPages'
import {
  ProviderAvailabilityPage,
  ProviderBookingsPage,
  ProviderDashboardHome,
  ProviderLayout,
  ProviderOnly,
  ProviderRegisterPage,
  ProviderServicesPage,
} from './pages/ProviderPages'
import {
  AdminLayout,
  AdminMessagesPage,
  AdminOnly,
  AdminProvidersPage,
  AdminUsersPage,
} from './pages/AdminPages'
import { NotificationOnly, NotificationsPage } from './pages/NotificationPages'
import { api } from './services/api'
import './App.css'

function getErrorMessage(error) {
  return error.response?.data?.message || 'We could not load this information. Please try again.'
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="app-shell">
          <Header />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/providers" element={<ProvidersPage />} />
            <Route path="/providers/:id" element={<ProviderPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/register/provider" element={<ProviderRegisterPage />} />
            <Route path="/bookings/new" element={<BookingUserOnly><NewBookingPage /></BookingUserOnly>} />
            <Route path="/my-bookings" element={<BookingUserOnly><MyBookingsPage /></BookingUserOnly>} />
            <Route path="/bookings/:id" element={<BookingUserOnly><BookingDetailPage /></BookingUserOnly>} />
            <Route path="/notifications" element={<NotificationOnly><NotificationsPage /></NotificationOnly>} />
            <Route path="/provider" element={<ProviderOnly><ProviderLayout /></ProviderOnly>}>
              <Route path="dashboard" element={<ProviderDashboardHome />} />
              <Route path="dashboard/bookings" element={<ProviderBookingsPage />} />
              <Route path="dashboard/availability" element={<ProviderAvailabilityPage />} />
              <Route path="dashboard/services" element={<ProviderServicesPage />} />
            </Route>
            <Route path="/admin" element={<AdminOnly><AdminLayout /></AdminOnly>}>
              <Route path="dashboard" element={<AdminProvidersPage />} />
              <Route path="dashboard/users" element={<AdminUsersPage />} />
              <Route path="dashboard/messages" element={<AdminMessagesPage />} />
            </Route>
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <Footer />
        </div>
      </AuthProvider>
    </BrowserRouter>
  )
}

function Header() {
  const { user, loading, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  function logout() {
    signOut()
    navigate('/')
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link to="/" className="brand" aria-label="ServeEase home">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>ServeEase</span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <Link to="/services">Services</Link>
          <Link to="/providers">Providers</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
        </nav>
        <div className="header-account">
          {user && <span className="header-user-name" title={user.name}>Hi, {user.name}</span>}
          {user?.role === 'customer' ? (
            <>
              <Link className="header-account-link" to="/my-bookings">My bookings</Link>
              <NotificationLink userId={user.id} pathname={location.pathname} />
              <button className="button button-small button-secondary" type="button" onClick={logout}>Sign out</button>
            </>
          ) : user?.role === 'provider' ? (
            <>
              <Link className="header-account-link" to="/provider/dashboard">Provider dashboard</Link>
              <Link className="header-account-link" to="/my-bookings">My bookings</Link>
              <NotificationLink userId={user.id} pathname={location.pathname} />
              <button className="button button-small button-secondary" type="button" onClick={logout}>Sign out</button>
            </>
          ) : user?.role === 'admin' ? (
            <>
              <Link className="header-account-link" to="/admin/dashboard">Admin dashboard</Link>
              <NotificationLink userId={user.id} pathname={location.pathname} />
              <button className="button button-small button-secondary" type="button" onClick={logout}>Sign out</button>
            </>
          ) : !loading ? (
            <>
              <Link className="header-account-link" to="/login">Sign in</Link>
              <Link className="button button-small" to="/register">Create account</Link>
            </>
          ) : (
            <Link className="button button-small" to="/services">Find a service</Link>
          )}
        </div>
      </div>
    </header>
  )
}

function NotificationLink({ userId, pathname }) {
  const [state, setState] = useState({ unreadCount: 0, error: false })

  useEffect(() => {
    let active = true
    function refreshCount() {
      api.get('/notifications', { params: { page: 1, limit: 1 } })
        .then(({ data }) => {
          if (active) setState({ unreadCount: data.unreadCount, error: false })
        })
        .catch(() => {
          if (active) setState({ unreadCount: 0, error: true })
        })
    }

    refreshCount()
    window.addEventListener('serveease:notifications-updated', refreshCount)
    return () => {
      active = false
      window.removeEventListener('serveease:notifications-updated', refreshCount)
    }
  }, [pathname, userId])

  const badge = state.error ? '!' : state.unreadCount > 99 ? '99+' : state.unreadCount
  return (
    <Link
      className="header-account-link notification-nav-link"
      to="/notifications"
      aria-label={state.error ? 'Notifications (count unavailable)' : `Notifications${state.unreadCount ? `, ${state.unreadCount} unread` : ''}`}
      title={state.error ? 'Unable to check unread notifications' : ''}
    >
      Notifications
      {(state.unreadCount > 0 || state.error) && <span className="notification-count">{badge}</span>}
    </Link>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div>
          <Link to="/" className="brand footer-brand">
            <span className="brand-mark" aria-hidden="true">S</span>
            <span>ServeEase</span>
          </Link>
          <p>Local help, connected with care.</p>
        </div>
        <div className="footer-links">
          <Link to="/services">Browse services</Link>
          <Link to="/providers">Find providers</Link>
          <Link to="/about">About ServeEase</Link>
          <Link to="/contact">Contact</Link>
        </div>
        <p className="copyright">ServeEase | Local services made simpler</p>
      </div>
    </footer>
  )
}

function PageState({ loading, error, empty, isEmpty = false, children, className = '' }) {
  if (loading) {
    return <p className={`page-state ${className}`} role="status">Loading...</p>
  }
  if (error) {
    return (
      <div className={`page-state page-state-error ${className}`} role="alert">
        <strong>Unable to load content</strong>
        <p>{error}</p>
      </div>
    )
  }
  if (isEmpty && empty) {
    return (
      <div className={`page-state ${className}`}>
        <strong>{empty.title}</strong>
        <p>{empty.message}</p>
        {empty.action}
      </div>
    )
  }
  return children
}

function useCategories() {
  const [state, setState] = useState({ categories: [], loading: true, error: '' })

  useEffect(() => {
    let active = true
    api.get('/categories')
      .then(({ data }) => {
        if (active) setState({ categories: data.categories, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setState({ categories: [], loading: false, error: getErrorMessage(error) })
      })

    return () => {
      active = false
    }
  }, [])

  return state
}

function HomePage() {
  const { categories, loading: categoriesLoading, error: categoriesError } = useCategories()
  const [providersState, setProvidersState] = useState({ providers: [], loading: true, error: '' })
  const [search, setSearch] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    api.get('/providers', { params: { limit: 3, sort: 'newest' } })
      .then(({ data }) => {
        if (active) setProvidersState({ providers: data.providers, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setProvidersState({ providers: [], loading: false, error: getErrorMessage(error) })
      })

    return () => {
      active = false
    }
  }, [])

  function searchServices(event) {
    event.preventDefault()
    const term = search.trim()
    navigate(term ? `/services?q=${encodeURIComponent(term)}` : '/services')
  }

  return (
    <main>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow eyebrow-light">A better way to get things done</p>
            <h1>Find trusted local services, all in one place.</h1>
            <p className="hero-description">
              From a quick repair to help around the home, discover local professionals for the jobs that matter.
            </p>
            <form className="hero-search" onSubmit={searchServices} role="search">
              <label className="visually-hidden" htmlFor="home-search">Search services or providers</label>
              <input
                id="home-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="What service do you need?"
              />
              <button className="button button-light" type="submit">Search services</button>
            </form>
            <div className="hero-assurance">
              <span>Local professionals</span>
              <span>Clear service details</span>
              <span>No booking fee</span>
            </div>
          </div>
          <aside className="hero-note" aria-label="How ServeEase helps">
            <p className="hero-note-label">Good help starts here</p>
            <h2>One simple place to get started.</h2>
            <ol>
              <li><span>01</span> Choose a service</li>
              <li><span>02</span> Compare local providers</li>
              <li><span>03</span> Get the help you need</li>
            </ol>
          </aside>
        </div>
      </section>

      <section className="section container" aria-labelledby="categories-heading">
        <SectionHeading
          eyebrow="Browse by category"
          title="What can we help with?"
          description="Explore the services available in your area."
          linkTo="/services"
          linkText="View all services"
          id="categories-heading"
        />
        <PageState
          loading={categoriesLoading}
          error={categoriesError}
          empty={{
            title: 'Categories are being prepared',
            message: 'Please check back soon, or browse all listed services.',
            action: <Link className="text-link" to="/services">Browse services</Link>,
          }}
          isEmpty={categories.length === 0}
          className="compact-state"
        >
          <div className="category-grid">
            {categories.slice(0, 8).map((category) => (
              <Link
                className="category-card"
                key={category.id}
                to={`/services?category=${category.id}`}
              >
                <span className="category-symbol" aria-hidden="true">
                  {category.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="category-name">{category.name}</span>
                <span className="category-arrow" aria-hidden="true">View services</span>
              </Link>
            ))}
          </div>
        </PageState>
      </section>

      <section className="section section-muted">
        <div className="container">
          <SectionHeading
            eyebrow="Meet local professionals"
            title="Providers you can explore"
            description="View verified provider profiles and the services they currently offer."
            linkTo="/providers"
            linkText="Browse providers"
            id="featured-heading"
          />
          <PageState
            loading={providersState.loading}
            error={providersState.error}
            empty={{
              title: 'No providers are listed yet',
              message: 'Approved providers will appear here when they publish their services.',
              action: <Link className="text-link" to="/services">Browse categories</Link>,
            }}
            isEmpty={providersState.providers.length === 0}
            className="compact-state"
          >
            <div className="provider-grid">
              {providersState.providers.map((provider) => (
                <ProviderCard key={provider.id} provider={provider} />
              ))}
            </div>
          </PageState>
        </div>
      </section>

      <HowItWorks />
    </main>
  )
}

function SectionHeading({ eyebrow, title, description, linkTo, linkText, id }) {
  return (
    <div className="section-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 id={id}>{title}</h2>
        <p className="section-description">{description}</p>
      </div>
      {linkTo && <Link className="text-link section-heading-link" to={linkTo}>{linkText}</Link>}
    </div>
  )
}

function HowItWorks() {
  const steps = [
    ['01', 'Search', 'Choose a service or search by name to find what you need.'],
    ['02', 'Compare', 'Review provider details, services, location, and pricing.'],
    ['03', 'Connect', 'Choose the right provider and arrange the next step.'],
  ]

  return (
    <section className="section container how-section" aria-labelledby="how-heading">
      <SectionHeading
        eyebrow="Straightforward from the start"
        title="How ServeEase works"
        description="A clear path from finding a service to connecting with a local professional."
        id="how-heading"
      />
      <div className="steps-grid">
        {steps.map(([number, title, description]) => (
          <article className="step-card" key={number}>
            <span className="step-number">{number}</span>
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

function ServicesPage() {
  const { categories } = useCategories()
  const [searchParams, setSearchParams] = useSearchParams()
  return (
    <ServicesListing
      key={searchParams.toString()}
      categories={categories}
      searchParams={searchParams}
      setSearchParams={setSearchParams}
    />
  )
}

function ServicesListing({ categories, searchParams, setSearchParams }) {
  const [filters, setFilters] = useState(() => ({
    q: searchParams.get('q') || '',
    city: searchParams.get('city') || '',
    category: searchParams.get('category') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    minExperience: searchParams.get('minExperience') || '',
    sort: searchParams.get('sort') || 'newest',
  }))
  const [state, setState] = useState({ services: [], pagination: null, loading: true, error: '' })

  useEffect(() => {
    let active = true
    const params = Object.fromEntries(searchParams.entries())
    api.get('/services', { params })
      .then(({ data }) => {
        if (active) {
          setState({ services: data.services, pagination: data.pagination, loading: false, error: '' })
        }
      })
      .catch((error) => {
        if (active) setState({ services: [], pagination: null, loading: false, error: getErrorMessage(error) })
      })

    return () => {
      active = false
    }
  }, [searchParams])

  function updateFilter(event) {
    const { name, value } = event.target
    setFilters((current) => ({ ...current, [name]: value }))
  }

  function submitFilters(event) {
    event.preventDefault()
    const next = {}
    for (const [key, value] of Object.entries(filters)) {
      if (value.trim()) next[key] = value.trim()
    }
    next.page = '1'
    setSearchParams(next)
  }

  function changePage(page) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('page', String(page))
      return next
    })
  }

  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Service directory</p>
          <h1>Browse local services</h1>
          <p>Search current listings and compare service details from approved local providers.</p>
        </div>
      </section>
      <section className="container catalog-section">
        <form className="filter-panel" onSubmit={submitFilters}>
          <div className="filter-heading">
            <h2>Find a service</h2>
            <p>Use one or more filters to narrow your search.</p>
          </div>
          <div className="filter-grid">
            <label className="field field-wide">
              <span>Service or provider</span>
              <input name="q" value={filters.q} onChange={updateFilter} placeholder="For example, home cleaning" maxLength="100" />
            </label>
            <label className="field">
              <span>Category</span>
              <select name="category" value={filters.category} onChange={updateFilter}>
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>City</span>
              <input name="city" value={filters.city} onChange={updateFilter} placeholder="Enter a city" maxLength="100" />
            </label>
            <label className="field">
              <span>Minimum price</span>
              <input name="minPrice" type="number" min="0" step="0.01" value={filters.minPrice} onChange={updateFilter} placeholder="Any" />
            </label>
            <label className="field">
              <span>Maximum price</span>
              <input name="maxPrice" type="number" min="0" step="0.01" value={filters.maxPrice} onChange={updateFilter} placeholder="Any" />
            </label>
            <label className="field">
              <span>Minimum experience</span>
              <input name="minExperience" type="number" min="0" max="70" step="1" value={filters.minExperience} onChange={updateFilter} placeholder="Any" />
            </label>
            <label className="field">
              <span>Sort by</span>
              <select name="sort" value={filters.sort} onChange={updateFilter}>
                <option value="newest">Recently listed</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="experience-desc">Most experienced</option>
                <option value="experience-asc">Least experienced</option>
              </select>
            </label>
          </div>
          <div className="filter-actions">
            <button className="button" type="submit">Apply filters</button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setFilters({ q: '', city: '', category: '', minPrice: '', maxPrice: '', minExperience: '', sort: 'newest' })
                setSearchParams({})
              }}
            >
              Clear filters
            </button>
          </div>
        </form>
        <div className="results-heading">
          <div>
            <h2>Available services</h2>
            {!state.loading && !state.error && (
              <p>{state.pagination?.total ?? 0} listings found</p>
            )}
          </div>
        </div>
        <PageState
          loading={state.loading}
          error={state.error}
          empty={{
            title: 'No services match these filters',
            message: 'Try another search or clear your filters. New listings appear as approved providers publish services.',
            action: <button className="button button-secondary" type="button" onClick={() => setSearchParams({})}>Clear filters</button>,
          }}
          isEmpty={state.services.length === 0}
        >
          <div className="service-grid">
            {state.services.map((service) => <ServiceCard service={service} key={service.id} />)}
          </div>
          {state.pagination?.totalPages > 1 && (
            <Pagination
              page={state.pagination.page}
              totalPages={state.pagination.totalPages}
              onChange={changePage}
            />
          )}
        </PageState>
      </section>
    </main>
  )
}

function ProvidersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [state, setState] = useState({ providers: [], pagination: null, loading: true, error: '' })

  useEffect(() => {
    let active = true
    api.get('/providers', { params: Object.fromEntries(searchParams.entries()) })
      .then(({ data }) => {
        if (active) setState({ providers: data.providers, pagination: data.pagination, loading: false, error: '' })
      })
      .catch((error) => {
        if (active) setState({ providers: [], pagination: null, loading: false, error: getErrorMessage(error) })
      })

    return () => {
      active = false
    }
  }, [searchParams])

  function submitSearch(event) {
    event.preventDefault()
    const term = search.trim()
    setSearchParams(term ? { q: term } : {})
  }

  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Local professionals</p>
          <h1>Meet service providers</h1>
          <p>Explore approved local providers and the work they do.</p>
        </div>
      </section>
      <section className="container catalog-section">
        <form className="provider-search" onSubmit={submitSearch} role="search">
          <label className="visually-hidden" htmlFor="provider-search">Search providers by name or city</label>
          <input
            id="provider-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search providers by name or city"
            maxLength="100"
          />
          <button className="button" type="submit">Search providers</button>
        </form>
        <PageState
          loading={state.loading}
          error={state.error}
          empty={{
            title: 'No approved providers found',
            message: 'Provider profiles appear here after they are approved. Please check back later.',
          }}
          isEmpty={state.providers.length === 0}
        >
          <div className="provider-grid">
            {state.providers.map((provider) => <ProviderCard provider={provider} key={provider.id} />)}
          </div>
          {state.pagination?.totalPages > 1 && (
            <Pagination
              page={state.pagination.page}
              totalPages={state.pagination.totalPages}
              onChange={(page) => setSearchParams((current) => {
                const next = new URLSearchParams(current)
                next.set('page', String(page))
                return next
              })}
            />
          )}
        </PageState>
      </section>
    </main>
  )
}

function ServiceCard({ service }) {
  return (
    <article className="service-card">
      <div className="service-card-top">
        <span className="category-tag">{service.categoryName}</span>
        <span className="verified-label">Approved provider</span>
      </div>
      <h3>{service.name}</h3>
      <p className="card-description">{service.description || 'Contact the provider for service details.'}</p>
      <div className="service-meta">
        <span>{service.providerName}</span>
        <span>{service.city || 'Location not listed'}</span>
      </div>
      <div className="service-meta">
        <span>{service.experience} years experience</span>
        <strong>{formatPrice(service.price)} <small>{formatPricingType(service.pricingType)}</small></strong>
      </div>
      <Link className="card-link" to={`/providers/${service.providerId}`}>View provider <span aria-hidden="true">→</span></Link>
      <Link className="button service-book-button" to={`/bookings/new?serviceId=${service.id}`}>Book this service</Link>
    </article>
  )
}

function ProviderCard({ provider }) {
  return (
    <article className="provider-card">
      <div className="provider-card-heading">
        <span className="provider-initials" aria-hidden="true">{getInitials(provider.name)}</span>
        <div>
          <h3>{provider.name}</h3>
          <p>{provider.city || provider.serviceArea || 'Location not listed'}</p>
        </div>
      </div>
      <span className="verified-label">Verified provider</span>
      <p className="card-description">{provider.description || 'Local professional on ServeEase.'}</p>
      <div className="provider-details">
        <span>{provider.experience} years experience</span>
        <span>{provider.serviceCount} {provider.serviceCount === 1 ? 'service' : 'services'}</span>
      </div>
      {provider.categories?.length > 0 && (
        <div className="tag-list">
          {provider.categories.map((category) => <span className="category-tag" key={category}>{category}</span>)}
        </div>
      )}
      <Link className="card-link" to={`/providers/${provider.id}`}>View profile <span aria-hidden="true">→</span></Link>
    </article>
  )
}

function ProviderPage() {
  const { id } = useParams()
  return <ProviderProfile key={id} id={id} />
}

function ProviderProfile({ id }) {
  const [state, setState] = useState({ provider: null, services: [], reviews: [], loading: true, error: '' })

  useEffect(() => {
    let active = true
    api.get(`/providers/${id}`)
      .then(({ data }) => {
        if (active) {
          setState({
            provider: data.provider,
            services: data.services,
            reviews: data.reviews,
            loading: false,
            error: '',
          })
        }
      })
      .catch((error) => {
        if (active) setState({ provider: null, services: [], reviews: [], loading: false, error: getErrorMessage(error) })
      })

    return () => {
      active = false
    }
  }, [id])

  if (state.loading || state.error) {
    return (
      <main className="container profile-state">
        <PageState loading={state.loading} error={state.error} />
      </main>
    )
  }

  const { provider } = state
  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Provider profile</p>
          <h1>{provider.name}</h1>
          <p>{provider.city || provider.serviceArea || 'Local service provider'}</p>
        </div>
      </section>
      <section className="container profile-section">
        <div className="profile-layout">
          <section className="profile-panel">
            <div className="profile-heading">
              <span className="provider-initials provider-initials-large" aria-hidden="true">{getInitials(provider.name)}</span>
              <div>
                <span className="verified-label">Verified provider</span>
                <h2>{provider.name}</h2>
                <p>{provider.city || provider.serviceArea || 'Location not listed'}</p>
              </div>
            </div>
            <div className="profile-facts">
              <div><span>Experience</span><strong>{provider.experience} years</strong></div>
              <div><span>Service area</span><strong>{provider.serviceArea || provider.city || 'Not listed'}</strong></div>
            </div>
            <div className="profile-copy">
              <h3>About</h3>
              <p>{provider.description || 'This provider has not added a description yet.'}</p>
            </div>
            <div className="profile-copy">
              <h3>Contact</h3>
              <p>{provider.phone || 'Contact information is available after booking is introduced.'}</p>
            </div>
          </section>
          <section className="profile-services" aria-labelledby="profile-services-heading">
            <div className="results-heading">
              <div>
                <h2 id="profile-services-heading">Services offered</h2>
                <p>{state.services.length} current listings</p>
              </div>
            </div>
            <PageState
              loading={false}
              empty={{
                title: 'No active services listed',
                message: 'This provider has not published an active service yet.',
              }}
              isEmpty={state.services.length === 0}
            >
              <div className="service-grid service-grid-single">
                {state.services.map((service) => (
                  <article className="service-card" key={service.id}>
                    <span className="category-tag">{service.categoryName}</span>
                    <h3>{service.name}</h3>
                    <p className="card-description">{service.description || 'Contact the provider for service details.'}</p>
                    <strong>{formatPrice(service.price)} <small>{formatPricingType(service.pricingType)}</small></strong>
                    <Link className="button service-book-button" to={`/bookings/new?serviceId=${service.id}`}>Book this service</Link>
                  </article>
                ))}
              </div>
            </PageState>
            <div className="profile-copy review-note">
              <h3>Customer reviews ({state.reviews.length})</h3>
              {state.reviews.length
                ? state.reviews.map((review) => (
                    <article className="provider-panel" key={review.id}>
                      <p><strong>{review.rating}/5</strong></p>
                      <p>{review.comment}</p>
                    </article>
                  ))
                : <p>No reviews yet. Feedback from completed bookings will appear here.</p>}
            </div>
          </section>
        </div>
      </section>
    </main>
  )
}

function AboutPage() {
  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">About ServeEase</p>
          <h1>Local services, easier to find.</h1>
          <p>A practical directory connecting customers with local service professionals.</p>
        </div>
      </section>
      <section className="container text-page">
        <h2>Our purpose</h2>
        <p>ServeEase helps people discover local services with clear provider profiles, service details, and pricing. The platform is designed to make finding everyday help straightforward for customers and to give local professionals a place to present their work.</p>
        <h2>Built around useful details</h2>
        <p>Service listings are shown from the ServeEase database. Provider profiles are displayed after approval, and customer reviews are shown only when genuine feedback is available.</p>
      </section>
    </main>
  )
}

function ContactPage() {
  const { user } = useAuth()
  const [values, setValues] = useState(() => ({
    name: user?.name || '',
    email: user?.email || '',
    subject: '',
    message: '',
  }))
  const [state, setState] = useState({ submitting: false, error: '', success: false })

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setState((current) => ({ ...current, error: '', success: false }))
  }

  async function submit(event) {
    event.preventDefault()
    setState({ submitting: true, error: '', success: false })
    try {
      await api.post('/contact/messages', values)
      setValues((current) => ({
        ...current,
        subject: '',
        message: '',
      }))
      setState({ submitting: false, error: '', success: true })
    } catch (error) {
      setState({ submitting: false, error: getErrorMessage(error), success: false })
    }
  }

  return (
    <main className="page-main">
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow eyebrow-light">Contact</p>
          <h1>We are here to help.</h1>
          <p>Questions about the platform? Get in touch with the ServeEase team.</p>
        </div>
      </section>
      <section className="container text-page contact-panel">
        <h2>Send us a message</h2>
        <p>Your message will be sent to the ServeEase administrator inbox.</p>
        <form className="form-stack" onSubmit={submit}>
          <div className="form-grid">
            <label className="field">
              <span>Your name</span>
              <input name="name" value={values.name} onChange={update} maxLength="100" disabled={state.submitting} required />
            </label>
            <label className="field">
              <span>Email address</span>
              <input type="email" name="email" value={values.email} onChange={update} maxLength="150" disabled={state.submitting} required />
            </label>
            <label className="field field-span-all">
              <span>Subject</span>
              <input name="subject" value={values.subject} onChange={update} maxLength="150" disabled={state.submitting} required />
            </label>
            <label className="field field-span-all">
              <span>Message</span>
              <textarea name="message" value={values.message} onChange={update} rows="6" maxLength="5000" disabled={state.submitting} required />
            </label>
          </div>
          {state.error && <p className="form-error" role="alert">{state.error}</p>}
          {state.success && <p className="inline-status" role="status">Your message was sent. The ServeEase team will follow up by email.</p>}
          <button className="button" type="submit" disabled={state.submitting}>
            {state.submitting ? 'Sending...' : 'Send message'}
          </button>
        </form>
      </section>
    </main>
  )
}

function NotFoundPage() {
  return (
    <main className="container not-found">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <p>The page you are looking for may have moved or is not available.</p>
      <Link className="button" to="/">Return home</Link>
    </main>
  )
}

function Pagination({ page, totalPages, onChange }) {
  return (
    <nav className="pagination" aria-label="Results pages">
      <button
        className="button button-secondary"
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>
      <span>Page {page} of {totalPages}</span>
      <button
        className="button button-secondary"
        type="button"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  )
}

function formatPrice(value) {
  const amount = Number(value)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)
}

function formatPricingType(value) {
  const labels = {
    fixed: 'fixed price',
    hourly: 'per hour',
    starting_from: 'starting from',
  }
  return labels[value] || ''
}

function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')
}

export default App
