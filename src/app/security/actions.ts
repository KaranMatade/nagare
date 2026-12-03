'use server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { safeNext } from '@/lib/validation'
export async function startFactor() {
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return { error: 'Sign in again.' }
  const existing = await db.auth.mfa.listFactors()
  if (existing.error || existing.data.totp.length)
    return { error: 'Use your existing authenticator.' }
  const { data, error } = await db.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Suvarn Labh ' + Date.now(),
  })
  return error
    ? { error: 'Unable to start authenticator enrollment.' }
    : { id: data.id, secret: data.totp.secret, qr: data.totp.qr_code }
}
export async function verifyFactor(id: string, code: string, next: string) {
  if (!/^\d{6}$/.test(code)) return { error: 'Enter six digits.' }
  const db = await createClient()
  const { error } = await db.auth.mfa.challengeAndVerify({ factorId: id, code })
  if (error)
    return {
      error: 'Verification failed. Check your authenticator and try again.',
    }
  redirect(safeNext(next))
}
