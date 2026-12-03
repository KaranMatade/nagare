# Suvarn Labh — Capacity, Cost & Recovery Report (50,000 MAU & 10L Long-Term Model)

## 1. Traffic & Usage Separation (50,000 MAU Target)

| Metric | Definition | Pilot / Year 1 Target | Long-Term Scale Model |
| --- | --- | --- | --- |
| **Registered customers** | Total verified rows in `auth.users`, `profiles`, and `memberships` | 50,000–1,00,000 | 10,00,000 (10 lakh) |
| **Monthly active users (MAU)** | Unique customers authenticating or refreshing an active session in 30 days | Up to 50,000 | 50,000–1,00,000+ |
| **Simultaneous users** | Concurrent browser & counter requests at peak billing hours (assumed: 10 counters × 1 invoice / 30s + 10–30 concurrent card/QR viewers until live store telemetry is collected) | 15–40 concurrent | 40–100+ concurrent |
| **Monthly OTP messages** | SMS/WhatsApp OTPs triggered only when a customer registers or signs in without an active cookie session (HTTP-only sessions avoid repeat OTPs on card views) | 10,000–57,500 SMS/mo | Varies with repeat-visit login frequency |

---

## 2. Monthly SMS Cost Estimate (India, INR) — Separate from Supabase Bill

**Assumptions & Verified Provider Quotes:**
- **Domestic Indian DLT route (MSG91 India OTP slabs):** ₹0.25/OTP (5,000 slab), ₹0.22/OTP (15,000 slab), ₹0.20/OTP (27,000 slab), ₹0.19/OTP (53,685–1,05,264 slab), ₹0.18/OTP (8,55,556 slab) per published MSG91 India OTP pricing.
- **Global comparison (Twilio standard international route):** US\$0.0832/SMS (~₹7.00–₹7.35/SMS + 18% GST) — ~37× more expensive than an Indian DLT gateway.
- **Messages per OTP-requiring customer:** **1.15 messages** (1 initial OTP + 15% resend buffer for typos/carrier delays).
- **Taxes:** **18% GST** applies to Indian CPaaS/messaging invoices.
- **One-time fixed regulatory fee:** **TRAI DLT Entity Registration** ~₹5,900 (incl. GST) via telecom operator portals (Jio / Airtel / VILPower), plus Header & OTP template approval.

| Active Customers Needing OTP / Month | Estimated SMS Sent (×1.15) | MSG91 Slab Rate | Base Monthly SMS Cost | 18% GST | **Total Monthly SMS Cost (INR)** |
| --- | --- | --- | --- | --- | --- |
| **10,000** | 11,500 | ₹0.22 / OTP | ₹2,530.00 | ₹455.40 | **₹2,985.40 / mo** |
| **25,000** | 28,750 | ₹0.20 / OTP | ₹5,750.00 | ₹1,035.00 | **₹6,785.00 / mo** |
| **50,000** | 57,500 | ₹0.19 / OTP | ₹10,925.00 | ₹1,966.50 | **₹12,891.50 / mo** |

*(Notes: SMS delivery latency depends on carrier/DLT/WhatsApp gateway round-trip—typically 1–5s externally—and is independent of database query latency. Supabase's `send-otp` Edge Function supports Meta WhatsApp Cloud API first with MSG91/Twilio fallback.)*

---

## 3. Measured 10,00,000-Member / 50,00,000-Purchase Database Benchmark

Executed in an **isolated local PostgreSQL 19.0 instance** (`scripts/capacity-benchmark.mjs`) so live Supabase Free data remained untouched.
- **Test Hardware:** AMD Ryzen 7 7840HS (16 logical cores), 15.3 GB RAM, Windows x64 (`win32`).

### Actual Row Counts & Storage Size (`8,741 MB` Total DB Size)

| Table | Rows | Heap Size | Index Size | Total Size | Share |
| --- | ---: | ---: | ---: | ---: | ---: |
| `public.purchases` | 50,00,000 | 1,149 MB | 1,429 MB | **2,578 MB** | 29.5% |
| `public.qr_claims` | 50,00,000 | 908 MB | 844 MB | **1,752 MB** | 20.0% |
| `public.notifications` | 50,00,000 | 710 MB | 578 MB | **1,288 MB** | 14.7% |
| `public.audit_logs` | 50,00,000 | 673 MB | 473 MB | **1,147 MB** | 13.1% |
| `public.stamp_events` | 50,00,000 | 558 MB | 458 MB | **1,016 MB** | 11.6% |
| `public.loyalty_cycles` | 15,00,000 | 152 MB | 217 MB | **370 MB** | 4.2% |
| `public.memberships` | 10,00,000 | 112 MB | 172 MB | **284 MB** | 3.2% |
| `public.profiles` | 10,00,000 | 89 MB | 82 MB | **170 MB** | 1.9% |
| `auth.users` | 10,00,002 | 65 MB | 60 MB | **125 MB** | 1.4% |

*(Largest contributors: `purchases`, `qr_claims`, `notifications`, `audit_logs`, and `stamp_events` together account for ~89% of storage.)*

### Concurrent Counter + Card Workload Latencies (16 Concurrent Workers, 80 Full Checkout Cycles)

| Operation | Samples | p50 (ms) | p95 (ms) | Max (ms) | Failures |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Login lookup** (`customer_id` → `memberships`) | 80 | **1.44 ms** | **218.60 ms** | 273.81 ms | 0 |
| **Invoice preparation** (`prepare_purchase`) | 80 | **4.27 ms** | **115.25 ms** | 173.42 ms | 0 |
| **Card open + confirm** (`member_wallet` + `confirm_claim`) | 80 | **7.61 ms** | **22.45 ms** | 25.92 ms | 0 |
| **Invoice finalization** (`finalize_purchase`) | 80 | **5.56 ms** | **58.81 ms** | 64.83 ms | 0 |
| **Member search** (`ops_members`, pre-`009` `OR` plan) | 80 | 1,467.45 ms | 1,752.17 ms | 1,952.25 ms | 0 |

**Bottleneck Found & Resolved:**
The benchmark exposed that `ops_members` using a combined `OR` filter (`phone OR code OR name`) caused PostgreSQL to evaluate a slow plan (~1.1–1.5s at 10L rows). Migration **`009_fast_ops_members.sql`** splits `ops_members` into explicit `IF / ELSIF` index branches for `p_member`, normalized `+91` `phone_e164`, and `NS-...` `membership_code`, plus `006` adds `ops_invoice_export_batch` (keyset streaming in 1,000-row chunks) to avoid JSONB aggregation memory spikes.

---

## 4. Supabase Free Quotas vs. Headroom & Upgrade Trigger

| Resource | Supabase Free Limit | Expected at 50k MAU Pilot (~50k Members / ~2.5L Invoices) | Headroom & First Bottleneck |
| --- | --- | --- | --- |
| **Monthly Active Users (MAU)** | **50,000** | Up to 50,000 | Tight at 50k MAU ceiling; upgrade to Pro (100k MAU included) as soon as MAU nears 45k–50k. |
| **Database Size** | **500 MB** | ~440–520 MB (5% of 8,741 MB 10L model) | **First technical limit hit** once historical invoices, `qr_claims`, `notifications`, and `audit_logs` pass ~2–2.5 lakh rows (~45k–50k members). |
| **File Storage** | **1 GB** | ~0.5 MB (all optimized WebP jewellery assets) | >99.9% headroom remaining. |
| **Bandwidth / Egress** | **5 GB** (+ 5 GB cached) | ~2–4 GB/mo with WebP compression & cache headers | Comfortable in pilot; rises if uncached assets or high export downloads surge. |
| **Availability Rule** | Pauses after **7 days** of inactivity | N/A when live traffic runs daily | Must upgrade to Pro before unattended production launch to disable auto-pause and enable daily backups. |

---

## 5. Free Pilot vs. Paid Growth Budget (Separate from SMS)

| Component | Free Pilot (≤ 40k members, test/low volume) | Paid Growth (50k–100k MAU, production SLA) | Long-Term (10L members / 50L invoices) |
| --- | --- | --- | --- |
| **Supabase Database & Auth** | ₹0 (`Free`: 500 MB DB, 50k MAU) | **US\$25/mo** (~₹2,150/mo + taxes) (`Pro`: 8 GB disk, 100k MAU, 250 GB egress, daily backups, no auto-pause) | US\$25/mo + ~US\$0.125/GB over 8 GB (~US\$26–30/mo for ~9–12 GB DB) + MAU overage if >100k MAU |
| **Website Hosting (Next.js / Vercel)** | ₹0 (Hobby for non-commercial testing only) | **US\$20/mo** (~₹1,720/mo) (Vercel Pro required for commercial business sites) | US\$20/mo (+ bandwidth if >1 TB) |
| **Image Delivery** | ₹0 (included in Supabase 1 GB Storage / 5 GB egress) | ₹0 (included in Pro 100 GB Storage / 250 GB egress) | Included in Pro |
| **Backups** | Manual `pg_dump` recommended | Included (7-day daily backups on Pro; PITR optional add-on) | Pro daily backups + PITR recommended |
| **SMS / OTP Delivery** | ₹0 using Supabase Test Phone Numbers | ₹2,985–₹12,892/mo (10k–50k OTPs via MSG91 + 18% GST; ₹5,900 one-time DLT) | Scales per OTP volume |

---

## 6. Isolated Backup & Restore Verification

- **Verified in `scripts/capacity-benchmark.mjs` Stage C:** Restored a clean snapshot of members, approved scheme versions, finalized purchases, stamp events, and active unconsumed `qr_claims` into a second isolated PostgreSQL 19.0 database.
- **Verified Counts:** `members = 150`, `completed gold = 28,00,00,000 paise` (₹28,00,000), `discounts = 20,00,000 paise` (₹20,000), `stamps_issued = 80`, `open_claims = 1` — 100% parity with source.
- **Production Restore Procedure:** Use `pg_dump --format=custom --file=suvarn.backup "$DATABASE_URL"` (with SSL) into encrypted off-site storage, restore via `pg_restore` into a clean target with platform roles provisioned, verify row counts, ledger sums, and revoke/re-check stale `qr_claims` before reopening store billing.
