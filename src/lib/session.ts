import 'server-only'
import { redirect } from 'next/navigation'
import { createClient, dbConfigured } from './supabase/server'
import { safeNext } from './validation'
async function session(next: string) {
  const login = '/login?next=' + encodeURIComponent(safeNext(next))
  if (!dbConfigured()) redirect(login)
  const client = await createClient()
  const {
    data: { user },
  } = await client.auth.getUser()
  if (!user) redirect(login)
  return { client, user }
}
export async function requireMember(next = '/app') {
  const { client, user } = await session(next)
  const [
    { data: membership, error: mError },
    { data: profile, error: pError },
  ] = await Promise.all([
    client
      .from('memberships')
      .select('*')
      .eq('customer_id', user.id)
      .order('created_at')
      .limit(1)
      .maybeSingle(),
    client.from('profiles').select('*').eq('id', user.id).maybeSingle(),
  ])
  if (mError || pError) throw new Error('Unable to retrieve your membership.')
  if (!membership || !profile)
    redirect('/join/nagare-saraf?next=' + encodeURIComponent(safeNext(next)))
  if (membership.status !== 'active' || profile.status !== 'active')
    redirect('/access?reason=inactive')
  return { client, user, membership, profile }
}
export async function requireOperator(ownerOnly = false) {
  const next = ownerOnly ? '/admin' : '/staff'
  const { client, user } = await session(next)
  let query = client
    .from('staff_memberships')
    .select('store_id,role,stores(require_owner_mfa,status)')
    .eq('user_id', user.id)
    .eq('status', 'active')
  if (ownerOnly) query = query.eq('role', 'owner')
  const { data, error } = await query.order('store_id').limit(1).maybeSingle()
  if (error) throw new Error('Unable to verify store access.')
  if (!data) redirect('/access?reason=permission')
  const store = (Array.isArray(data.stores) ? data.stores[0] : data.stores) as {
    require_owner_mfa: boolean
    status: string
  } | null
  if (!store || store.status !== 'active') redirect('/access?reason=inactive')
  if (data.role === 'owner' && store.require_owner_mfa) {
    const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel()
    if (assurance.data?.currentLevel !== 'aal2')
      redirect('/security?next=' + next)
  }
  return {
    client,
    user,
    storeId: data.store_id as string,
    role: data.role as 'staff' | 'owner',
  }
}
