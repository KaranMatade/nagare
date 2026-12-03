import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export type AuthProviderStatus = {
  configured: boolean
  email: boolean
  google: boolean
}

let cachedProviders: { url: string; status: AuthProviderStatus; checkedAt: number } | null = null

export function dbConfigured() {
  return Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY,
  )
}

export function authConfigured() {
  const secretOk = (process.env.AUTH_FLOW_SECRET?.length ?? 0) >= 32
  return Boolean(dbConfigured() && secretOk)
}

export async function authProvidersStatus(): Promise<AuthProviderStatus> {
  if (!dbConfigured()) return { configured: false, email: false, google: false }
  const url = process.env.SUPABASE_URL!
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!
  const emailSecretReady = authConfigured()
  if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
    return { configured: emailSecretReady, email: emailSecretReady, google: false }
  }
  const now = Date.now()
  if (
    cachedProviders &&
    cachedProviders.url === url &&
    now - cachedProviders.checkedAt < 15000
  ) {
    return { ...cachedProviders.status, configured: emailSecretReady, email: emailSecretReady && cachedProviders.status.email }
  }
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(1500),
      cache: 'no-store',
    })
    if (!res.ok) return { configured: emailSecretReady, email: emailSecretReady, google: false }
    const data = (await res.json()) as {
      external?: { email?: boolean; google?: boolean }
    }
    const status: AuthProviderStatus = {
      configured: emailSecretReady,
      email: emailSecretReady && data.external?.email !== false,
      google: data.external?.google === true,
    }
    cachedProviders = { url, status, checkedAt: now }
    return status
  } catch {
    return { configured: emailSecretReady, email: emailSecretReady, google: false }
  }
}

export async function createClient() {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (!url || !key)
    throw new Error('Membership services are awaiting configuration.')
  const jar = await cookies()
  return createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: 'lax',
      secure:
        process.env.NODE_ENV === 'production' &&
        !url.startsWith('http://127.0.0.1'),
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          for (const { name, value, options } of values)
            jar.set(name, value, options)
        } catch {
          /* Server Components read the session refreshed by the proxy. */
        }
      },
    },
  })
}
