import Link from 'next/link'
import { Trend } from './client'
import {
  Badge,
  ButtonLink,
  DateFields,
  Empty,
  Pagination,
  Panel,
  PurchaseTable,
  Stat,
  Table,
  type PageProps,
} from './common'
import {
  dataOrThrow,
  href,
  ledger,
  money,
  pageNo,
  period,
  time,
  type Report,
} from '@/lib/operations/data'

export async function Overview(props: PageProps) {
  const { op, base, query } = props
  if (base === '/staff') {
    const [{ rows }, pending, confirmed] = await Promise.all([
      ledger(op, {}, { limit: 8 }),
      op.client
        .from('purchases')
        .select('id', { count: 'exact', head: true })
        .eq('store_id', op.storeId)
        .eq('status', 'pending'),
      op.client
        .from('purchases')
        .select('id', { count: 'exact', head: true })
        .eq('store_id', op.storeId)
        .eq('status', 'confirmed'),
    ])
    if (pending.error || confirmed.error)
      throw new Error('Could not load the billing queue.')
    return (
      <>
        <div className="op-workflow">
          <div>
            <h2>Verify a purchase</h2>
            <p>Find the member, prepare the invoice and confirm payment.</p>
          </div>
          <ButtonLink href="/staff/purchases/new">Start billing</ButtonLink>
        </div>
        <div className="op-stats">
          <Stat
            label="Awaiting customer confirmation"
            value={pending.count ?? 0}
            icon="bill"
          />
          <Stat
            label="Confirmed · awaiting staff"
            value={confirmed.count ?? 0}
            icon="stamp"
          />
        </div>
        <Panel
          title="Recent invoices"
          aside={<Link href="/staff/transactions">View ledger →</Link>}
        >
          <PurchaseTable base={base} rows={rows} />
        </Panel>
      </>
    )
  }
  const range = period(query)
  const [r, recent] = await Promise.all([
    op.client.rpc('ops_report', {
      p_store: op.storeId,
      p_from: range.start,
      p_to: range.end,
    }),
    ledger(op, { from: range.from, to: range.to }, { limit: 8 }),
  ])
  const data = dataOrThrow<Report>(r)
  return (
    <>
      <div className="op-range">
        <form className="op-filter">
          <DateFields query={query} from={range.from} to={range.to} />
          <button className="op-button secondary">Update period</button>
        </form>
        <a
          className="op-button secondary"
          download
          href={href('/admin/export', {
            from: range.from,
            to: range.to,
            report: 'summary',
          })}
        >
          Export report
        </a>
      </div>
      <div className="op-stats">
        <Stat
          label="Registered members · all time"
          value={data.customers}
          icon="members"
        />
        <Stat
          label="Eligible gold purchased"
          value={money(data.gold)}
          icon="bill"
        />
        <Stat label="Making charge discounts" value={money(data.savings)} />
        <Stat label="Stamps issued" value={data.issued} icon="stamp" />
      </div>
      <div className="op-split">
        <Panel
          title="Finalized purchase trend"
          aside={<small>Monthly volume</small>}
        >
          {data.purchases ? (
            <Trend data={data.months} />
          ) : (
            <Empty>No finalized purchases in this period.</Empty>
          )}
        </Panel>
        <Panel title="Milestone distribution">
          <div className="op-distribution">
            {data.milestones.map((n, i) => (
              <div key={i}>
                <span>Stamp {i + 1}</span>
                <progress
                  aria-label={'Stamp ' + (i + 1)}
                  max={Math.max(1, data.purchases)}
                  value={n}
                />
                <b>{n}</b>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Panel title="Programme measures">
        <Table
          head={['Measure', 'Value', 'Definition']}
          rows={[
            [
              'New registrations',
              data.registrations,
              'Members who joined during the period.',
            ],
            [
              'Active memberships',
              data.active,
              'All currently active members.',
            ],
            [
              'Eligible purchases',
              data.purchases,
              'Invoices finalized during the period.',
            ],
            [
              'Completed cards',
              data.completed,
              'Fifth stamps issued during the period.',
            ],
            [
              'Reversed stamps',
              data.reversed,
              'Compensating stamp events during the period.',
            ],
            [
              'Repeat purchase rate',
              data.buyers
                ? Math.round((data.repeatBuyers * 100) / data.buyers) + '%'
                : '—',
              'Buyers with two or more finalized invoices divided by buyers in the period.',
            ],
            [
              'Average eligible gold',
              money(data.average),
              'Original eligible gold divided by finalized invoice count.',
            ],
          ].map(([label, value, definition]) => ({
            key: String(label),
            cells: [label, value, definition],
          }))}
        />
        <p className="op-help">
          Purchase and discount totals reflect original finalized invoices.
          Refunds appear in the adjustment ledger.
        </p>
      </Panel>
      <Panel
        title="Recent invoices"
        aside={<Link href="/admin/transactions">View transactions →</Link>}
      >
        <PurchaseTable base={base} rows={recent.rows} />
      </Panel>
    </>
  )
}
export async function Stamps({ op, base, query }: PageProps) {
  const start = (pageNo(query) - 1) * 25
  const r = await op.client
    .from('stamp_events')
    .select(
      'id,purchase_id,event_type,milestone_number,created_at,purchases!inner(store_id,invoice_number)',
      { count: 'exact' },
    )
    .eq('purchases.store_id', op.storeId)
    .order('created_at', { ascending: false })
    .order('id')
    .range(start, start + 24)
  const rows = dataOrThrow(r) as unknown as {
    id: string
    purchase_id: string
    event_type: string
    milestone_number: number
    created_at: string
    purchases: { invoice_number: string }
  }[]
  return (
    <Panel title="Stamp events">
      <Table
        head={['Date', 'Invoice', 'Milestone', 'Event']}
        rows={rows.map((e) => ({
          key: e.id,
          cells: [
            time(e.created_at),
            <Link key="p" href={base + '/purchases/' + e.purchase_id}>
              {e.purchases.invoice_number}
            </Link>,
            e.milestone_number + ' / 5',
            <Badge key="s" value={e.event_type} />,
          ],
        }))}
      />
      <Pagination base={base + '/stamps'} query={query} total={r.count ?? 0} />
    </Panel>
  )
}
