import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { createHmac } from 'node:crypto'
import { headers } from 'next/headers'

const devWindows = new Map<string, { hits: number; windowEnd: number }>()

export function serviceDb() {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Service is awaiting configuration.')
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function limit(
  action: string,
  subject: string,
  count: number,
  seconds: number,
) {
  const secret = process.env.AUTH_FLOW_SECRET
  if (!secret || secret.length < 32)
    throw new Error('Service is awaiting configuration.')
  const hashed = createHmac('sha256', secret)
    .update(action + '|' + subject)
    .digest('hex')

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Service is awaiting configuration.')
    }
    const now = Date.now()
    const current = devWindows.get(hashed)
    if (!current || current.windowEnd <= now) {
      devWindows.set(hashed, { hits: 1, windowEnd: now + seconds * 1000 })
      return
    }
    current.hits += 1
    if (current.hits > count) {
      throw new Error('Too many attempts. Please try again later.')
    }
    return
  }

  const { data, error } = await serviceDb().rpc('take_limit', {
    p_key: hashed,
    p_count: count,
    p_seconds: seconds,
  })
  if (error) throw new Error('Service is temporarily unavailable.')
  if (!data) throw new Error('Too many attempts. Please try again later.')
}

export async function clientAddress() {
  const h = await headers()
  return (
    h.get('x-nf-client-connection-ip')?.trim() ||
    h.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip') ||
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'shared-gateway'
  )
}
