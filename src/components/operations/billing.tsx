import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import QRCode from 'qrcode'
import { Check, Lock } from 'lucide-react'
import { ActionForm, Copy, CustomerScanner, RefreshClaim } from './client'
import {
  Badge,
  ButtonLink,
  CheckField,
  DateFields,
  Empty,
  Hidden,
  Input,
  KeyValues,
  Pagination,
  Panel,
  PurchaseTable,
  Select,
  Table,
  type PageProps,
} from './common'
import {
  appOrigin,
  dataOrThrow,
  date,
  field,
  href,
  ledger,
  member,
  members,
  money,
  purchaseSelect,
  schemeInfo,
  time,
  type Purchase,
} from '@/lib/operations/data'

export async function CustomerList({ op, base, query }: PageProps) {
  const rows = await members(op, query)
  return (
    <Panel title="Member directory">
      <form className="op-filter">
        <Input
          label="Customer search"
          name="q"
          defaultValue={field(query, 'q')}
          placeholder="Name, mobile or membership ID"
          maxLength={100}
        />
        <Select
          label="Membership status"
          name="status"
          value={field(query, 'status')}
          options={[
            ['', 'All statuses'],
            ['active', 'Active'],
            ['inactive', 'Inactive'],
          ]}
        />
        <Select
          label="Current stamps"
          name="progress"
          value={field(query, 'progress')}
          options={[
            ['', 'All cards'],
            ...Array.from({ length: 6 }, (_, i): [string, string] => [
              String(i),
              i + ' of 5',
            ]),
          ]}
        />
        <button className="op-button secondary">Search</button>
      </form>
      <Table
        head={['Customer', 'Membership ID', 'Mobile', 'Stamps', 'Status', '']}
        rows={rows.map((r) => ({
          key: r.id,
          cells: [
            <Link key="name" href={base + '/customers/' + r.id}>
              {r.full_name}
            </Link>,
            <span key="id" className="op-id">
              {r.membership_code}
            </span>,
            r.masked_phone,
            r.stamps + ' / 5',
            <Badge key="badge" value={r.status} />,
            <Link key="bill" href={base + '/purchases/new?member=' + r.id}>
              Prepare invoice
            </Link>,
          ],
        }))}
        empty="No members match this search. Try the exact membership ID or verified mobile number."
      />
      <Pagination
        base={base + '/customers'}
        query={query}
        total={rows[0]?.total ?? 0}
      />
    </Panel>
  )
}
export function Scan({ base }: Pick<PageProps, 'base'>) {
  return (
    <Panel title="Scan membership QR">
      <CustomerScanner base={base} />
      <ButtonLink href={base + '/customers'} secondary>
        Search by name or mobile
      </ButtonLink>
    </Panel>
  )
}
export async function NewPurchase({ op, base, query }: PageProps) {
  const selected = field(query, 'member')
  if (!selected)
    return (
      <>
        <div className="op-buttons">
          <ButtonLink href={base + '/scan'}>Scan membership QR</ButtonLink>
        </div>
        <CustomerList op={op} base={base} query={query} />
      </>
    )
  const [m, { version, scheme }] = await Promise.all([
    member(op, selected),
    schemeInfo(op),
  ])
  return (
    <div className="op-split">
      <Panel title="Prepare invoice">
        <p>
          {m.full_name} · {m.masked_phone}
        </p>
        {m.status !== 'active' || !scheme.active ? (
          <Empty>Membership or scheme is inactive.</Empty>
        ) : !version.approved_by ? (
          <Empty>
            An owner must approve the eligible gold definition in Scheme
            settings before billing.
          </Empty>
        ) : (
          <>
            <ActionForm
              base={base}
              action="prepare"
              label="Calculate reward & prepare QR"
            >
              <Hidden name="member" value={m.id} />
              <Hidden name="key" value={crypto.randomUUID()} />
              <Input
                label="Invoice reference"
                name="invoice"
                required
                maxLength={64}
              />
              <div className="op-two">
                <Input
                  label="Eligible gold value (₹)"
                  name="gold"
                  type="number"
                  min={0.01}
                  step=".01"
                  required
                />
                <Input
                  label="Eligible making charges (₹)"
                  name="making"
                  type="number"
                  min={0}
                  step=".01"
                  required
                />
              </div>
              <p className="op-help">{version.eligible_definition}</p>
            </ActionForm>
          </>
        )}
      </Panel>
      <section className="op-black-card">
        <span>Current reward card</span>
        <h2>{m.full_name}</h2>
        <p>{m.stamps} of 5 stamps</p>
        <div className="op-stamp-row">
          {Array.from({ length: 5 }, (_, i) => (
            <span
              key={i}
              className={i < m.stamps ? 'earned' : ''}
              aria-label={
                'Stamp ' + (i + 1) + (i < m.stamps ? ' earned' : ' locked')
              }
            >
              {i < m.stamps ? <Check size={18} /> : <Lock size={14} />}
            </span>
          ))}
        </div>
        <hr />
        <p>Next making charge discount</p>
        <strong>
          {m.next_rate === null ? 'Card complete' : m.next_rate + '%'}
        </strong>
        <small>
          Qualifying gold from {money(version.minimum_gold_value_paise)}
        </small>
      </section>
    </div>
  )
}
export async function Transactions({
  op,
  base,
  query,
  completed = false,
}: { completed?: boolean } & PageProps) {
  const data = await ledger(op, query, { completedOnly: completed })
  const target = base + (completed ? '/rewards' : '/transactions')
  return (
    <Panel
      title={completed ? 'Applied making charge discounts' : 'Invoice ledger'}
      aside={
        base === '/admin' && (
          <a
            className="op-button secondary"
            download
            href={href('/admin/export', {
              ...query,
              ...(completed ? { status: 'completed' } : {}),
            })}
          >
            Export CSV
          </a>
        )
      }
    >
      <form className="op-filter">
        <Input
          label="Invoice number"
          name="q"
          defaultValue={field(query, 'q')}
          maxLength={64}
        />
        {!completed && (
          <Select
            label="Status"
            name="status"
            value={field(query, 'status')}
            options={[
              ['', 'All statuses'],
              ['pending', 'Pending'],
              ['confirmed', 'Confirmed'],
              ['completed', 'Completed'],
              ['cancelled', 'Cancelled'],
            ]}
          />
        )}
        <DateFields query={query} />
        <button className="op-button secondary">Apply</button>
      </form>
      <PurchaseTable base={base} rows={data.rows} />
      <Pagination base={target} query={query} total={data.total} />
    </Panel>
  )
}
export async function Invoice({ op, base, id }: { id: string } & PageProps) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound()
  const r = await op.client
    .from('purchases')
    .select(purchaseSelect)
    .eq('id', id)
    .eq('store_id', op.storeId)
    .maybeSingle()
  const p = dataOrThrow(r) as Purchase | null
  if (!p) notFound()
  const [m, claimRes] = await Promise.all([
    member(op, p.membership_id),
    op.client
      .from('ops_claim_status')
      .select('status,expires_at')
      .eq('purchase_id', id)
      .eq('store_id', op.storeId)
      .maybeSingle(),
  ])
  const claim = dataOrThrow(claimRes)
  const expired = claim?.status === 'expired'
  const code =
    p.status === 'pending' && !expired
      ? dataOrThrow<string | null>(
          await op.client.rpc('ops_claim_link', {
            p_store: op.storeId,
            p_purchase: id,
          }),
        )
      : null
  const origin = appOrigin(),
    url = code && origin ? origin + '/claim/' + code : null
  const png = url
    ? await QRCode.toDataURL(url, {
        width: 300,
        margin: 4,
        errorCorrectionLevel: 'M',
      })
    : null
  return (
    <div className="op-split">
      <Panel title={p.invoice_number} aside={<Badge value={p.status} />}>
        <p>
          <Link href={base + '/customers/' + m.id}>{m.full_name}</Link> ·{' '}
          {date(p.created_at)}
        </p>
        <KeyValues
          items={[
            ['Eligible gold', money(p.eligible_gold_value_paise)],
            ['Eligible making charges', money(p.making_charges_paise)],
            ['Stamp milestone', p.milestone_number + ' of 5'],
            ['Discount', p.discount_rate + '%'],
            ['Customer savings', money(p.discount_amount_paise)],
            ['Final making charges', money(p.final_making_charges_paise)],
          ]}
        />
        {p.status === 'completed' && base === '/admin' && (
          <ButtonLink href={'/admin/refunds?purchase=' + id} secondary>
            Record refund
          </ButtonLink>
        )}
      </Panel>
      <Panel
        title={
          p.status === 'completed' ? 'Stamp issued' : 'Customer confirmation'
        }
      >
        {claim && (
          <p>
            <Badge value={expired ? 'expired' : claim.status} /> ·{' '}
            {time(claim.expires_at)} IST
          </p>
        )}
        {png && (
          <Image
            unoptimized
            className="op-qr"
            src={png}
            width={240}
            height={240}
            alt="Customer invoice confirmation QR"
          />
        )}
        {code && (
          <>
            <p>
              {url
                ? 'Scan with the customer’s phone, or enter this code in Scan Invoice.'
                : 'Use manual code entry in the customer’s Scan Invoice screen.'}
            </p>
            <code className="op-code">{code}</code>
            <Copy text={code} />
          </>
        )}
        {expired && (
          <p className="op-error">
            This claim expired. Cancel the draft, then prepare a fresh quote.
          </p>
        )}
        {p.status === 'confirmed' && !expired && (
          <ActionForm
            action="finalize"
            base={base}
            label="Finalize & issue stamp"
          >
            <Hidden name="purchase" value={id} />
            <CheckField name="paid" required>
              Payment verified in the shop billing system.
            </CheckField>
          </ActionForm>
        )}
        {p.status === 'completed' && (
          <p className="op-success">
            The reward was recorded in the customer’s history.
          </p>
        )}
        {p.status === 'cancelled' && <p>The invoice claim has been revoked.</p>}
        {['pending', 'confirmed'].includes(p.status) && (
          <>
            <RefreshClaim />
            <details>
              <summary>Cancel this draft</summary>
              <ActionForm
                action="cancel"
                base={base}
                tone="danger"
                label="Confirm cancellation"
              >
                <Hidden name="purchase" value={id} />
                <p>The customer will need a new claim code.</p>
              </ActionForm>
            </details>
          </>
        )}
      </Panel>
    </div>
  )
}
