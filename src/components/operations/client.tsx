'use client'
import Image from 'next/image'
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  startTransition,
} from 'react'
import { useRouter } from 'next/navigation'
import { flushSync } from 'react-dom'
import { Check, Copy as CopyIcon, Download, Printer } from 'lucide-react'
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import Scanner from '@/components/Scanner'
import { mutate, type OpResult } from '@/lib/operations/actions'

export function ActionForm({
  action,
  base,
  children,
  label,
  tone = 'primary',
}: {
  action: string
  base: '/admin' | '/staff'
  children?: React.ReactNode
  label: string
  tone?: string
}) {
  const [state, submit, pending] = useActionState(
    mutate.bind(null, action, base),
    {} as OpResult,
  )
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state.to) router.push(state.to)
    else if (state.message) form.current?.reset()
  }, [state, router])
  return (
    <form className="ops-form" action={submit} ref={form} onSubmit={event=>{
      event.preventDefault()
      const fields=new FormData(event.currentTarget)
      startTransition(()=>submit(fields))
    }}>
      {children}
      <button type="submit" className={'op-button ' + tone} disabled={pending}>
        {pending ? 'Saving…' : label}
      </button>
      {state.error && (
        <p role="alert" className="op-error">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="op-success">
          <Check size={16} />
          {state.message}
        </p>
      )}
    </form>
  )
}
export function RefreshClaim() {
  const router = useRouter(),
    [pending, start] = useTransition()
  return (
    <button
      type="button"
      className="op-button secondary"
      disabled={pending}
      onClick={() => start(() => router.refresh())}
    >
      {pending ? 'Checking…' : 'Refresh claim status'}
    </button>
  )
}
export function CustomerScanner({ base }: { base: string }) {
  const router = useRouter()
  const [error, setError] = useState('')
  return (
    <div>
      <Scanner
        onScan={(value) => {
          const code = value.trim()
          if (!/^NS-[A-Z0-9-]{3,64}$/i.test(code)) {
            setError(
              'Enter or scan the membership ID printed on the customer’s card.',
            )
            return
          }
          router.push(base + '/customers?q=' + encodeURIComponent(code))
        }}
      />
      {error && (
        <p role="alert" className="op-error">
          {error}
        </p>
      )}
    </div>
  )
}
export function Trend({
  data,
}: {
  data: { month: string; purchases: number }[]
}) {
  return (
    <div
      className="op-chart"
      role="img"
      aria-label={data
        .map((d) => d.month + ' · ' + d.purchases + ' purchases')
        .join(', ')}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={1}>
        <BarChart
          data={data}
          margin={{ left: -20, right: 8, top: 8, bottom: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="#e1d9c6"
            strokeDasharray="3 4"
          />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 11, fill: '#665a46' }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: '#665a46' }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip cursor={{ fill: '#f2e7ca' }} />
          <Bar
            dataKey="purchases"
            name="Purchases"
            fill="#ab822d"
            maxBarSize={48}
            radius={[3, 3, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
export function Copy({
  text,
  label = 'Copy code',
}: {
  text: string
  label?: string
}) {
  const [status, setStatus] = useState('')
  return (
    <span>
      <button
        type="button"
        className="op-button secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            setStatus('Copied.')
          } catch {
            setStatus('Select the text to copy it manually.')
          }
        }}
      >
        <CopyIcon size={16} aria-hidden />
        {label}
      </button>
      <small aria-live="polite">{status}</small>
    </span>
  )
}
export function StoreQR({
  png,
  svg,
  url,
  name,
}: {
  png: string
  svg: string
  url: string
  name: string
}) {
  const [layout, setLayout] = useState('poster')
  const id = useId()
  function print(mode: string) {
    flushSync(() => setLayout(mode))
    window.print()
  }
  return (
    <section className="op-qr-manager">
      <div id={id} className={'op-print-target op-poster ' + layout}>
        <Image className="op-print-brand" src="/brand/nagare-saraf.png" width={393} height={80} alt={name}/>
        <h2>Join Suvarn Labh</h2>
        <Image
          unoptimized
          src={png}
          alt="Scan to join this store’s loyalty programme"
          width={224}
          height={224}
        />
        <p>Scan to open your digital stamp card.</p>
        <small>{url}</small>
      </div>
      <div className="op-form">
        <h3>Store enrollment QR</h3>
        <p>Destination</p>
        <a className="op-code" href={url}>
          {url}
        </a>
        <div className="op-buttons">
          <a
            className="op-button secondary"
            download="suvarn-labh-store.png"
            href={png}
          >
            <Download size={16} />
            PNG
          </a>
          <a
            className="op-button secondary"
            download="suvarn-labh-store.svg"
            href={svg}
          >
            <Download size={16} />
            SVG
          </a>
        </div>
        <div className="op-buttons">
          <button
            className="op-button secondary"
            onClick={() => print('poster')}
          >
            <Printer size={16} />
            Print A4 poster
          </button>
          <button
            className="op-button secondary"
            onClick={() => print('standee')}
          >
            <Printer size={16} />
            Print standee
          </button>
        </div>
      </div>
    </section>
  )
}
