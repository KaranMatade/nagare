import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safeNext, storeSlug } from '@/lib/validation'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const next = safeNext(url.searchParams.get('next'))
  const rawSlug = url.searchParams.get('slug') || 'nagare-saraf'
  const slug = storeSlug.safeParse(rawSlug).success ? rawSlug : 'nagare-saraf'
  const origin = process.env.APP_ORIGIN?.replace(/\/$/, '') || url.origin

  if (!code) {
    return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(next)}`)
  }

  const db = await createClient()
  const { error } = await db.auth.exchangeCodeForSession(code)
  if (error) {
    return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(next)}`)
  }

  const { data: { user } } = await db.auth.getUser()
  if (!user) {
    return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(next)}`)
  }

  if (next.startsWith('/admin') || next.startsWith('/staff')) {
    const { data: op } = await db
      .from('staff_memberships')
      .select('store_id')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle()
    if (op) return NextResponse.redirect(`${origin}${next}`)
  }

  const { data: member } = await db
    .from('memberships')
    .select('id')
    .eq('customer_id', user.id)
    .limit(1)
    .maybeSingle()

  if (member) {
    return NextResponse.redirect(`${origin}${next}`)
  }

  return NextResponse.redirect(
    `${origin}/join/${encodeURIComponent(slug)}?oauth=google&next=${encodeURIComponent(next)}`,
  )
}
