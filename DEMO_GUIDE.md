# WORKNOON Demonstration Guide

This guide uses seeded synthetic data and does not claim that a refund payment is transferred. A human administrator records the refund decision; actual payment processing is outside this application.

## 1. Start the local application

Prerequisites: Node.js 22.12+, npm, PostgreSQL, and a configured backend environment.

From the project root in PowerShell:

```powershell
npm ci
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` with the local `DATABASE_URL`, a unique `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally `GEMINI_API_KEY`. Set `GEMINI_MODEL=gemini-3.1-flash-lite`.

Apply migrations and seed the local demonstration records:

```powershell
npm run db:generate
npm run db:migrate
npm run db:seed
```

In separate terminals:

```powershell
npm run dev:server
```

```powershell
npm run dev
```

Open `http://localhost:5173`. Check backend health at `http://localhost:4000/api/health`.

## 2. Sign in as a synthetic customer

- Email: `elena.vance@northstar-ops.com`
- Development-only seeded password: `CustomerPassword123!`

This shared password is only for local synthetic accounts. Never use it in production or shared environments.

## 3. Inspect orders and ask the support assistant

1. Review the customer dashboard's synthetic order history.
2. Open **AI Customer Support** from the navigation or floating launcher.
3. Ask a policy or order question, such as “Is my delivered desk lamp within the refund window?”
4. Observe the customer/assistant message bubbles and typing state. Conversations persist in PostgreSQL and can be reopened after refresh.
5. The assistant can explain policy and account context, but cannot approve or deny refunds. A missing Gemini key should produce a service-unavailable message rather than a fabricated AI response.

## 4. Submit a refund and review its analysis

1. Choose **Request a Refund**.
2. Select an order item and enter a reason and a clear explanation.
3. Submit once. The server validates ownership, derives the amount from the order item, applies deterministic policy, saves the request, and triggers Gemini analysis asynchronously.
4. The portal opens the existing AI Support chat and sends a refund-specific acknowledgement prompt. The request remains pending human review; the AI reply is advisory.
5. In **My Requests**, confirm the refund status. Open notifications to see the submission notification.

If Gemini is unavailable, the request remains saved and visible; its AI analysis is marked failed and an administrator can still review it.

## 5. Sign in as administrator

Open `/admin`. The synthetic admin email defaults to `admin@worknoon.com` unless `ADMIN_EMAIL` is configured. The password is the value you set in `ADMIN_PASSWORD` before running the seed; there is no shared admin password in this guide.

1. Check the overview for database-backed statistics and recent audit activity.
2. Open **Refund Management**. Search by customer/email/request ID; filter by status and sort/paginate the queue.
3. Open a request to inspect its complaint, product/order details, AI assessment, policy outcome, current status, and audit history.
4. Use **Approve**, **Deny**, **Escalate**, or **Request information**. Rejection, escalation, and information requests require a reason. Confirm the action.
5. Verify the decision, administrator identity, audit event, and customer notification.

The policy engine can prevent an approval where policy says the item is ineligible. A successful approval records an amount and status only; it does not initiate a payment transfer.

## 6. Return to the customer and inspect notification

Sign out of the admin account, sign in as the same customer, and open the notification bell. The decision notification should explain whether the refund was approved, rejected, escalated, or requires more information. Mark it read and confirm the unread count changes.

## 7. Policy and failure demonstrations

### Eligible request

Choose a non-final-sale product inside its eligibility window. The policy assessment may be eligible, but the actual status remains `PENDING_REVIEW` until an administrator acts. The administrator can then approve it.

### Final-sale restriction

Choose an item marked **Final Sale** (for example, the seeded clearance cable if it has no prior refund). The deterministic assessment includes `FINAL_SALE_INELIGIBLE`; administrators cannot approve it. A human rejection reason is required to record the final outcome.

### Request above $500

Use order `WN-90650` (the seeded $650 display system). The policy triggers `HIGH_VALUE_REQUIRES_HUMAN_REVIEW` and the actual status is `ESCALATED`. Gemini may recommend any advisory action; the authorized administrator makes the final decision.

### Suspicious or conflicting explanation

For a non-final-sale order item that has not already been refunded, explain a contradiction (for example, choose “damaged” but state that the item is in perfect condition). The deterministic policy should flag the conflict and escalate it. Existing test coverage also checks suspicious phrases and conflicting reasons.

### Gemini API failure

For a local-only test, temporarily unset `GEMINI_API_KEY` in `backend/.env` or use the mocked failure test:

```powershell
npm --prefix backend test -- tests\refundAiFailure.test.ts tests\geminiMock.test.ts
```

Restart the backend after changing its environment. A refund request should still be stored; the AI analysis is marked failed, the application stays available, and human review remains possible. Restore the API key after the demonstration if live AI chat is needed again.

## 8. Automated checks

From the project root:

```powershell
npm test
npm run build
npm --prefix backend run typecheck
```

No screenshots or live provider outcomes are asserted in this guide. Gemini mock tests validate structured responses and simulated failures without depending on external API availability.

## 9. Docker status

Docker files are prepared, but Docker Desktop runtime verification is **pending installation and user confirmation**. Do not run containers until Docker Desktop is installed and running. After confirmation, follow the Docker instructions in `README.md`.
