# Suvarn Labh architecture

The Next.js App Router serves three workspaces. Public pages expose the scheme and enrollment. Customer pages recover the authenticated membership and read its ledger. The staff and owner pages require a verified store assignment. Supabase Auth verifies the phone number. PostgreSQL owns eligibility, invoiced amounts, stamps, reversals, consent and audit records.

## Delivery sequence

1. Establish the brand assets, responsive public site and shared typography.
2. Apply the store, membership and versioned scheme migrations. Configure SMS authentication and owner TOTP.
3. Add the customer wallet, history, notifications and profile.
4. Generate permanent enrollment links, opaque membership codes and single-use invoice claims.
5. Serialize purchase preparation and finalization on the membership and reward cycle.
6. Connect store-scoped billing, reports, settings and audited adjustments.
7. Deliver notifications through an in-app journal and a separately operated outbox worker.
8. Verify currency boundaries, database restrictions, concurrent billing, browser flows and the production build.
9. Configure the deployment, backup policy and store opening procedure.

## Purchase lifecycle

Staff enters the invoice reference and eligible amounts in paise. PostgreSQL locks the membership and quotes the current milestone from the latest approved scheme version. The claim table stores a SHA-256 digest. A private database secret allows authorized staff to redisplay a valid draft QR after a retry.

A customer may open the claim URL without changing the invoice. Confirmation is an authenticated write restricted to the assigned customer. After collecting payment in the shop's billing system, staff finalizes the invoice. PostgreSQL locks the card, validates the quote against committed records, consumes the claim and writes the stamp, purchase, audit and notification records together. A repeated finalization returns the completed invoice. Conflicting quotes require fresh customer confirmation.

Completed invoices retain their historical scheme version. Financial inputs are integer paise. Rounding uses half-up to the nearest paisa. A refund creates a compensating record. Cases with dependent subsequent milestones enter owner review.

## Permissions and sensitive data

Server components use the current user's Supabase session. Server actions validate user input and PostgreSQL repeats the permission checks. Only the abuse limiter, enrollment visit counter, optional notification worker and local seed use a service credential. HTTP-only session cookies, encrypted enrollment state, origin validation for writes, a nonce-based content security policy and a public-only offline fallback protect the browser boundary.

The service worker only caches the static offline document. Keep edge request logging configured to redact claim URLs and mobile identifiers. Provider credentials, database passwords and production deployment values belong in the host secret manager. The app has no payment-card fields.
