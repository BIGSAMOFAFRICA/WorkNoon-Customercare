# WORKNOON Customer Support & Refund Portal

WORKNOON is a full-stack customer-support and refund-review application. Customers can review their orders, submit refund requests, chat with a Gemini-powered support assistant, and follow administrator decisions. Administrators receive a database-backed refund queue and make every final refund decision.

## Problem and goals

Refund requests need a consistent policy evaluation, clear customer communication, and a traceable human decision. WORKNOON keeps customer/order data in PostgreSQL, evaluates policy on the backend, uses Gemini for advisory analysis, and records final administrator actions with an audit trail.

## Features

- Customer registration, login, profile and order history.
- Cookie-based JWT sessions with CUSTOMER/ADMIN role checks.
- Refund submission with server-derived amounts, ownership validation, duplicate prevention, and deterministic policy evaluation.
- Asynchronous, structured Gemini refund analysis. If Gemini fails, the request remains stored and the analysis is marked failed.
- Persistent customer support conversations and customer-scoped order/refund context.
- Admin dashboard statistics, charts, activity, searchable and paginated refund queue, refund details, customer profiles, order/refund history, and audit history.
- Human approve, deny, escalate, and request-information actions.
- Persistent customer notifications with unread counts and read state.
- Synthetic data for local demonstrations.

No payment is processed by this application. An approval records a decision and amount only; it does not transfer money.

## Technology

- Frontend: React 19, TypeScript, Vite 8, Tailwind CSS 4.
- Backend: Node.js, Express 5, TypeScript, Zod.
- Data: PostgreSQL, Prisma 7, `@prisma/adapter-pg`.
- Authentication: bcrypt password hashes, JWT in an HttpOnly cookie, role-based authorization.
- AI: official `@google/genai` SDK, configured by `GEMINI_MODEL` (default `gemini-3.1-flash-lite`).
- Tests: Vitest and Supertest.

No Swagger/OpenAPI specification or lint script is currently configured. API reference is maintained below; TypeScript checks and tests are the available automated checks.

## Architecture

```text
Browser (React/Vite)
  └── /api requests (HttpOnly cookie)
      └── Express API
          ├── Authentication and role middleware
          ├── Refund policy and human review routes
          ├── Gemini chat/refund-analysis services (backend only)
          └── Prisma + PostgreSQL
```

In the Docker setup, Nginx serves the frontend and proxies `/api/*` to the backend service. The backend connects to the Compose PostgreSQL service using hostname `db`.

## Refund decision workflow

1. The authenticated customer submits an order and order-item reference, reason, and explanation. The API derives the customer from the session and the amount from the saved order item; it does not trust a client-supplied amount or customer ID.
2. The deterministic policy engine records its own outcome and triggered rules. It enforces final-sale restrictions, eligibility windows, the $500 human-review threshold, suspicious/conflicting-request checks, and safe escalation.
3. The refund request, submission audit entry, and customer notification are persisted. Its actual status is `PENDING_REVIEW` or `ESCALATED`; it is not automatically approved or denied.
4. Gemini analyzes the complaint and trusted order/product data asynchronously. Its structured output is advisory and does not update the actual status. A Gemini failure leaves the refund intact and records `FAILED`.
5. An authorized administrator may approve, deny, escalate, or request more information. Denial, escalation, and information requests require a reason. Approval is blocked when the deterministic policy denies the request.
6. Final decisions, administrator identity, timestamps, notes, audit entries, and customer notifications are written transactionally. Duplicate/conflicting final decisions receive `409 Conflict`.

The policy outcome (`policyDecisionOutcome`) and actual refund status (`decisionOutcome`) are separate fields. For example, an eligible policy result can be `APPROVED` while the actual request remains `PENDING_REVIEW` until a human administrator decides.

## Deterministic policy rules

- Final-sale products are ineligible.
- Standard products use a 30-day eligibility window; subscriptions use 14 days.
- Requests above $500 require human review.
- Suspicious, contradictory, or uncertain requests are escalated.
- Hard-denial policy results cannot be overridden by Gemini or by an administrator approving the request.

The policy implementation is in `backend/src/services/refundPolicy.ts`.

## Gemini responsibilities and limitations

- Gemini is called only from the backend. The API key is never sent to the browser.
- The chat assistant receives only the authenticated customer's recent orders and refunds.
- Prompt instructions treat customer text and model output as untrusted and disallow making or inventing decisions.
- Refund assessments are Zod-validated JSON and stored separately from the deterministic policy result.
- Gemini recommendations (`APPROVE`, `DENY`, `ESCALATE`) are advisory only.
- If chat generation fails, the user message remains persisted and the API returns `503`. If refund analysis fails, the refund remains available for human review.
- Notification updates use authenticated API polling/focus refresh; this is not a WebSocket/push-notification service.

## Database structure

The Prisma schema is `backend/prisma/schema.prisma`. Main models:

- `User`, `Customer`
- `Product`, `Order`, `OrderItem`
- `RefundRequest`, `AuditLog`
- `ChatConversation`, `ChatMessage`
- `Notification`

Prisma migrations are forward-only and preserve existing records. Do not reset the database to apply them.

## Project layout

```text
.
├── backend/
│   ├── prisma/             # Schema, migrations, seed
│   ├── src/
│   │   ├── config/         # Environment validation
│   │   ├── middleware/     # Authentication, roles, rate limits
│   │   ├── routes/         # Auth, customer, order, refund, chat, admin, notifications
│   │   └── services/       # Refund policy and Gemini services
│   └── tests/              # Unit and API integration tests
├── public/
├── src/
│   ├── components/
│   ├── context/
│   ├── pages/
│   ├── services/           # Frontend API clients
│   └── types/
├── Dockerfile.frontend
├── docker-compose.yml
└── nginx.conf
```

## Prerequisites

For local development:

- Node.js 22.12 or later and npm.
- PostgreSQL (PostgreSQL 16 is recommended).
- A Gemini API key for live Gemini responses. Without it, refund submission still works, refund analysis reports failure, and chat explains service unavailability.

Docker Desktop is **not required** for local development.

## Local installation and configuration

Install dependencies from the project root:

```powershell
npm ci
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` for your local PostgreSQL connection. The example uses a local database named `worknoon_portal`; create that database only if it does not already exist. Do not drop or reset an existing database.

Set:

```dotenv
DATABASE_URL="postgresql://<user>:<password>@localhost:5432/worknoon_portal?schema=public"
JWT_SECRET="<unique random value of at least 32 characters>"
ADMIN_EMAIL="admin@worknoon.com"
ADMIN_PASSWORD="<unique password of at least 12 characters>"
GEMINI_API_KEY="<backend-only Gemini API key>"
GEMINI_MODEL="gemini-3.1-flash-lite"
```

`PORT`, `CLIENT_ORIGIN`, and `JWT_EXPIRES_IN` have development defaults. `DATABASE_URL` is required. In production, `JWT_SECRET` must be explicitly set to a unique value; known development/example values are rejected. `COOKIE_SECURE` defaults to enabled in production. Set it to `false` only for local HTTP development; use `true` behind HTTPS.

Never commit `.env` files. `.gitignore` excludes environment files while allowing `.env.example` templates. The root `.env.example` is for Docker Compose; `backend/.env.example` is for local backend development.

## Database migrations and local demo data

Generate Prisma Client and apply development migrations:

```powershell
npm run db:generate
npm run db:migrate
```

Seed synthetic local demo data:

```powershell
npm run db:seed
```

The development seed is upsert-based and does not delete database records. It creates 15 synthetic customer accounts and sample orders. Re-running the seed updates seeded rows, including their demo passwords; do not use synthetic demo accounts in a shared or production environment.

In production mode, the seed script creates/updates only the administrator and skips synthetic customers, products, and orders. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` before running it. The administrator password must be at least 12 characters and must not be an example placeholder.

## Starting local development

Open two terminals at the project root.

Backend:

```powershell
npm run dev:server
```

Frontend:

```powershell
npm run dev
```

The frontend is served at `http://localhost:5173`, the backend at `http://localhost:4000`, and Vite proxies `/api` requests to the backend.

## Tests and checks

From the project root:

```powershell
npm test
npm run build
npm --prefix backend run typecheck
```

Focused backend tests can be run with:

```powershell
npm --prefix backend test -- tests\refundPolicy.test.ts tests\admin.test.ts
```

There is no configured lint command. Tests include policy rules, authentication/authorization, customer ownership, refund submission, admin decisions, notifications, mocked Gemini responses, and a simulated Gemini failure.

## Docker preparation and use

Docker configuration is prepared but **has not been built or run**. Runtime verification is pending Docker Desktop installation and confirmation that it is running.

Files:

- `backend/Dockerfile`
- `Dockerfile.frontend`
- `docker-compose.yml`
- `.dockerignore`
- `nginx.conf`

The Compose stack contains PostgreSQL, backend, and frontend. PostgreSQL data is stored in the named volume `worknoon_postgres_data`. Backend startup waits for PostgreSQL health, runs `prisma migrate deploy`, and creates or updates the configured administrator from `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` before starting Express. This production seed does not add synthetic customer data. Migrations are not reset. Backend `DATABASE_URL` uses `db`, not `localhost`.

After Docker Desktop is installed and running:

1. Copy the Compose template and replace every placeholder with unique local values:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Set `POSTGRES_PASSWORD`, `JWT_SECRET`, and `ADMIN_PASSWORD`. Use a URL-safe PostgreSQL password (or percent-encode reserved URL characters); do not leave example placeholders. Set `GEMINI_API_KEY` if live Gemini responses are required.
3. Validate and start the stack:

   ```powershell
   docker compose config
   docker compose up --build -d
   docker compose ps
   ```

4. Check health at `http://localhost:8080/api/health` (or the configured `FRONTEND_PORT`).
5. For a local-only demo dataset, explicitly run the seed in development mode:

   ```powershell
   docker compose exec -e NODE_ENV=development backend npm run db:seed
   ```

   This creates synthetic accounts with a shared demo password. Use only on an isolated local stack; never expose it publicly.
6. Stop services without deleting the database volume:

   ```powershell
   docker compose down
   ```

Do not use `docker compose down -v` if you need to preserve the database. For deployment behind HTTPS, configure `COOKIE_SECURE=true` and set `CLIENT_ORIGIN` to the public frontend origin. The provided Compose file is a local preparation, not a production TLS/reverse-proxy deployment.

## API reference

All endpoints are under `/api`. Authenticated requests use the HttpOnly `worknoon_session` cookie. Common errors are `400` invalid input, `401` missing/invalid session, `403` wrong role or ownership, `404` missing/other-user resource, `409` duplicate/conflicting state, `429` rate limit, and `503` temporary Gemini failure. Response examples below show the stable envelope; database records contain additional safe business fields.

### Health and authentication

| Method | URL | Auth/role | Request | Success |
|---|---|---|---|---|
| GET | `/health` | Public | — | `{ "status": "ok", "service": "worknoon-auth" }` |
| POST | `/auth/register` | Public; rate-limited | `{ fullName, email, password, company?, phone? }` | `201 { user }`; sets HttpOnly cookie. Public registration always assigns CUSTOMER. |
| POST | `/auth/login` | Public; rate-limited | `{ email, password }` | `200 { user }`; CUSTOMER only; sets cookie. |
| POST | `/auth/admin/login` | Public; rate-limited | `{ email, password }` | `200 { user }`; ADMIN only; sets cookie. |
| POST | `/auth/logout` | Public | — | `200 { message }`; clears cookie. |
| GET | `/auth/me` | Any authenticated role | — | `200 { user }`; safe session fields only. |

### Customer profile, orders, refunds, and notifications

| Method | URL | Auth/role | Request | Success |
|---|---|---|---|---|
| GET | `/customer/profile` | CUSTOMER | — | `200 { profile }` |
| PATCH | `/customer/profile` | CUSTOMER | Any of `fullName?`, `company?`, `phone?`, `location?` | `200 { profile }`; Zod validated. |
| GET | `/customer/:customerId/summary` | CUSTOMER; ID must match session user ID | — | `200 { customerId, fullName, tier }` |
| GET | `/customers/me` | CUSTOMER | — | `200 { customer }`; password hash excluded. |
| GET | `/customers/me/orders` | CUSTOMER | — | `200 { orders }`; only the session customer's orders. |
| GET | `/orders/:id` | CUSTOMER; owner only | `:id` may be internal ID or order number | `200 { order }`; other-customer order is `403`. |
| POST | `/refunds` | CUSTOMER | `{ orderId, orderItemId, reason, explanation }` | `201 { refund }`; amount and customer are server-derived. |
| GET | `/refunds/me` | CUSTOMER | — | `200 { refunds }`; own refunds only. |
| GET | `/refunds/:id` | CUSTOMER; owner only | `:id` may be ID or request number | `200 { refund }`; another customer's request is `403`. |
| GET | `/notifications/me` | CUSTOMER | — | `200 { unreadCount, notifications }`; latest 30 notifications. |
| PATCH | `/notifications/:id/read` | CUSTOMER; owner only | — | `200 { notification }`; another customer's notification is `404`. |

Refund reasons are `DAMAGED_ITEM`, `WRONG_ITEM`, `NEVER_ARRIVED`, `DUPLICATE_CHARGE`, `SUBSCRIPTION_CANCEL`, `QUALITY_ISSUE`, and `OTHER`. Explanation must be 10–2000 characters. Duplicate requests for an order item return `409`; invalid order/item references return `404`.

### Customer AI support chat

All chat routes require CUSTOMER role and are rate-limited. Conversations and messages are customer-scoped.

| Method | URL | Request | Success |
|---|---|---|---|
| GET | `/chat/conversations` | — | `200 { conversations }` |
| POST | `/chat/conversations` | Empty body | `201 { conversation }` |
| GET | `/chat/conversations/:id` | — | `200 { conversation }`; non-owned conversation is `404`. |
| POST | `/chat/conversations/:id/messages` | `{ message }` (1–2000 characters) | `200 { userMessage, assistantMessage }`; AI failure returns `503` after saving the customer message. |

### Administrator dashboard and refund review

Every endpoint in this section requires an authenticated ADMIN role.

| Method | URL | Request | Success |
|---|---|---|---|
| GET | `/admin/dashboard` | — | `200 { metrics: { totalCustomers, totalAdmins, systemStatus } }` |
| GET | `/admin/dashboard/stats` | — | `200 { stats, charts, recentActivity }`; counts and amounts come from PostgreSQL. |
| GET | `/admin/refunds` | Query: `search?`, `status=ALL\|PENDING\|APPROVED\|DENIED\|ESCALATED`, `sort=NEWEST\|OLDEST`, `page?`, `pageSize?` (1–100) | `200 { refunds, pagination }` |
| GET | `/admin/refunds/:id` | `:id` may be refund ID or request number | `200 { refund }`, including customer/order/product, AI assessment, policy fields, and audit logs. |
| PATCH | `/admin/refunds/:id/review` | `{ action, reason?, notes? }` | `200 { refund }`; actions below. |
| GET | `/admin/customers` | Query: `search?` (name/email) | `200 { customers }`; safe user fields and order/refund counts. |
| GET | `/admin/customers/:id` | `:id` may be customer ID, user ID, or email | `200 { customer, refundCounts }`; includes orders and refund/audit history. |

Review actions:

- `APPROVE`: optional reason/notes. Backend re-evaluates deterministic policy, stores the requested amount as approved, and records the administrator. It does not process a payment.
- `DENY`: `reason` required, minimum 10 characters.
- `ESCALATE`: `reason` required, minimum 10 characters; keeps the request open for human review.
- `REQUEST_INFO`: `reason` required, minimum 10 characters; escalates the request and notifies the customer.

Review bodies reject malformed actions with `400`; denied policy approvals and already-resolved/conflicting decisions return `409`. Administrator IDs and roles are taken from the authenticated session, never from the request body.

## Synthetic credentials

No shared administrator password is published. The seed uses `ADMIN_EMAIL` (default email `admin@worknoon.com`) and the password supplied in `ADMIN_PASSWORD`; set a unique value of at least 12 characters before seeding. `.env.example` contains placeholders only.

For local synthetic customer demonstrations, the seed creates accounts such as `elena.vance@northstar-ops.com` with the development-only shared password `CustomerPassword123!`. Do not reuse or expose demo accounts outside isolated development/test environments.

## Troubleshooting

- **Database connection fails:** Confirm PostgreSQL is running, the database exists, and `DATABASE_URL` uses the correct host/port/user. Local development uses `localhost`; Compose backend uses service hostname `db`.
- **Prisma cannot find `DATABASE_URL`:** Backend commands load `backend/.env`; Compose loads root `.env`. Ensure the relevant file is present and configured.
- **Admin login fails:** Use the seeded ADMIN email/password from your environment. Run the development seed only against the intended local database.
- **403 on admin routes:** Sign in through `/admin` using an ADMIN account. Customer role access remains blocked by backend middleware.
- **Gemini unavailable:** Confirm `GEMINI_API_KEY` is set in the backend environment. Refund submission remains available; failed analysis is recorded for human review. Customer chat returns a retryable service error.
- **Docker browser session does not persist over HTTP:** Local Compose defaults `COOKIE_SECURE=false`; HTTPS deployments should set it to `true` and use the matching `CLIENT_ORIGIN`.
- **Port conflict:** Change `PORT` for the local backend or `FRONTEND_PORT` for Compose, then keep `CLIENT_ORIGIN` aligned with the browser origin.
