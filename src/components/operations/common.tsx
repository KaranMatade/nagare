import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Coins,
  Diamond,
  FileClock,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  QrCode,
  ReceiptText,
  ScanLine,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Stamp,
  Users,
} from 'lucide-react'
import { logout } from '@/lib/auth-actions'
import {
  date,
  field,
  href,
  money,
  pageNo,
  type Operator,
  type Purchase,
  type Search,
} from '@/lib/operations/data'
import './operations.css'

export type Base = '/admin' | '/staff'
export type PageProps = { op: Operator; base: Base; query: Search }
const links = [
  ['', 'Overview', LayoutDashboard],
  ['customers', 'Customers', Users],
  ['scan', 'Scan customer', ScanLine],
  ['purchases/new', 'Add purchase', Plus],
  ['transactions', 'Transactions', ReceiptText],
  ['stamps', 'Digital stamps', Stamp],
  ['rewards', 'Reward redemptions', Gift],
  ['qr-codes', 'QR code manager', QrCode],
  ['reports', 'Reports', BarChart3],
  ['notifications', 'Notifications', MessageSquare],
  ['staff', 'Staff management', ShieldCheck],
  ['schemes', 'Scheme settings', SlidersHorizontal],
  ['refunds', 'Refunds & adjustments', CircleDollarSign],
  ['audit-logs', 'Audit logs', FileClock],
  ['settings', 'General settings', Settings2],
  ['guide', 'Operating guide', BookOpen],
] as const
export function Shell({
  base,
  role,
  path,
  title,
  detail,
  children,
}: {
  base: Base
  role: string
  path: string
  title: string
  detail: string
  children: React.ReactNode
}) {
  const owner = base === '/admin'
  const nav = (
    <>
      {(owner ? links : links.slice(0, 5)).map(([route, label, Icon]) => (
        <Link
          key={route}
          href={route ? base + '/' + route : base}
          aria-current={
            route === path ||
            (route === 'customers' && path.startsWith('customers/')) ||
            (route === 'transactions' &&
              path.startsWith('purchases/') &&
              path !== 'purchases/new')
              ? 'page'
              : undefined
          }
        >
          <Icon size={16} />
          <span>{label}</span>
        </Link>
      ))}
    </>
  )
  return (
    <div className="ops">
      <aside className="op-rail">
        <Link href="/" className="op-brand">
          <Image
            unoptimized
            src="/brand/nagare-saraf.png"
            alt="Nagare Saraf & Sons"
            width={393}
            height={80}
          />
        </Link>
        <div className="op-rail-label">Suvarn Labh</div>
        <nav aria-label="Store workspace">{nav}</nav>
        <form action={logout}>
          <button className="op-logout">
            <LogOut size={16} />
            Sign out
          </button>
        </form>
      </aside>
      <div className="op-content">
        <header className="op-top">
          <div>
            <Diamond size={17} />
            <span>Suvarn Labh</span>
            <i>/</i>
            <b>{owner ? 'Owner portal' : 'Staff portal'}</b>
          </div>
          {role === 'owner' && (
            <Link href={owner ? '/staff' : '/admin'}>
              {owner ? 'Billing counter' : 'Owner portal'}{' '}
              <ArrowUpRight size={14} />
            </Link>
          )}
        </header>
        <details className="op-mobile-menu">
          <summary>
            <Menu size={18} /> Workspace menu
          </summary>
          <nav aria-label="Mobile workspace">
            {nav}
            <form action={logout}>
              <button className="op-logout">
                <LogOut size={16} />
                Sign out
              </button>
            </form>
          </nav>
        </details>
        <main id="main" className="op-main">
          <div className="op-heading">
            <div>
              <h1>{title}</h1>
              <p>{detail}</p>
            </div>
          </div>
          {children}
        </main>
        <footer className="op-foot">
          <BookOpen size={15} /> Nagare Saraf &amp; Sons{' '}
          <span>Suvarn Labh · Asia/Kolkata</span>
        </footer>
      </div>
    </div>
  )
}
export function Panel({
  title,
  aside,
  children,
}: {
  title: string
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="op-panel">
      <div className="op-panel-head">
        <h2>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="op-empty">
      <ClipboardList size={24} aria-hidden />
      <p>{children}</p>
    </div>
  )
}
export function ButtonLink({
  href,
  children,
  secondary = false,
}: {
  href: string
  children: React.ReactNode
  secondary?: boolean
}) {
  return (
    <Link
      className={'op-button ' + (secondary ? 'secondary' : 'primary')}
      href={href}
    >
      {children}
      <ArrowRight size={15} />
    </Link>
  )
}
export function Input({
  label,
  name,
  defaultValue,
  required = false,
  type = 'text',
  min,
  max,
  step,
  maxLength,
  placeholder,
  pattern,
}: {
  label: string
  name: string
  defaultValue?: string | number
  required?: boolean
  type?: string
  min?: number
  max?: number
  step?: string
  maxLength?: number
  placeholder?: string
  pattern?: string
}) {
  return (
    <label className="op-field">
      <span>{label}</span>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        min={min}
        max={max}
        step={step}
        maxLength={maxLength}
        placeholder={placeholder}
        pattern={pattern}
      />
    </label>
  )
}
export function Select({
  label,
  name,
  value,
  options,
}: {
  label: string
  name: string
  value?: string
  options: [string, string][]
}) {
  return (
    <label className="op-field">
      <span>{label}</span>
      <select name={name} defaultValue={value}>
        {options.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Hidden({ name, value }: { name: string; value: string }) {
  return <input type="hidden" name={name} value={value} />
}
export function CheckField({
  name,
  children,
  checked,
  required,
}: {
  name: string
  children: React.ReactNode
  checked?: boolean
  required?: boolean
}) {
  return (
    <label className="op-check">
      <input
        type="checkbox"
        name={name}
        defaultChecked={checked}
        required={required}
      />
      <span>{children}</span>
    </label>
  )
}
export function Badge({ value }: { value: string }) {
  return (
    <span className={'op-badge ' + value}>{value.replaceAll('_', ' ')}</span>
  )
}
export function KeyValues({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="op-values">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
export function Table({
  head,
  rows,
  empty = 'No records to display.',
}: {
  head: string[]
  rows: { key: string; cells: React.ReactNode[] }[]
  empty?: string
}) {
  if (!rows.length) return <Empty>{empty}</Empty>
  return (
    <div
      className="op-scroll"
      tabIndex={0}
      role="region"
      aria-label={head.join(', ')}
    >
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              {r.cells.map((c, i) => (
                <td key={head[i]}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function Pagination({
  base,
  query,
  total,
}: {
  base: string
  query: Search
  total: number
}) {
  const page = pageNo(query)
  return (
    <nav className="op-pages" aria-label="Pagination">
      <span>{total.toLocaleString('en-IN')} records</span>
      {page > 1 && (
        <Link href={href(base, query, { page: page - 1 })}>
          <ChevronLeft size={14} />
          Previous
        </Link>
      )}
      {page * 25 < total && (
        <Link href={href(base, query, { page: page + 1 })}>
          Next
          <ChevronRight size={14} />
        </Link>
      )}
    </nav>
  )
}
export function PurchaseTable({
  base,
  rows,
}: {
  base: Base
  rows: Purchase[]
}) {
  return (
    <Table
      head={[
        'Invoice',
        'Date',
        'Eligible gold',
        'Making charges',
        'Discount',
        'Savings',
        'Status',
      ]}
      rows={rows.map((r) => ({
        key: r.id,
        cells: [
          <Link key="invoice" href={base + '/purchases/' + r.id}>
            {r.invoice_number}
          </Link>,
          date(r.created_at),
          money(r.eligible_gold_value_paise),
          money(r.making_charges_paise),
          r.discount_rate + '%',
          money(r.discount_amount_paise),
          <Badge key="status" value={r.status} />,
        ],
      }))}
      empty="No invoices match this view."
    />
  )
}
export function DateFields({
  query,
  from,
  to,
}: {
  query: Search
  from?: string
  to?: string
}) {
  return (
    <>
      <Input
        name="from"
        label="From"
        type="date"
        defaultValue={field(query, 'from') || from}
      />
      <Input
        name="to"
        label="Through"
        type="date"
        defaultValue={field(query, 'to') || to}
      />
    </>
  )
}
export function Stat({
  label,
  value,
  icon,
}: {
  label: string
  value: React.ReactNode
  icon?: 'members' | 'money' | 'stamp' | 'bill'
}) {
  const Icon =
    icon === 'members'
      ? Users
      : icon === 'stamp'
        ? Stamp
        : icon === 'bill'
          ? ReceiptText
          : Coins
  return (
    <div className="op-stat">
      <Icon size={19} />
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
