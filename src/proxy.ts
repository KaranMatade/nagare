import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
export async function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64'),
    dev = process.env.NODE_ENV !== 'production'
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY
  let imgOrigin = ''
  if (url) {
    try {
      imgOrigin = ' ' + new URL(url).origin
    } catch {
      imgOrigin = ''
    }
  }
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self'${imgOrigin} data: blob:`,
    "font-src 'self'",
    "worker-src 'self' blob:",
    "media-src 'self' blob:",
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
  ].join('; ')
  const h = new Headers(req.headers)
  h.set('Content-Security-Policy', csp)
  h.set('x-nonce', nonce)
  let res = NextResponse.next({ request: { headers: h } })
  if (
    url &&
    key &&
    req.cookies.getAll().some((c) => c.name.startsWith('sb-'))
  ) {
    const db = createServerClient(url, key, {
      cookieOptions: { httpOnly: true, sameSite: 'lax', secure: !dev },
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(values) {
          for (const v of values) req.cookies.set(v.name, v.value)
          h.set('cookie', req.cookies.toString())
          res = NextResponse.next({ request: { headers: h } })
          for (const v of values) res.cookies.set(v.name, v.value, v.options)
        },
      },
    })
    await db.auth.getClaims()
  }
  res.headers.set('Content-Security-Policy', csp)
  res.headers.set('Cache-Control', 'private, no-store')
  return res
}
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|brand/|icons/|sw.js|offline.html|manifest.webmanifest).*)',
  ],
}
