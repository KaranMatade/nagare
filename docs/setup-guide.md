# Suvarn Labh — Setup & Operations Guide

## 1. Required Server Environment Variables

Store all credentials in server-side environment variables (`.env.local` locally; host secret manager in production). **Never** expose `SUPABASE_SERVICE_ROLE_KEY` or `AUTH_FLOW_SECRET` in client code or `NEXT_PUBLIC_*` variables.

| Variable | Required | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | Hosted Supabase project API URL (`https://irpmvzbxdfganevofqrz.supabase.co`). |
| `SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable key (`sb_publishable_...`) for server-side SSR & RPC sessions. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (for Auth/limits) | Server-only secret key (`sb_secret_...` or `service_role`) used by `take_limit`, `record_auth_diagnostic`, `POST /api/shop-visit`, and `scripts/notify.mjs`. |
| `AUTH_FLOW_SECRET` | Yes | At least 32 random bytes (base64) used to AES-256-GCM encrypt pending OTP cookies and HMAC-hash rate-limit keys. |
| `APP_ORIGIN` | Yes | Canonical site URL (`http://localhost:3000` locally, `https://...` in production) for origin validation and QR printing. |
| `BRAND_MEDIA_STORAGE` | Optional (`1`) | Set to `1` after uploading optimized hero photos to Supabase Storage (`brand-media` bucket) via `scripts/upload-brand-media.mjs`. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Optional | Used by `scripts/notify.mjs` for outbox SMS alerts when consented. |
| `WHATSAPP_PHONE_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_API_VERSION`, `WHATSAPP_TEMPLATE_NAME` | Optional | Used by `scripts/notify.mjs` for approved WhatsApp template alerts. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional | Used by `scripts/notify.mjs` for verified email alerts. |

Generate `AUTH_FLOW_SECRET`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

## 2. Connecting to Supabase (`irpmvzbxdfganevofqrz`)

1. Open **Supabase Dashboard → Project `irpmvzbxdfganevofqrz` → Project Settings → API Keys** and copy your Secret / `service_role` key into `.env.local` as `SUPABASE_SERVICE_ROLE_KEY`.
2. Database migrations `001_core` through `007_rls_initplan_and_fk_indexes` create the store, default scheme, ledger, RLS policies, scale indexes, `store_media`, and `brand-media` bucket.
3. Once `SUPABASE_SERVICE_ROLE_KEY` is in `.env.local`, upload optimized jewellery photos into Supabase Storage and enable storage serving:

```powershell
node --env-file=.env.local scripts/upload-brand-media.mjs
```

Then set `BRAND_MEDIA_STORAGE=1` in `.env.local` and restart Next.js.

## 3. Mobile OTP Setup (Development & Production)

### A. Development / Pilot Test Mode (Zero SMS Cost)
1. In **Supabase Dashboard → Authentication → Providers → Phone**, enable **Phone**.
2. Set **OTP Length** to `6`, **OTP Expiry** to `300` seconds (5 minutes), and **Minimum interval between sends** to `60` seconds.
3. Under **Test Phone Numbers and OTPs**, add designated test pairs (example: `919000000080=123456`, `919000000081=123456`, `919000000082=123456`).
4. Remove or expire test numbers before public launch.

### B. Production WhatsApp & Indian SMS OTP Setup (`send-otp` Edge Function)
The project includes a deployed `send-otp` Supabase Edge Function (`supabase/functions/send-otp/index.ts`) that verifies Supabase Auth's **Standard Webhooks** HMAC signature (`SEND_SMS_HOOK_SECRET`) and delivers OTPs via **Meta WhatsApp Cloud API** first, with **MSG91 (India DLT)** or **Twilio** automatic fallback.

1. In **Supabase Dashboard → Edge Functions → Secrets** (for `irpmvzbxdfganevofqrz`), configure:
   - `SEND_SMS_HOOK_SECRET` (generated in **Authentication → Hooks → Send SMS Hook**, format `v1,whsec_...`)
   - **For WhatsApp OTP:** `WHATSAPP_PHONE_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_OTP_TEMPLATE` (an approved Meta Authentication template accepting the 6-digit OTP), optional `WHATSAPP_OTP_LANG` (`en` or `mr`)
   - **For Indian DLT SMS fallback / primary:** `MSG91_AUTH_KEY`, `MSG91_OTP_TEMPLATE_ID` (with TRAI DLT Entity Registration ~₹5,900 one-time, Header e.g. `NAGARE`, and DLT template) — or `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`
2. In **Supabase Dashboard → Authentication → Hooks**, enable **Send SMS Hook**, point it to the `send-otp` Edge Function (`https://irpmvzbxdfganevofqrz.supabase.co/functions/v1/send-otp`), and save the generated secret into `SEND_SMS_HOOK_SECRET`.
3. In **Authentication → Providers → Phone**, ensure **Enable Phone provider** is **ON**.
4. If SMS/WhatsApp setup is incomplete, `/login` and `/join/nagare-saraf` show a safe availability notice and record a sanitized `auth_sms_diagnostic` entry in `audit_logs` without storing phone numbers or OTPs.

## 4. Owner MFA & Staff Provisioning

1. Have the owner sign up/verify their phone via `/join/nagare-saraf` (or Supabase Authentication) and attach a verified email to the same Auth user for the TOTP authenticator label.
2. From a privileged SQL session (or Supabase SQL Editor), grant owner access once (replace the UUID with the verified Auth user UUID):

```sql
insert into public.staff_memberships (user_id, store_id, role)
values ('REPLACE_WITH_VERIFIED_AUTH_USER_UUID', '00000000-0000-4000-8000-000000000001', 'owner');
```

3. Open `/admin`, complete **Authenticator App (TOTP) MFA** enrollment, then open **Scheme settings** to approve the eligible gold definition and **General settings** to publish verified shop contact details.
4. Staff accounts can then be added from **Staff management** using each staff member's verified Auth user UUID.
