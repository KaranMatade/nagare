import 'server-only'
import { notFound } from 'next/navigation'
import { requireOperator } from '@/lib/session'
import type { Database } from '@/types/database'

export type Operator = Awaited<ReturnType<typeof requireOperator>>
export type Search = Record<string, string | string[] | undefined>
export type Member = {
  id: string
  customer_id: string
  full_name: string
  masked_phone: string
  membership_code: string
  status: string
  joined: string
  stamps: number
  purchases: number
  savings: number
  next_rate: number | null
  total: number
}
export type Purchase = {
  id: string
  membership_id: string
  invoice_number: string
  eligible_gold_value_paise: number
  making_charges_paise: number
  discount_rate: number
  discount_amount_paise: number
  final_making_charges_paise: number
  milestone_number: number
  status: string
  created_at: string
  finalized_at: string | null
}
export type Report = {
  customers: number
  registrations: number
  active: number
  purchases: number
  gold: number
  savings: number
  issued: number
  reversed: number
  completed: number
  buyers: number
  repeatBuyers: number
  average: number
  months: { month: string; purchases: number; savings: number }[]
  milestones: number[]
}
export const money = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(paise / 100)
export const date = (stamp: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(stamp))
export const time = (stamp: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(stamp))
export function field(query: Search, key: string) {
  const s = query[key]
  return typeof s === 'string' ? s.trim() : ''
}
export function pageNo(query: Search) {
  return Math.min(
    1000000,
    Math.max(1, Math.floor(Number(field(query, 'page'))) || 1),
  )
}
const dayPattern = /^\d{4}-\d{2}-\d{2}$/
const validDay = (s: string) =>
  dayPattern.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s
export function period(query: Search) {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const from = field(query, 'from') || today.slice(0, 7) + '-01',
    to = field(query, 'to') || today
  if (
    !validDay(from) ||
    !validDay(to) ||
    from > to ||
    Date.parse(to) - Date.parse(from) > 3651 * 86400000
  )
    throw new Error('Choose a valid date range of up to ten years.')
  return {
    from,
    to,
    start: new Date(from + 'T00:00:00+05:30').toISOString(),
    end: new Date(Date.parse(to + 'T00:00:00+05:30') + 86400000).toISOString(),
  }
}
export function href(
  path: string,
  query: Search,
  updates: Record<string, string | number> = {},
) {
  const p = new URLSearchParams()
  for (const [key, val] of Object.entries({ ...query, ...updates }))
    if (typeof val === 'string' || typeof val === 'number')
      if (String(val)) p.set(key, String(val))
  return path + (p.size ? '?' + p.toString() : '')
}
export function dataOrThrow<T>(result: {
  data: T | null
  error: { message: string } | null
}): T {
  if (result.error)
    throw new Error('The store records could not be loaded. Please retry.')
  return result.data as T
}
export function appOrigin() {
  const origin = process.env.APP_ORIGIN
  if (!origin) return null
  try {
    const url = new URL(origin)
    return url.protocol === 'https:' ||
      (process.env.NODE_ENV !== 'production' &&
        ['localhost', '127.0.0.1'].includes(url.hostname))
      ? url.origin
      : null
  } catch {
    return null
  }
}
export async function members(op: Operator, query: Search, id?: string) {
  const progress = field(query, 'progress')
  return dataOrThrow<Member[]>(
    await op.client.rpc('ops_members', {
      p_store: op.storeId,
      p_query: field(query, 'q').slice(0, 100),
      p_status: field(query, 'status'),
      p_progress: /^[0-5]$/.test(progress) ? Number(progress) : null,
      p_page: pageNo(query),
      p_member: id ?? null,
    }),
  )
}
export async function member(op: Operator, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const [m] = await members(op, {}, id)
  if (!m) notFound()
  return m
}
export const purchaseSelect =
  'id,membership_id,invoice_number,eligible_gold_value_paise,making_charges_paise,discount_rate,discount_amount_paise,final_making_charges_paise,milestone_number,status,created_at,finalized_at'
export async function ledger(
  op: Operator,
  query: Search,
  opts: {
    memberId?: string
    offset?: number
    limit?: number
    completedOnly?: boolean
  } = {},
) {
  const offset = opts.offset ?? (pageNo(query) - 1) * 25,
    limit = opts.limit ?? 25
  let q = op.client
    .from('purchases')
    .select(purchaseSelect, { count: 'exact' })
    .eq('store_id', op.storeId)
  if (opts.memberId) q = q.eq('membership_id', opts.memberId)
  const status = opts.completedOnly ? 'completed' : field(query, 'status')
  if (status) q = q.eq('status', status)
  const input = field(query, 'q')
  if (input)
    q = q.ilike('invoice_number', '%' + input.replace(/[\\%_]/g, '\\$&') + '%')
  if (field(query, 'from') || field(query, 'to')) {
    const { start, end } = period(query)
    q = q.gte('created_at', start).lt('created_at', end)
  }
  const result = await q
    .order('created_at', { ascending: false })
    .order('id')
    .range(offset, offset + limit - 1)
  return { rows: dataOrThrow(result) as Purchase[], total: result.count ?? 0 }
}
export async function storeInfo(op: Operator) {
  const r = await op.client
    .from('stores')
    .select(
      'name,slug,verified_contact_details,claim_ttl_minutes,require_owner_mfa',
    )
    .eq('id', op.storeId)
    .single()
  return dataOrThrow(r)
}
export async function schemeInfo(op: Operator) {
  const scheme = dataOrThrow<
    Pick<Database['public']['Tables']['schemes']['Row'], 'id' | 'active'>
  >(
    await op.client
      .from('schemes')
      .select('id,active')
      .eq('store_id', op.storeId)
      .single(),
  )
  if (!scheme) throw new Error('No scheme is configured for this store.')
  const version = dataOrThrow<
    Database['public']['Tables']['scheme_versions']['Row']
  >(
    await op.client
      .from('scheme_versions')
      .select('*')
      .eq('scheme_id', scheme.id)
      .lte('effective_at', new Date().toISOString())
      .order('effective_at', { ascending: false })
      .limit(1)
      .single(),
  )
  if (!version)
    throw new Error('No effective scheme version is configured for this store.')
  return { scheme, version }
}
