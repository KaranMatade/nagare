import { createClient, dbConfigured } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Factor } from './Factor'
import { safeNext } from '@/lib/validation'
export default async function Security({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  if (!dbConfigured()) redirect('/login?next=/admin')
  const db = await createClient(),
    {
      data: { user },
    } = await db.auth.getUser()
  if (!user) redirect('/login?next=/admin')
  const factors = await db.auth.mfa.listFactors()
  return (
    <main className="mx-auto max-w-lg p-8 pt-24">
      <h1 className="text-3xl font-semibold">Owner verification</h1>
      <p className="my-6">
        Use an authenticator app to protect your store account.
      </p>
      <Factor
        initial={factors.data?.totp[0]?.id || ''}
        next={safeNext((await searchParams).next || '/admin')}
      />
    </main>
  )
}
