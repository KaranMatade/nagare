# Free Hosting & Security Guide — Suvarn Labh

## 1. Create Your Git Repository Safely

This workspace is not yet initialized as a Git repository. `.gitignore` already excludes `node_modules/`, `.next/`, and `.env*` (keeping only `.env.example`), so your secrets in `.env.local` will never be committed.

Run these commands inside `d:\AI Antigravati\Digital stamp\suvarn-labh`:

```powershell
git init
git status        # Verify .env.local does NOT appear in untracked files
git add .
git commit -m "Initial Suvarn Labh release"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/suvarn-labh.git
git push -u origin main
```

Use a **private** GitHub repository for your shop's production codebase.

---

## 2. Free Hosting Comparison (With Commercial Terms)

| Platform | Free Tier | Commercial Store Use? | Key Quotas / Notes |
| --- | --- | --- | --- |
| **Netlify (Starter Free)** | **₹0 / mo** | **Yes** | Supports Next.js App Router, SSR, and Server Actions. Usage-credit model (pauses on exhaustion rather than auto-charging). |
| **Cloudflare Workers (`@opennextjs/cloudflare`)** | **₹0 / mo** | **Yes** | 100,000 requests/day globally, zero egress charges. Best free high-traffic option for commercial sites. |
| **Render (Free Web Service)** | **₹0 / mo** | **Yes** | Runs `npm run build` + `npm run start` as a Node container, but sleeps after inactivity (slow first-request cold start). |
| **Vercel Hobby** | **₹0 / mo** | **No** (Personal/non-commercial testing only) | Easiest Next.js preview, but requires Vercel Pro (\$20/mo) for commercial business use. |

**Recommended Free Launch Stack for Testing / Early Store Pilot:**
- **Frontend & Server Actions:** **Netlify Free** (or **Cloudflare Workers via OpenNext**) — commercially allowed at ₹0.
- **Database, Auth & Storage:** Your connected **Supabase Free** project (`irpmvzbxdfganevofqrz` — 50,000 MAU, 500 MB DB, 1 GB Storage, 5 GB Egress).
- **Zero-Cost Authentication:**
  - **Continue with Google:** ₹0/month up to 50,000 MAU (requires free Google Cloud OAuth Client ID + Secret in Supabase Dashboard → Authentication → Providers → Google).
  - **Email OTP:** Free with custom SMTP (e.g., **Brevo** free tier: 300 emails/day ≈ 9,000/mo, or **Resend** free tier: 3,000 emails/mo). Note: Supabase's built-in mailer only sends to organization team emails at ~2–4 emails/hr.

---

## 3. Step-by-Step Free Deploy on Netlify

1. Push your code to a private GitHub repo (Section 1).
2. Sign in to [Netlify](https://app.netlify.com) → **Add new site → Import an existing project** → choose your `suvarn-labh` repo.
3. Build settings:
   - **Build command:** `npm run build`
   - **Publish directory:** `.next` (Netlify automatically detects Next.js and installs its OpenNext/Next.js runtime).
4. Under **Site configuration → Environment variables**, add:
   - `SUPABASE_URL` = `https://irpmvzbxdfganevofqrz.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY` = your `sb_publishable_...` key
   - `SUPABASE_SERVICE_ROLE_KEY` = your secret / `service_role` key from Supabase Dashboard
   - `AUTH_FLOW_SECRET` = 32+ random bytes base64 (`node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`)
   - `APP_ORIGIN` = `https://your-site-name.netlify.app` (or your custom HTTPS domain)
   - `BRAND_MEDIA_STORAGE` = `1` (after running `node --env-file=.env.local scripts/upload-brand-media.mjs`)
5. Update **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** `https://your-site-name.netlify.app`
   - **Redirect URLs:** add `https://your-site-name.netlify.app/auth/callback` and `https://your-site-name.netlify.app/**`

---

## 4. Security Controls Built Into Suvarn Labh

- **Zero production npm vulnerabilities:** Verified with `npm audit --omit=dev` (`0 vulnerabilities`).
- **HTTP Security Headers & Strict CSP:** `src/proxy.ts` issues a per-request cryptographic nonce CSP (`object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`) and `Cache-Control: private, no-store` on dynamic routes. `next.config.ts` enforces `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and camera-only `Permissions-Policy`.
- **Database Row-Level Security (RLS):** Every table in `public` has RLS enabled and explicit `GRANT`/`REVOKE` boundaries; all customer, staff, and owner writes go through `SECURITY DEFINER` RPCs with locked `search_path`.
- **Owner TOTP MFA (`aal2`) Enforcement:** PostgreSQL `is_operator()` refuses owner actions (`scheme`, `refunds`, `staff`, `exports`) unless the session JWT carries `aal2`.
- **Atomic Stamp Idempotency & CSV Safety:** `prepare_purchase` and `finalize_purchase` lock the membership and cycle inside one transaction with `idempotency_key`; `/admin/export` neutralizes CSV spreadsheet formula prefixes (`=`, `+`, `-`, `@`).
- **Signed Webhook OTP Hook:** `supabase/functions/send-otp/index.ts` verifies Supabase Auth's Standard Webhooks HMAC signature (`SEND_SMS_HOOK_SECRET`) before sending WhatsApp/SMS OTPs.

### Before Opening to Public Customers
1. Remove any **Test Phone Numbers & OTPs** in Supabase Dashboard → Authentication → Providers → Phone.
2. Enable **Supabase Auth Rate Limits** and keep `SUPABASE_SERVICE_ROLE_KEY` strictly in server env vars (never `NEXT_PUBLIC_`).
3. Configure **Supabase Pro (\$25/mo)** before unattended store production so your project never auto-pauses after 7 days of inactivity and receives automated daily backups.
