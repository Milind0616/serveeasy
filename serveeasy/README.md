# ServeEase

ServeEase is a service-booking and management portal for customers and local service providers. The React frontend uses a MySQL-backed Express API for authentication, service discovery, booking, provider management, administrator tools, reviews, and contact messages.

## Project structure

```text
serveeasy/
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── scripts/seedAdmin.js
│   └── src/
│       ├── app.js
│       ├── config/auth.js
│       ├── config/database.js
│       ├── controllers/authController.js
│       ├── controllers/healthController.js
│       ├── middleware/authenticate.js
│       ├── middleware/authorize.js
│       ├── middleware/errorHandler.js
│       ├── models/
│       ├── routes/authRoutes.js
│       ├── routes/apiRoutes.js
│       └── server.js
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── src/
│   │   ├── services/api.js
│   │   ├── App.jsx
│   │   └── ...
│   └── vite.config.js
├── .gitignore
└── README.md
```

## Requirements

- Node.js 20.19+ or 22.12+ (Node.js 24 is also supported)
- npm
- MySQL 8.0 or later, running locally

## Install

From this project directory:

```powershell
npm --prefix frontend install
npm --prefix backend install
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Create the database once using a MySQL client:

```sql
CREATE DATABASE IF NOT EXISTS serveeasy;
```

Edit `backend/.env` and set `MYSQL_PASSWORD` to the password for the MySQL user configured there. The default local settings use the `root` user at `127.0.0.1:3306` and the `serveeasy` database. Never commit `.env` files or place database credentials in frontend environment variables.

## Run locally

Open two terminals in this directory:

```powershell
npm --prefix backend run dev
```

```powershell
npm --prefix frontend run dev
```

Open the Vite URL printed in the frontend terminal (normally `http://localhost:5173`). Vite proxies `/api` requests to the Express server on port 5000.

## Deploy separately (Vercel + Render)

The frontend and API are deployed as separate services. The API also needs a reachable MySQL 8 database. A hosted Railway MySQL service is one option; any MySQL provider that allows connections from Render can be used. Keep the database and API in nearby regions when possible, and use the database provider's public connection endpoint because Render cannot use another provider's private network. Do not put database credentials in Vercel or frontend variables.

### 1. Create the production database

Create a MySQL 8 database with your chosen provider. Record its host, port, database name, username, and password. The database user must be allowed to create and alter tables because the API initializes its schema at startup. Restrict database access to the API host where the provider supports it.

### 2. Deploy the API on Render

Create a **Web Service** from the Git repository with these settings:

- Root Directory: `serveeasy/backend`
- Build Command: `npm ci`
- Start Command: `npm start`
- Health Check Path: `/api/health`

Add these environment variables to the Render service:

| Variable | Value |
| --- | --- |
| `MYSQL_HOST` | Host from your MySQL provider |
| `MYSQL_PORT` | Port from your MySQL provider (usually `3306`) |
| `MYSQL_DATABASE` | Production database name |
| `MYSQL_USER` | Database username |
| `MYSQL_PASSWORD` | Database password |
| `JWT_SECRET` | A private random secret of at least 32 bytes |
| `FRONTEND_URL` | Your Vercel production URL; set after deploying the frontend |

You can generate a JWT secret locally with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Set the secret as a Render environment variable; do not commit it. Render supplies `PORT` automatically. The API creates its tables and standard categories when it connects to the database.

### 3. Deploy the frontend on Vercel

Import the same Git repository as a Vercel project and set:

- Root Directory: `serveeasy/frontend`
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`

Add this Vercel environment variable for the Production environment:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://<your-render-service>.onrender.com/api` |

Replace the example hostname with the Render service URL. This value is included in the frontend build, so redeploy the frontend after changing it. The `vercel.json` rewrite lets React Router serve nested routes on direct navigation and refresh.

### 4. Connect and verify the services

Copy the Vercel production URL (without a trailing slash) into Render's `FRONTEND_URL`, then redeploy the API. Open `https://<your-render-service>.onrender.com/api/health`; it should return `{"status":"ok","database":"connected"}`. Then open the Vercel URL and test registration, login, and API-backed pages.

For administrator access, run the one-time `npm run seed:admin` command from the backend using the production database settings and temporary `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and `ADMIN_PASSWORD` values. Remove those temporary values afterward. Never create an administrator through public registration.

## Authentication configuration

Set `JWT_SECRET` in `backend/.env` to a private random value of at least 32 bytes. A random secret has already been added to the local ignored `.env` for this workspace. Do not commit it. For another local environment, PowerShell can generate one with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Use that value for `JWT_SECRET`. `JWT_EXPIRES_IN` defaults to `1d`. Never create an admin via the public registration endpoint. To seed the initial admin, add `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and a strong `ADMIN_PASSWORD` to the ignored `backend/.env`, then run `npm --prefix backend run seed:admin`. Seeding refuses to overwrite an existing email.

## Verify Phases 1 and 2

1. Confirm the backend terminal reports `Connected to MySQL` and `ServeEase API listening on http://localhost:5000`.
2. Open `http://localhost:5000/api/health`. A successful response is:

   ```json
   { "status": "ok", "database": "connected" }
   ```

3. The frontend setup screen should report that all systems are connected.
4. Run `npm --prefix frontend run build` to verify the frontend production build.
5. Run `npm --prefix backend test` to execute backend validation tests.
6. If MySQL is unavailable or its credentials/database are not configured, the backend exits with an explicit startup error rather than claiming a successful connection.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Reports backend and MySQL connection status |
| POST | `/api/auth/register` | Registers a customer or provider, hashes its password, and returns a JWT |
| POST | `/api/auth/login` | Verifies credentials and returns a JWT |
| GET | `/api/auth/me` | Returns the authenticated account and provider profile, if applicable |
| GET | `/api/categories` | Lists active service categories |
| GET | `/api/services` | Lists active services from approved providers |
| GET | `/api/providers` | Lists approved provider profiles |
| GET | `/api/providers/:id` | Returns an approved provider's public profile, active services, and completed-booking reviews |
| GET | `/api/services/:id` | Returns an active service offered by an approved provider |
| GET | `/api/providers/:id/availability?serviceId=:id&date=YYYY-MM-DD` | Lists available one-hour starts for a service and date |
| POST | `/api/bookings` | Creates a pending booking request for the authenticated customer |
| GET | `/api/bookings/my` | Lists the authenticated customer's bookings (supports `page` and `limit`) |
| GET | `/api/bookings/:id` | Returns a booking belonging to the authenticated customer |
| PATCH | `/api/bookings/:id/cancel` | Cancels the customer's future pending or confirmed booking |
| POST | `/api/bookings/:id/review` | Saves a customer review for their completed booking |
| GET | `/api/notifications` | Lists the authenticated user's notifications and unread count; supports `page` and `limit` |
| PATCH | `/api/notifications/:id/read` | Marks one of the authenticated user's notifications as read |
| PATCH | `/api/notifications/read-all` | Marks all of the authenticated user's notifications as read |
| DELETE | `/api/notifications/:id` | Dismisses one of the authenticated user's notifications |
| GET | `/api/provider/dashboard` | Returns the authenticated provider's profile and dashboard summary |
| GET | `/api/provider/availability` | Reads the provider's weekly availability |
| PUT | `/api/provider/availability` | Replaces the provider's weekly availability |
| GET | `/api/provider/services` | Lists the provider's service listings and active categories |
| POST | `/api/provider/services` | Creates a service listing for the authenticated provider |
| PUT | `/api/provider/services/:id` | Replaces the provider's own service listing fields |
| GET | `/api/provider/bookings` | Lists the provider's bookings (supports `page`, `limit`, and `status`) |
| PATCH | `/api/provider/bookings/:id/status` | Confirms, declines, cancels, or completes the provider's booking |
| GET | `/api/admin/providers` | Lists provider applications (defaults to pending; supports `status`, `page`, and `limit`) |
| PATCH | `/api/admin/providers/:id/verification` | Approves or rejects a provider application |
| GET | `/api/admin/users` | Searches users by `q` (name, email, or phone); supports `role`, `status`, `page`, and `limit` |
| PUT | `/api/admin/users/:id/status` | Activates or deactivates a user account without deleting records |
| GET | `/api/admin/contact-messages` | Lists contact messages; supports `status`, `page`, and `limit` |
| PATCH | `/api/admin/contact-messages/:id/read` | Marks an administrator inbox message as read |
| POST | `/api/contact/messages` | Submits a message to the administrator inbox |

Send a JSON body and `Content-Type: application/json` to the registration and login endpoints. Registration requires `name`, `email`, `phone`, `password`, `confirmPassword`, and `role`.

- For `role: "customer"`, also send `address`, `city`, and `pincode`.
- For `role: "provider"`, also send `address`, `city`, `serviceCategory`, `servicesOffered` (an array), `experience` (a number), `description`, and `servicePricing` (a number). `profileImage` is an optional HTTP(S) URL.
- Login accepts `email` and `password`.

Registration and login return the public `user` and a signed `token`; provider responses also include `providerProfile`. Send the token in the HTTP `Authorization` header using the `Bearer` scheme when calling `/api/auth/me`. This endpoint returns the current public user and, for providers, their profile.

Provider dashboard endpoints require a provider JWT. `PUT /api/provider/availability` accepts a `days` array containing exactly one entry for each weekday, with `dayOfWeek`, boolean `enabled`, and `startTime`/`endTime` (`HH:MM`) when enabled. A weekday supports one availability window. `POST /api/provider/services` and `PUT /api/provider/services/:id` accept `name`, `description`, `categoryId`, `price`, `pricingType` (`fixed`, `hourly`, or `starting_from`), and optional boolean `isActive`. The `PUT` endpoint only updates a service owned by the authenticated provider. `GET /api/provider/bookings` accepts `status=pending|confirmed|completed|cancelled|rejected` plus `page` and `limit`. Booking status updates send `status` and, for declines or cancellations, a required `reason`. A pending request may be confirmed, declined, or cancelled; a confirmed appointment may be cancelled or marked completed after its scheduled end.

Administrator accounts are created only through the environment-configured seed script (`npm --prefix backend run seed:admin`); public registration cannot create administrators. Administrators sign in at `/login` and are redirected to `/admin/dashboard`. The provider review screen can list pending, approved, rejected, or all applications. Approving a profile makes it eligible for public discovery, but the provider must also have at least one active service listing before they appear in customer search. The admin user-management screen searches by name/email/phone and filters by role or account status. Account deactivation is reversible and does not delete booking history; the affected user can no longer sign in, and inactive providers disappear from public discovery. An administrator cannot deactivate their own account or the last active administrator.

Registration accepts only `customer` and `provider` roles; it cannot create admins. Provider accounts begin with `pending` verification. Auth routes are rate limited (10 attempts per 15 minutes by default; configurable through the backend environment variables). User email addresses have a unique database index, and provider registration inserts the user and provider profile in one MySQL transaction. Password hashes are never included in API responses. JWT-protected requests reload the account from MySQL, so inactive users cannot keep accessing protected resources with an old token.

The backend initializes the tables used by accounts, categories, provider profiles, services, availability, appointments, reviews, contact messages, and notifications when it starts. It inserts the standard service categories only when they are missing. Customers can submit one rating and review per completed booking; provider profiles display persisted reviews. Public Contact form submissions are stored in MySQL, rate-limited, and available to administrators in the dashboard inbox.

Notifications are stored in MySQL and delivered in-app when booking requests are created, booking status changes, provider verification is completed, or an administrator changes an account's active status. Signed-in users see their unread count in the header and can read, mark, or dismiss messages at `/notifications`. Notification routes are scoped to the authenticated user; they do not send email, SMS, or push messages.

Catalog endpoints support `page` and `limit` pagination. Service and provider lists also support `q`, `city`, `category` (category ID), `minPrice`, `maxPrice`, and `minExperience`. Services accept `sort=newest|price-asc|price-desc|experience-asc|experience-desc`; providers accept `sort=newest|experience-asc|experience-desc`. Limits are capped at 50 results per page. The provider directory includes approved, active accounts; the service directory includes only active services from approved providers. Provider details do not expose account email or address; only public profile details and active services are returned. Genuine reviews are shown only when present.

The `users` and `provider_profiles` tables use the existing ServeEase schema (`user_id`/`full_name` and `provider_id`/`experience_years`). Startup adds only the provider-profile columns required by the new registration model; it does not drop or replace existing user, service, or booking data.

The Phase 3 UI includes the responsive home page, category browsing, searchable/filtered services, provider directory, provider profile, About, and Contact pages. Catalog data is read from MySQL rather than hardcoded. The current database has categories but no active services or approved providers, so the public pages show explicit empty states until real listings are added and approved.

The Phase 4 UI adds customer registration and sign-in, protected booking and booking-history pages, availability selection, booking detail, and cancellation. Booking requests always use the selected active service's provider and server-side price; client-supplied provider, price, or status values are ignored. Appointments last 60 minutes, and availability comes from the provider's `provider_availability` rows. A booking must fit entirely inside an available window and cannot overlap another pending or confirmed appointment. The API serializes booking creation per provider inside a MySQL transaction to prevent simultaneous requests from taking the same slot. Customers may cancel only their own future pending or confirmed bookings; cancelled bookings release the time slot.

The Phase 5 provider dashboard includes provider account registration and sign-in, an overview, weekly availability editing, service listing management, and incoming booking management. The administrator dashboard includes a provider application review screen to approve or reject accounts. Provider registration remains pending until an administrator approves the profile; unapproved providers can prepare their schedules and listings, but they do not appear publicly or accept customer bookings. Weekly availability replaces the provider's rows in the existing `provider_availability` table within a transaction; each weekday can be enabled with one start/end window. Customers can book hourly starts fully contained in the saved window. Provider service updates are scoped to the authenticated provider and use soft visibility (`is_active`) rather than deleting records referenced by appointments. Booking responses are also provider-scoped: pending requests may be confirmed, declined, or cancelled; confirmed appointments may be cancelled or marked completed only after their scheduled end. Declines and cancellations require a reason. Status transitions are checked while the booking row is locked.

The backend includes JSON parsing, CORS restricted to `FRONTEND_URL`, Helmet security headers, a JSON 404 response, and centralized error handling. Phase 2 creates the `users` and `provider_profiles` tables automatically when the backend starts.
