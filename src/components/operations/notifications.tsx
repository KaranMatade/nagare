import Link from 'next/link'
import { dataOrThrow, pageNo, time } from '@/lib/operations/data'
import { Badge, Pagination, Panel, Table, type PageProps } from './common'

export async function Notifications({ op, base, query }: PageProps) {
  const offset = (pageNo(query) - 1) * 25
  const [notices, requests] = await Promise.all([
    op.client
      .from('notifications')
      .select(
        'id,membership_id,template,status,created_at,memberships!inner(membership_code,schemes!inner(store_id))',
        { count: 'exact' },
      )
      .eq('memberships.schemes.store_id', op.storeId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + 24),
    op.client
      .from('member_data_requests')
      .select(
        'id,membership_id,kind,created_at,memberships!inner(membership_code,schemes!inner(store_id))',
      )
      .eq('memberships.schemes.store_id', op.storeId)
      .eq('status', 'pending')
      .order('created_at')
      .limit(25),
  ])
  type Entry = {
    id: string
    membership_id: string
    created_at: string
    memberships: { membership_code: string }
  }
  const open = dataOrThrow(requests) as unknown as (Entry & { kind: string })[]
  const entries = dataOrThrow(notices) as unknown as (Entry & {
    template: string
    status: string
  })[]
  const link = (entry: Entry) => (
    <Link key="member" href={base + '/customers/' + entry.membership_id}>
      {entry.memberships.membership_code}
    </Link>
  )
  return (
    <>
      <Panel title="Open personal data requests">
        <Table
          head={['Received', 'Member', 'Request']}
          rows={open.map((r) => ({
            key: r.id,
            cells: [time(r.created_at), link(r), r.kind],
          }))}
          empty="No pending personal data requests."
        />
        {open.length === 25 && <p>The oldest 25 requests are shown first.</p>}
      </Panel>
      <Panel title="Membership notices">
        <Table
          head={['Date (IST)', 'Member', 'Message', 'Delivery']}
          rows={entries.map((n) => ({
            key: n.id,
            cells: [
              time(n.created_at),
              link(n),
              n.template.replaceAll('_', ' '),
              <Badge key="status" value={n.status} />,
            ],
          }))}
        />
        <Pagination
          base={base + '/notifications'}
          total={notices.count ?? 0}
          query={query}
        />
      </Panel>
    </>
  )
}
