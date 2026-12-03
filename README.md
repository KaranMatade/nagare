# Suvarn Labh · Nagare Saraf & Sons

Suvarn Labh issues digital stamps for verified gold purchases. Customers join by phone, show their membership QR, confirm invoices and track their savings. Staff prepares purchases and finalizes them after payment. Owners approve scheme versions and operate the store through a separate administration portal.

## Run locally

Use Node 22.13 or newer. Run these commands in the suvarn-labh directory.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:3000. Public pages can be previewed before connecting a backend. For enrollment, billing and administration, start a local Supabase stack with Docker and the Supabase CLI, or connect a dedicated Supabase project.

1. For a fresh local stack run `supabase start` from this directory. For a hosted project run `supabase link --project-ref YOUR_PROJECT_REF`, inspect `supabase db push --dry-run`, then run `supabase db push`. Migrations create the store, default scheme and transaction ledger.
2. Populate `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Use the matching values from the local CLI or the hosted project's settings. The service key is used server-side for throttling and visit accounting. Generate `AUTH_FLOW_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Set `APP_ORIGIN` to the public HTTPS origin when deploying.
3. Enable phone sign-in in Supabase Auth. Configure a supported SMS provider, a six-digit OTP, five-minute expiry and a 60-second resend interval. Configure provider and gateway delivery limits. Enable authenticator-app MFA for owners. Restart Next after changing environment variables.
4. Verify the owner's phone with the enrollment flow and attach their verified email to the same Supabase Auth user. The TOTP issuer uses that email as the authenticator account label. Copy the verified Auth user UUID from your project's Authentication dashboard. From a privileged database session run the following once, replacing the placeholder.

```sql
insert into public.staff_memberships (user_id, store_id, role)
values ('REPLACE_WITH_VERIFIED_AUTH_USER_UUID', '00000000-0000-4000-8000-000000000001', 'owner');
```

5. Open /admin, enroll an authenticator, then approve the eligible gold definition and rates in Scheme Settings. Supply verified contact information in General Settings. The default production seed has no approvals, customer accounts or purchase records.
6. For disposable local identities run `node --env-file=.env.local tests/local-supabase.mjs` against a local stack only. The fixture creates staff and owner accounts for numbers ending in 0081 and 0082. Configure local Supabase test OTP mappings separately. Keep test mappings confined to the development Auth service.

## Deploy and verify

Set the Vercel project root to `suvarn-labh`, select the Next.js framework preset, and configure the server environment variables for that environment. Set the Supabase Auth site URL and permitted redirects to the deployment origin. Run migrations before directing customers to the deployment. Configure HTTPS, redact raw claim URLs in platform access logs, then confirm enrollment, staff payment finalization, MFA, refund handling and recovery on staging before releasing the shop QR.

```sh
npm run db:types
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm audit
```

See the Playwright configuration for browser selection. Installing Chromium with `npx playwright install chromium` supplies a browser on machines without a local Chrome installation. Financial and permission tests use a disposable migrated PostgreSQL catalog. The concurrency test uses two separate native PostgreSQL connections.

## Notifications

In-app notices are committed with the ledger. To enable external delivery, configure the corresponding credentials in the environment template. Run `node --env-file=.env.local scripts/notify.mjs` from a scheduled worker with those secrets. Each invocation processes up to 100 jobs. The WhatsApp template must be approved for the configured language and accept no parameters. For SMS, configure the sender and registered message templates with the provider before enabling delivery. Email requires a verified address and sender domain. Check consent before enabling each channel. A worker crash during delivery leaves an uncertain outcome for reconciliation with the provider before retrying it.

## Backup and recovery

Enable managed backups and select a retention period and recovery objective with the owner. For an independent encrypted backup, use a privileged, SSL-protected PostgreSQL connection and `pg_dump --format=custom --file=suvarn.backup "$DATABASE_URL"` on a protected host. The backup contains personal information, private token-derivation keys and Auth records. Restrict access, encrypt and rotate copies. Keep deployment secrets and SMS-provider settings in the secret manager. Restore into an isolated compatible Supabase environment with its platform roles pre-provisioned. Verify Auth identities, migrations, RLS, ledger totals, audit events and notification state before reopening billing. Reconcile invoices and external deliveries after the recovery point and revoke outstanding claims before cutover.

## Project guides

- [Architecture](docs/architecture.md)
- [Owner and billing guide](docs/owner.md)
- [API and data boundaries](docs/api.md)
- [Supabase mobile OTP configuration](https://supabase.com/docs/guides/auth/phone-login)
- [Desktop preview](docs/preview/desktop.png) and [mobile preview](docs/preview/mobile.png)

