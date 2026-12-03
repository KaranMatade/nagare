# API guide

Browser clients use Next.js server actions and the authenticated routes. The app server forwards the current Supabase session to PostgreSQL. The browser cannot set a discount rate or stamp number. Monetary parameters use integer paise.

| Operation | Inputs and result |
| --- | --- |
| public_scheme | Store slug. Returns public contact details and scheme terms. |
| enroll_member | Verified phone session, store slug, full name, marketing preference and language. Returns the unique membership ID. |
| prepare_purchase | Staff session, store ID, member ID, invoice reference, eligible gold, making charges and request UUID. Returns the draft ID, short-lived claim code and calculated quotation. Reuse the request UUID when retrying the same draft. |
| preview_claim | Assigned member session and code. Returns the current quotation. |
| confirm_claim | Assigned member session and code. Records customer confirmation. |
| finalize_purchase | Authorized staff session and purchase ID after payment verification. Returns completed status. |
| cancel_purchase | Staff session and draft ID. Revokes the outstanding claim. |
| refund_purchase | Owner session, store, original purchase, refunded eligible gold, reason and request UUID. Returns the adjustment outcome. |
| member_wallet | Owner of the membership and optional cycle number. Returns stamps, savings and purchase summary. |
| ops_report | Authorized owner, store ID and time interval. Returns aggregated business metrics. |

Use /join/[storeSlug]?src=qr for shop enrollment. A visit recorded through POST /api/shop-visit only counts traffic. /claim/[token] opens an invoice for the assigned authenticated member. The confirmation and finalization steps are separate writes. /admin/export streams the authorized report as CSV. Generated table and RPC types are in src/types/database.ts. The SQL migrations define exact arguments, constraints, permissions and failure conditions.

