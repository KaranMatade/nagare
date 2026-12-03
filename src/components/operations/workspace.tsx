import { notFound } from 'next/navigation'
import { requireOperator } from '@/lib/session'
import type { Search } from '@/lib/operations/data'
import {
  CustomerList,
  Invoice,
  NewPurchase,
  Scan,
  Transactions,
} from './billing'
import { CustomerDetail } from './customers'
import { Overview, Stamps } from './reports'
import { Audit, Guide, QRs, Refunds, Scheme, Settings, Staff } from './owner'
import { Notifications } from './notifications'
import { Shell, type Base, type PageProps } from './common'

type View = {
  title: string
  detail: string
  render: (props: PageProps) => React.ReactNode | Promise<React.ReactNode>
}
const counter = new Map<string, View>([
  [
    '',
    {
      title: 'Overview',
      detail: 'Membership and billing activity at your store.',
      render: Overview,
    },
  ],
  [
    'customers',
    {
      title: 'Customers',
      detail: 'Find a membership by name, verified mobile or membership ID.',
      render: CustomerList,
    },
  ],
  [
    'scan',
    {
      title: 'Scan customer',
      detail: 'Identify a member at the counter.',
      render: Scan,
    },
  ],
  [
    'purchases/new',
    {
      title: 'Verify purchase',
      detail: 'Prepare the customer’s invoice for confirmation.',
      render: NewPurchase,
    },
  ],
  [
    'transactions',
    {
      title: 'Transactions',
      detail: 'Track invoices from the first quote through finalization.',
      render: Transactions,
    },
  ],
])
const management = new Map<string, View>([
  [
    'stamps',
    {
      title: 'Digital stamps',
      detail: 'Issued stamps and authorized reversals.',
      render: Stamps,
    },
  ],
  [
    'rewards',
    {
      title: 'Reward redemptions',
      detail: 'Making charge discounts on finalized invoices.',
      render: (props) => <Transactions {...props} completed />,
    },
  ],
  [
    'qr-codes',
    {
      title: 'QR code manager',
      detail: 'Print enrollment codes and review active invoice claims.',
      render: QRs,
    },
  ],
  [
    'reports',
    {
      title: 'Reports',
      detail: 'Choose a reporting period in Indian Standard Time.',
      render: Overview,
    },
  ],
  [
    'notifications',
    {
      title: 'Notifications',
      detail: 'Review membership notices and incoming personal data requests.',
      render: Notifications,
    },
  ],
  [
    'staff',
    {
      title: 'Staff management',
      detail: 'Manage verified accounts authorized to bill for this store.',
      render: Staff,
    },
  ],
  [
    'schemes',
    {
      title: 'Scheme settings',
      detail: 'Publish the terms used to calculate making charge discounts.',
      render: Scheme,
    },
  ],
  [
    'refunds',
    {
      title: 'Refunds & adjustments',
      detail: 'Review refunds against their original qualifying invoices.',
      render: Refunds,
    },
  ],
  [
    'audit-logs',
    {
      title: 'Audit logs',
      detail: 'Trace changes to invoices, rewards and access.',
      render: Audit,
    },
  ],
  [
    'settings',
    {
      title: 'General settings',
      detail: 'Maintain shop details and invoice claim expiry.',
      render: Settings,
    },
  ],
  [
    'guide',
    {
      title: 'Operating guide',
      detail: 'Counter opening, interrupted invoices, refunds and daily reconciliation.',
      render: Guide,
    },
  ],
])

export type WorkspaceProps = {
  params: Promise<{ section?: string[] }>
  searchParams: Promise<Search>
}
export async function Workspace({
  base,
  params,
  searchParams,
}: WorkspaceProps & { base: Base }) {
  const [{ section = [] }, query, op] = await Promise.all([
    params,
    searchParams,
    requireOperator(base === '/admin'),
  ])
  const path = section.join('/')
  let view =
    counter.get(path) || (base === '/admin' ? management.get(path) : undefined)
  if (
    !view &&
    section.length === 2 &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(section[1])
  ) {
    const id = section[1]
    if (section[0] === 'customers')
      view = {
        title: 'Customer details',
        detail: 'Membership, stamp activity and original invoices.',
        render: (props) => <CustomerDetail {...props} id={id} />,
      }
    if (section[0] === 'purchases')
      view = {
        title: 'Purchase details',
        detail: 'Review the verified purchase quote and customer confirmation.',
        render: (props) => <Invoice {...props} id={id} />,
      }
  }
  if (!view) notFound()
  const Content = view.render
  return (
    <Shell
      base={base}
      role={op.role}
      path={path}
      title={view.title}
      detail={view.detail}
    >
      <Content base={base} op={op} query={query} />
    </Shell>
  )
}
