import QRCode from 'qrcode'
import Image from 'next/image'
import Link from 'next/link'
import { ActionForm } from './client'
import {
  Badge,
  ButtonLink,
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
  dataOrThrow,
  date,
  ledger,
  member,
  money,
  time,
} from '@/lib/operations/data'

export async function CustomerDetail({
  op,
  base,
  query,
  id,
}: { id: string } & PageProps) {
  const m = await member(op, id),
    owner = base === '/admin'
  const [data, png, notes, requests, events] = await Promise.all([
    ledger(op, query, { memberId: id }),
    QRCode.toDataURL(m.membership_code, { width: 240, margin: 4 }),
    owner
      ? op.client
          .from('notifications')
          .select('id,template,status,created_at')
          .eq('membership_id', id)
          .order('created_at', { ascending: false })
          .limit(25)
      : { data: [], error: null },
    owner
      ? op.client
          .from('member_data_requests')
          .select('id,kind,status,created_at')
          .eq('membership_id', id)
          .order('created_at', { ascending: false })
          .limit(25)
      : { data: [], error: null },
    op.client
      .from('stamp_events')
      .select(
        'id,milestone_number,event_type,created_at,purchases!inner(membership_id,invoice_number)',
      )
      .eq('purchases.membership_id', id)
      .order('created_at', { ascending: false })
      .limit(25),
  ])
  return (
    <>
      <div className="op-split">
        <Panel title={m.full_name} aside={<Badge value={m.status} />}>
          <KeyValues
            items={[
              ['Membership ID', <code key="id">{m.membership_code}</code>],
              ['Verified mobile', m.masked_phone],
              ['Joined', date(m.joined)],
              ['Latest card', m.stamps + ' / 5 stamps'],
              ['Finalized purchases', m.purchases],
              ['Total invoiced savings', money(m.savings)],
              [
                'Next reward',
                m.next_rate === null ? 'Card complete' : m.next_rate + '%',
              ],
            ]}
          />
          <div className="op-buttons">
            <ButtonLink href={base + '/purchases/new?member=' + id}>
              Add purchase
            </ButtonLink>
            {owner && (
              <a
                className="op-button secondary"
                href={'/admin/export?member=' + id}
                download
              >
                Export member record
              </a>
            )}
          </div>
        </Panel>
        <Panel title="Digital membership">
          <Image
            unoptimized
            src={png}
            alt="Customer membership QR"
            width={200}
            height={200}
          />
          <p>Scan this card at the billing counter.</p>
        </Panel>
      </div>
      <Panel title="Purchase history">
        <PurchaseTable base={base} rows={data.rows} />
        <Pagination
          base={base + '/customers/' + id}
          query={query}
          total={data.total}
        />
      </Panel>
      <Panel title="Recent stamp history">
        <Table
          head={['Date', 'Milestone', 'Event']}
          rows={dataOrThrow(events).map((e) => ({
            key: e.id,
            cells: [
              time(e.created_at),
              e.milestone_number,
              <Badge key="event" value={e.event_type} />,
            ],
          }))}
        />
      </Panel>
      {owner && (
        <>
          <div className="op-split">
            <Panel title="Account corrections">
              <ActionForm
                base={base}
                action="member"
                label="Save member details"
              >
                <Hidden name="member" value={id} />
                <Input
                  name="name"
                  label="Full name"
                  defaultValue={m.full_name}
                  maxLength={100}
                  required
                />
                <Select
                  label="Membership status"
                  name="status"
                  value={m.status}
                  options={[
                    ['active', 'Active'],
                    ['inactive', 'Inactive'],
                  ]}
                />
              </ActionForm>
            </Panel>
            <Panel title="Recent notifications">
              <Table
                head={['Date', 'Message', 'Status']}
                rows={dataOrThrow(notes).map((n) => ({
                  key: n.id,
                  cells: [
                    time(n.created_at),
                    n.template.replaceAll('_', ' '),
                    n.status,
                  ],
                }))}
              />
            </Panel>
          </div>
          <Panel title="Personal data requests">
            <p>
              Verify the member’s identity before fulfilling a request. Retain
              invoice records required for shop reconciliation. Record
              completion after handling the request.
            </p>
            <Table
              head={['Request', 'Received', 'Status', 'Action']}
              rows={dataOrThrow(requests).map((r) => ({
                key: r.id,
                cells: [
                  r.kind,
                  date(r.created_at),
                  r.status,
                  r.status === 'pending' ? (
                    <ActionForm
                      key="request"
                      action="request"
                      base={base}
                      label="Mark fulfilled"
                      tone="secondary"
                    >
                      <Hidden name="request" value={r.id} />
                    </ActionForm>
                  ) : (
                    '—'
                  ),
                ],
              }))}
            />
          </Panel>
        </>
      )}
      <Link className="op-back" href={base + '/customers'}>
        Back to customers
      </Link>
    </>
  )
}
