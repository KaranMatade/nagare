import Link from 'next/link'
import QRCode from 'qrcode'
import { ActionForm, StoreQR } from './client'
import {
  Badge,
  CheckField,
  Empty,
  Hidden,
  Input,
  KeyValues,
  Pagination,
  Panel,
  Table,
  type PageProps,
} from './common'
import {
  appOrigin,
  dataOrThrow,
  field,
  money,
  pageNo,
  schemeInfo,
  storeInfo,
  time,
} from '@/lib/operations/data'

export async function Scheme({ op, base }: PageProps) {
  const { scheme, version: v } = await schemeInfo(op)
  return (
    <Panel
      title="Scheme version"
      aside={<Badge value={v.approved_by ? 'approved' : 'pending'} />}
    >
      <p>
        Approved changes apply to future quotes. Existing invoices retain their
        recorded rates.
      </p>
      <ActionForm action="scheme" base={base} label="Approve & publish version">
        <div className="op-two">
          <Input
            label="Minimum eligible gold (₹)"
            name="minimum"
            type="number"
            step=".01"
            min={0.01}
            defaultValue={v.minimum_gold_value_paise / 100}
            required
          />
          <Input
            label="Card expiry in days (blank for no expiry)"
            type="number"
            min={1}
            max={3650}
            name="days"
            defaultValue={v.expiry_days ?? ''}
          />
        </div>
        <label className="op-field">
          <span>Eligible invoiced gold definition</span>
          <textarea
            name="definition"
            required
            minLength={10}
            maxLength={1000}
            defaultValue={String(v.eligible_definition).replace(
              ' Pending owner approval.',
              '',
            )}
          />
        </label>
        <div className="op-rates">
          {(v.milestone_rates as number[]).map((r, i) => (
            <Input
              key={i}
              label={'Stamp ' + (i + 1) + ' (%)'}
              name={'rate' + i}
              type="number"
              min={0}
              max={100}
              step="1"
              defaultValue={r}
              required
            />
          ))}
        </div>
        <CheckField name="active" checked={scheme.active}>
          Accept new enrollments and eligible purchases.
        </CheckField>
        <CheckField name="restart" checked={v.restart_enabled}>
          Start a new card on the next eligible purchase after card completion.
        </CheckField>
        <CheckField name="approve" required>
          I approve these eligibility rules and making charge discounts.
        </CheckField>
      </ActionForm>
    </Panel>
  )
}
export async function Settings({ op, base }: PageProps) {
  const s = await storeInfo(op)
  const c = s.verified_contact_details as Record<string, string>
  return (
    <Panel title="Store configuration">
      <p>
        Enter verified shop details for the public contact page. Blank fields
        stay unpublished.
      </p>
      <ActionForm action="store" base={base} label="Save settings">
        <div className="op-two">
          <Input
            name="phone"
            label="Public contact number"
            type="tel"
            maxLength={30}
            defaultValue={c.phone}
          />
          <Input
            name="email"
            label="Public email"
            type="email"
            maxLength={150}
            defaultValue={c.email}
          />
        </div>
        <Input
          name="address"
          label="Shop address"
          defaultValue={c.address}
          maxLength={500}
        />
        <Input
          name="hours"
          label="Opening hours"
          defaultValue={c.hours}
          maxLength={150}
        />
        <Input
          name="ttl"
          label="Invoice claim validity (minutes)"
          type="number"
          min={2}
          max={30}
          step="1"
          required
          defaultValue={s.claim_ttl_minutes}
        />
      </ActionForm>
    </Panel>
  )
}
export async function Staff({ op, base, query }: PageProps) {
  const start = (pageNo(query) - 1) * 25
  const r = await op.client
    .from('staff_memberships')
    .select('user_id,role,status', { count: 'exact' })
    .eq('store_id', op.storeId)
    .order('role')
    .order('user_id')
    .range(start, start + 24)
  return (
    <>
      <Panel title="Store access">
        <Table
          head={['Verified user ID', 'Role', 'Access', 'Action']}
          rows={dataOrThrow(r).map((s) => ({
            key: s.user_id,
            cells: [
              <code key="id">{s.user_id}</code>,
              s.role,
              <Badge key="s" value={s.status} />,
              s.role === 'owner' ? (
                'Owner'
              ) : (
                <ActionForm
                  key="access"
                  action="staff"
                  base={base}
                  tone="secondary"
                  label={
                    s.status === 'active'
                      ? 'Deactivate access'
                      : 'Restore access'
                  }
                >
                  <Hidden name="user" value={s.user_id} />
                  <Hidden
                    name="status"
                    value={s.status === 'active' ? 'inactive' : 'active'}
                  />
                </ActionForm>
              ),
            ],
          }))}
        />
        <Pagination base={base + '/staff'} query={query} total={r.count ?? 0} />
      </Panel>
      <Panel title="Authorize billing staff">
        <p>
          Use the verified account’s Supabase Auth user ID. Staff access applies
          to this store.
        </p>
        <ActionForm base={base} action="staff" label="Grant staff access">
          <Input
            name="user"
            label="Verified user UUID"
            required
            maxLength={36}
          />
          <Hidden name="status" value="active" />
        </ActionForm>
      </Panel>
    </>
  )
}
export async function QRs({ op, base, query }: PageProps) {
  const s = await storeInfo(op),
    origin = appOrigin(),
    url = origin
      ? origin + '/join/' + encodeURIComponent(s.slug) + '?src=qr'
      : null
  const start = (pageNo(query) - 1) * 25
  const [png, svg, scan, claims] = await Promise.all([
    url ? QRCode.toDataURL(url, { margin: 4, width: 800 }) : null,
    url ? QRCode.toString(url, { type: 'svg', margin: 4 }) : null,
    op.client
      .from('enrollment_scans')
      .select('id', { count: 'exact', head: true })
      .eq('store_id', op.storeId),
    op.client
      .from('ops_claim_status')
      .select('purchase_id,status,expires_at,invoice_number', {
        count: 'exact',
      })
      .eq('store_id', op.storeId)
      .order('expires_at', { ascending: false })
      .order('purchase_id')
      .range(start, start + 24),
  ])
  if (scan.error)
    throw new Error('Enrollment analytics are temporarily unavailable.')
  const rows = dataOrThrow(claims) as unknown as {
    purchase_id: string
    status: string
    expires_at: string
    invoice_number: string
  }[]
  return (
    <>
      <Panel
        title="Permanent shop QR"
        aside={<small>{scan.count ?? 0} enrollment visits</small>}
      >
        {png && svg && url ? (
          <StoreQR
            png={png}
            svg={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)}
            url={url}
            name={s.name}
          />
        ) : (
          <Empty>
            Configure the HTTPS application origin before printing the store QR.
          </Empty>
        )}
      </Panel>
      <Panel
        title="Invoice claims"
        aside={<Link href="/admin/settings">Claim expiry settings →</Link>}
      >
        <Table
          head={['Invoice', 'Status', 'Expires (IST)', 'Action']}
          rows={rows.map((c) => ({
            key: c.purchase_id,
            cells: [
              <Link key="invoice" href={base + '/purchases/' + c.purchase_id}>
                {c.invoice_number}
              </Link>,
              <Badge key="s" value={c.status} />,
              time(c.expires_at),
              ['created', 'confirmed'].includes(c.status) ? (
                <Link key="r" href={base + '/purchases/' + c.purchase_id}>
                  Review / revoke
                </Link>
              ) : (
                '—'
              ),
            ],
          }))}
        />
        <Pagination
          base={base + '/qr-codes'}
          query={query}
          total={claims.count ?? 0}
        />
      </Panel>
    </>
  )
}
export async function Refunds({ op, base, query }: PageProps) {
  const invoice = field(query, 'invoice').toUpperCase(),
    selected = field(query, 'purchase')
  let purchase: {
    id: string
    invoice_number: string
    eligible_gold_value_paise: number
    making_charges_paise: number
  } | null = null
  if (invoice || /^[a-f0-9-]{36}$/i.test(selected)) {
    let q = op.client
      .from('purchases')
      .select(
        'id,invoice_number,eligible_gold_value_paise,making_charges_paise',
      )
      .eq('store_id', op.storeId)
      .eq('status', 'completed')
    q = invoice ? q.eq('invoice_number', invoice) : q.eq('id', selected)
    purchase = dataOrThrow<{
      id: string
      invoice_number: string
      eligible_gold_value_paise: number
      making_charges_paise: number
    } | null>(await q.maybeSingle())
  }
  const start = (pageNo(query) - 1) * 25
  const refunds = await op.client
    .from('refunds')
    .select(
      'id,amount_paise,reason,outcome,review_note,created_at,purchases!inner(store_id,id,invoice_number,eligible_gold_value_paise)',
      { count: 'exact' },
    )
    .eq('purchases.store_id', op.storeId)
    .order('created_at', { ascending: false })
    .order('id')
    .range(start, start + 24)
  const rows = dataOrThrow(refunds) as unknown as {
    id: string
    amount_paise: number
    reason: string
    outcome: string
    review_note: string | null
    created_at: string
    purchases: {
      id: string
      invoice_number: string
      eligible_gold_value_paise: number
    }
  }[]
  return (
    <>
      <Panel title="Approve eligible gold refund">
        <form className="op-filter">
          <Input
            name="invoice"
            label="Original invoice reference"
            defaultValue={invoice}
            maxLength={64}
            required
          />
          <button className="op-button secondary">Find invoice</button>
        </form>
        {purchase ? (
          <ActionForm
            base={base}
            action="refund"
            label="Approve refund & assess stamp"
          >
            <Hidden name="purchase" value={purchase.id} />
            <Hidden name="key" value={crypto.randomUUID()} />
            <KeyValues
              items={[
                ['Invoice', purchase.invoice_number],
                [
                  'Original eligible gold',
                  money(purchase.eligible_gold_value_paise),
                ],
              ]}
            />
            <div className="op-two">
              <Input
                name="amount"
                label="Refunded eligible gold (₹)"
                type="number"
                min={0.01}
                max={purchase.eligible_gold_value_paise / 100}
                step=".01"
                required
              />
              <Input
                name="reason"
                label="Reason for refund"
                maxLength={500}
                required
              />
            </div>
            <p className="op-help">
              If eligibility is lost, the latest stamp is reversed. Earlier
              stamps with later earned benefits go to owner review.
            </p>
          </ActionForm>
        ) : invoice || selected ? (
          <Empty>No completed invoice matched this reference.</Empty>
        ) : null}
      </Panel>
      <Panel title="Refund ledger">
        <Table
          head={[
            'Invoice',
            'Original gold',
            'Refunded gold',
            'Reason',
            'Status',
            'Owner review',
          ]}
          rows={rows.map((r) => ({
            key: r.id,
            cells: [
              <Link key="invoice" href={base + '/purchases/' + r.purchases.id}>
                {r.purchases.invoice_number}
              </Link>,
              money(r.purchases.eligible_gold_value_paise),
              money(r.amount_paise),
              r.reason,
              <Badge key="s" value={r.outcome} />,
              r.outcome === 'review' ? (
                <details key="review">
                  <summary>Review later rewards</summary>
                  <ActionForm
                    action="review"
                    base={base}
                    label="Retain historical rewards"
                  >
                    <Hidden name="refund" value={r.id} />
                    <Input
                      name="note"
                      label="Decision and reason"
                      required
                      maxLength={500}
                    />
                  </ActionForm>
                </details>
              ) : (
                r.review_note || '—'
              ),
            ],
          }))}
        />
        <Pagination
          base={base + '/refunds'}
          query={query}
          total={refunds.count ?? 0}
        />
      </Panel>
    </>
  )
}
export async function Audit({ op, base, query }: PageProps) {
  const start = (pageNo(query) - 1) * 25
  const r = await op.client
    .from('audit_logs')
    .select('id,actor_id,action,target_type,target_id,created_at', {
      count: 'exact',
    })
    .eq('store_id', op.storeId)
    .order('created_at', { ascending: false })
    .order('id')
    .range(start, start + 24)
  return (
    <Panel title="Recorded actions">
      <Table
        head={['Time (IST)', 'Action', 'Target', 'Record ID', 'Actor ID']}
        rows={dataOrThrow(r).map((e) => ({
          key: e.id,
          cells: [
            time(e.created_at),
            e.action.replaceAll('_', ' '),
            e.target_type,
            <code key="id">{e.target_id || '—'}</code>,
            <code key="actor">{e.actor_id || 'System'}</code>,
          ],
        }))}
      />
      <Pagination
        base={base + '/audit-logs'}
        query={query}
        total={r.count ?? 0}
      />
    </Panel>
  )
}
export function Guide() {
  return (
    <div className="op-split">
      <Panel title="Opening the counter">
        <ol className="op-guide-list">
          <li>Confirm the store status and latest scheme version are approved under Scheme settings.</li>
          <li>Verify the printed shop enrollment QR (/join/nagare-saraf?src=qr) scans cleanly on a phone.</li>
          <li>Ensure active counter staff are listed under Staff management and owner MFA is active.</li>
        </ol>
      </Panel>
      <Panel title="Recovering an interrupted invoice">
        <ol className="op-guide-list">
          <li>Open Transactions and locate the pending or confirmed invoice reference.</li>
          <li>Never issue a duplicate invoice reference; reopen the existing draft to check customer confirmation.</li>
          <li>If the claim expired or another invoice advanced the customer’s stamp count, cancel the draft and prepare a fresh quote for confirmation.</li>
        </ol>
      </Panel>
      <Panel title="Reviewing refunds">
        <ol className="op-guide-list">
          <li>Open the finalized invoice and record the refunded eligible gold value and reason under Refunds &amp; adjustments.</li>
          <li>When a later purchase already used a higher milestone, the case is marked for review so you can record a formal retention or settlement decision.</li>
        </ol>
      </Panel>
      <Panel title="Reconciling daily discounts">
        <ol className="op-guide-list">
          <li>Filter Reports by today’s IST date and verify finalized count, eligible gold total, and making charge discounts against the billing register.</li>
          <li>Export the period CSV from Reports or Transactions and review Audit logs for any rule, staff, or SMS diagnostic events.</li>
        </ol>
      </Panel>
    </div>
  )
}
