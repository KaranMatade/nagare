'use server'
import { redirect } from 'next/navigation'
import { cookies, headers } from 'next/headers'
import { authConfigured, createClient } from './supabase/server'
import { phoneSchema, nameSchema, emailSchema, storeSlug, safeNext } from './validation'
import { clearPendingOtp, getPendingOtp, savePendingOtp } from './auth-flow'
import { clientAddress, limit, serviceDb } from './limits'
import { getPublicScheme } from './public-data'

type Outcome = { error?: string }
const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Please try again.'

async function recordSmsDiagnostic(slug: string, kind: string, code: string, detail: string) {
  try {
    await serviceDb().rpc('record_auth_diagnostic', {
      p_slug: slug,
      p_kind: kind,
      p_code: code,
      p_detail: detail,
    })
  } catch {
    /* Diagnostics must never leak or mask the availability response. */
  }
}

async function resolveOrigin(): Promise<string> {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN.replace(/\/$/, '')
  const h = await headers()
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000'
  const proto = h.get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https')
  return `${proto}://${host}`
}

async function send(phone: string, join: boolean, slug: string) {
  if (!authConfigured())
    throw new Error(
      'Mobile OTP is temporarily unavailable while SMS configuration is being completed. Please contact the store.',
    )
  await limit('send-mobile', phone, 4, 3600)
  await limit('send-network', await clientAddress(), 30, 3600)
  const db = await createClient()
  const { error } = await db.auth.signInWithOtp({
    phone,
    options: { shouldCreateUser: join },
  })
  if (error) {
    const code = String((error as { code?: string }).code || error.status || 'unknown')
    const msg = error.message.toLowerCase()
    if (
      code === 'over_sms_send_rate_limit' ||
      code === 'over_request_rate_limit' ||
      error.status === 429
    ) {
      throw new Error('Too many OTP requests. Please wait a minute before trying again.')
    }
    if (
      !join &&
      (code === 'user_not_found' ||
        code === 'signup_disabled' ||
        code === 'otp_disabled' ||
        msg.includes('signups not allowed'))
    ) {
      throw new Error(
        'No active membership was found for this mobile number. Please join rewards first.',
      )
    }
    if (
      code === 'sms_send_failed' ||
      code === 'phone_provider_disabled' ||
      code === 'provider_disabled' ||
      (error.status ?? 0) >= 500 ||
      msg.includes('sms') ||
      msg.includes('provider') ||
      msg.includes('twilio')
    ) {
      await recordSmsDiagnostic(
        slug,
        join ? 'join_otp' : 'login_otp',
        code,
        'OTP delivery failed; verify Supabase Phone Auth and SMS provider configuration.',
      )
      throw new Error(
        'Mobile OTP delivery is temporarily unavailable while SMS setup is being completed. Please contact the store.',
      )
    }
    throw new Error(
      'Unable to send the code. Check your membership and try again later.',
    )
  }
}

async function sendEmail(email: string, join: boolean) {
  if (!authConfigured())
    throw new Error('Email sign-in is awaiting service configuration.')
  await limit('send-email', email, 4, 3600)
  await limit('send-network', await clientAddress(), 30, 3600)
  const db = await createClient()
  const origin = await resolveOrigin()
  const { error } = await db.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: join,
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent('/app')}`,
    },
  })
  if (error) {
    const code = String((error as { code?: string }).code || error.status || 'unknown')
    const msg = error.message.toLowerCase()
    if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error.status === 429) {
      throw new Error('Email rate limit reached. Please wait a few minutes or continue with Google.')
    }
    if (code === 'email_address_not_authorized') {
      throw new Error('Built-in Supabase email only sends to team addresses until custom SMTP is configured in Supabase Dashboard.')
    }
    if (!join && (code === 'user_not_found' || code === 'signup_disabled' || msg.includes('signups not allowed'))) {
      throw new Error('No membership was found for this email. Please join rewards first.')
    }
    throw new Error('Unable to send the verification email right now. Please try again later.')
  }
}

export async function requestOtp(form: FormData): Promise<Outcome> {
  if (!authConfigured())
    return {
      error:
        'Mobile OTP is awaiting SMS service setup. Please contact the store.',
    }
  const phone = phoneSchema.safeParse(form.get('phone')),
    mode = form.get('mode') === 'join' ? 'join' : 'login',
    name = nameSchema.safeParse(form.get('fullName'))
  if (!phone.success) return { error: 'Enter a valid Indian mobile number.' }
  if (mode === 'join' && (!name.success || form.get('terms') !== 'on'))
    return {
      error:
        'Enter your full name and accept the scheme terms and privacy policy.',
    }
  const slug = storeSlug.safeParse(form.get('storeSlug') || 'nagare-saraf')
  if (!slug.success) return { error: 'Unknown store.' }
  try {
    if (mode === 'join' && !(await getPublicScheme(slug.data)).active)
      return {
        error:
          'Enrollment is currently unavailable. Please check with the store.',
      }
    const previous = await getPendingOtp()
    if (previous?.phone === phone.data && previous.readyAt > Date.now())
      return { error: 'Please wait before requesting another code.' }
    await send(phone.data, mode === 'join', slug.data)
    await savePendingOtp({
      channel: 'sms',
      phone: phone.data,
      name: name.data || '',
      mode,
      marketing: form.get('marketing') === 'on',
      slug: slug.data,
      lang: (await cookies()).get('sl-lang')?.value === 'mr' ? 'mr' : 'en',
      next: safeNext(form.get('next')),
      readyAt: Date.now() + 60000,
      expiresAt: Date.now() + 300000,
    })
  } catch (e) {
    return { error: message(e) }
  }
  redirect('/verify-otp')
}

export async function requestEmailOtp(form: FormData): Promise<Outcome> {
  if (!authConfigured())
    return { error: 'Email sign-in is awaiting service configuration.' }
  const email = emailSchema.safeParse(form.get('email')),
    mode = form.get('mode') === 'join' ? 'join' : 'login',
    phone = phoneSchema.safeParse(form.get('phone')),
    name = nameSchema.safeParse(form.get('fullName'))
  if (!email.success) return { error: 'Enter a valid email address.' }
  if (mode === 'join') {
    if (!name.success || form.get('terms') !== 'on')
      return { error: 'Enter your full name and accept the scheme terms and privacy policy.' }
    if (!phone.success)
      return { error: 'Enter your valid 10-digit Indian mobile number for counter lookup.' }
  }
  const slug = storeSlug.safeParse(form.get('storeSlug') || 'nagare-saraf')
  if (!slug.success) return { error: 'Unknown store.' }
  try {
    if (mode === 'join' && !(await getPublicScheme(slug.data)).active)
      return { error: 'Enrollment is currently unavailable. Please check with the store.' }
    const previous = await getPendingOtp()
    if (previous?.channel === 'email' && previous.email === email.data && previous.readyAt > Date.now())
      return { error: 'Please wait before requesting another code.' }
    await sendEmail(email.data, mode === 'join')
    await savePendingOtp({
      channel: 'email',
      phone: phone.success ? phone.data : '',
      email: email.data,
      name: name.data || '',
      mode,
      marketing: form.get('marketing') === 'on',
      slug: slug.data,
      lang: (await cookies()).get('sl-lang')?.value === 'mr' ? 'mr' : 'en',
      next: safeNext(form.get('next')),
      readyAt: Date.now() + 60000,
      expiresAt: Date.now() + 300000,
    })
  } catch (e) {
    return { error: message(e) }
  }
  redirect('/verify-otp')
}

export async function startGoogleAuth(form: FormData): Promise<Outcome> {
  if (!authConfigured())
    return { error: 'Google sign-in is awaiting service configuration.' }
  const next = safeNext(form.get('next'))
  const slug = storeSlug.safeParse(form.get('storeSlug') || 'nagare-saraf')
  const origin = await resolveOrigin()
  const db = await createClient()
  const callback = `${origin}/auth/callback?next=${encodeURIComponent(next)}&slug=${encodeURIComponent(slug.success ? slug.data : 'nagare-saraf')}`
  const { data, error } = await db.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: callback },
  })
  if (error || !data.url)
    return { error: 'Google sign-in is not enabled on Supabase yet.' }
  redirect(data.url)
}

export async function completeOAuthEnrollment(form: FormData): Promise<Outcome> {
  if (!authConfigured())
    return { error: 'Enrollment is awaiting service configuration.' }
  const phone = phoneSchema.safeParse(form.get('phone')),
    name = nameSchema.safeParse(form.get('fullName')),
    slug = storeSlug.safeParse(form.get('storeSlug') || 'nagare-saraf')
  if (!name.success || form.get('terms') !== 'on')
    return { error: 'Enter your full name and accept the scheme terms and privacy policy.' }
  if (!phone.success)
    return { error: 'Enter your valid 10-digit Indian mobile number.' }
  if (!slug.success) return { error: 'Unknown store.' }
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return { error: 'Your sign-in session expired. Please sign in again.' }
  const lang = (await cookies()).get('sl-lang')?.value === 'mr' ? 'mr' : 'en'
  const enrolled = await db.rpc('enroll_member_with_phone', {
    p_slug: slug.data,
    p_name: name.data,
    p_phone: phone.data,
    p_marketing: form.get('marketing') === 'on',
    p_lang: lang,
  })
  if (enrolled.error) {
    return { error: enrolled.error.message || 'Enrollment could not finish.' }
  }
  redirect(safeNext(form.get('next')))
}

export async function resendOtp(): Promise<Outcome> {
  if (!authConfigured())
    return { error: 'OTP service is awaiting setup.' }
  const p = await getPendingOtp()
  if (!p) return { error: 'Your session expired. Request a new code.' }
  if (p.readyAt > Date.now())
    return { error: 'Please wait before requesting another code.' }
  try {
    if (p.channel === 'email' && p.email) {
      await sendEmail(p.email, p.mode === 'join')
    } else {
      await send(p.phone, p.mode === 'join', p.slug)
    }
    await savePendingOtp({
      ...p,
      readyAt: Date.now() + 60000,
      expiresAt: Date.now() + 300000,
    })
    return {}
  } catch (e) {
    return { error: message(e) }
  }
}

export async function verifyOtp(form: FormData): Promise<Outcome> {
  if (!authConfigured())
    return { error: 'OTP service is awaiting setup.' }
  const otp = form.get('otp'),
    p = await getPendingOtp()
  if (!p) return { error: 'Your session expired. Request a new code.' }
  if (typeof otp !== 'string' || !/^\d{6}$/.test(otp))
    return { error: 'Enter all six digits.' }
  try {
    const target = p.channel === 'email' ? (p.email ?? '') : p.phone
    await limit('verify-mobile', target, 8, 900)
    const db = await createClient()
    const { error } =
      p.channel === 'email' && p.email
        ? await db.auth.verifyOtp({ email: p.email, token: otp, type: 'email' })
        : await db.auth.verifyOtp({ phone: p.phone, token: otp, type: 'sms' })
    if (error) return { error: 'This code is incorrect or has expired.' }
    if (p.mode === 'join') {
      const enrolled =
        p.channel === 'email'
          ? await db.rpc('enroll_member_with_phone', {
              p_slug: p.slug,
              p_name: p.name,
              p_phone: p.phone,
              p_marketing: p.marketing,
              p_lang: p.lang,
            })
          : await db.rpc('enroll_member', {
              p_slug: p.slug,
              p_name: p.name,
              p_marketing: p.marketing,
              p_lang: p.lang,
            })
      if (enrolled.error) {
        await db.auth.signOut({ scope: 'local' })
        return {
          error:
            p.channel === 'email' && enrolled.error.message
              ? enrolled.error.message
              : 'Enrollment could not finish. Please request a fresh code.',
        }
      }
    }
    await clearPendingOtp()
  } catch (e) {
    return { error: message(e) }
  }
  redirect(p.next)
}

export async function logout() {
  const db = await createClient()
  await db.auth.signOut({ scope: 'local' })
  await clearPendingOtp()
  redirect('/')
}
