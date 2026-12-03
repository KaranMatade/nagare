import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { Webhook } from 'npm:standardwebhooks@1.0.0'

/**
 * Supabase Auth "Send SMS" Hook for Suvarn Labh.
 * Verifies the Standard Webhooks signature from Supabase Auth, then delivers
 * the 6-digit OTP over WhatsApp Cloud API (preferred) or an Indian DLT / Twilio SMS route.
 * Never logs phone numbers, OTP codes, or credentials.
 */

type HookPayload = {
  user?: { id?: string; phone?: string }
  sms?: { otp?: string }
}

function getSecrets(): string[] {
  const raw = Deno.env.get('SEND_SMS_HOOK_SECRET') ?? ''
  return raw
    .split('|')
    .map((s) => s.trim().replace(/^v1,whsec_/, ''))
    .filter(Boolean)
}

function normalizeWaPhone(phone: string): string {
  return phone.replace(/[^\d]/g, '')
}

function normalizeE164(phone: string): string {
  const digits = normalizeWaPhone(phone)
  return '+' + digits
}

async function sendViaWhatsApp(phone: string, otp: string): Promise<boolean> {
  const phoneId = Deno.env.get('WHATSAPP_PHONE_ID')
  const token = Deno.env.get('WHATSAPP_ACCESS_TOKEN')
  const template = Deno.env.get('WHATSAPP_OTP_TEMPLATE')
  const apiVersion = Deno.env.get('WHATSAPP_API_VERSION') || 'v21.0'
  const lang = Deno.env.get('WHATSAPP_OTP_LANG') || 'en'
  if (!phoneId || !token || !template) return false

  const res = await fetch(
    `https://graph.facebook.com/${apiVersion}/${phoneId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalizeWaPhone(phone),
        type: 'template',
        template: {
          name: template,
          language: { code: lang },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: otp }],
            },
            {
              type: 'button',
              sub_type: 'url',
              index: '0',
              parameters: [{ type: 'text', text: otp }],
            },
          ],
        },
      }),
      signal: AbortSignal.timeout(10000),
    },
  )
  return res.ok
}

async function sendViaMsg91(phone: string, otp: string): Promise<boolean> {
  const authKey = Deno.env.get('MSG91_AUTH_KEY')
  const templateId = Deno.env.get('MSG91_OTP_TEMPLATE_ID')
  if (!authKey || !templateId) return false

  const res = await fetch('https://control.msg91.com/api/v5/otp', {
    method: 'POST',
    headers: {
      authkey: authKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      template_id: templateId,
      mobile: normalizeWaPhone(phone),
      otp,
    }),
    signal: AbortSignal.timeout(10000),
  })
  return res.ok
}

async function sendViaTwilio(phone: string, otp: string): Promise<boolean> {
  const sid = Deno.env.get('TWILIO_ACCOUNT_SID')
  const token = Deno.env.get('TWILIO_AUTH_TOKEN')
  const from = Deno.env.get('TWILIO_FROM')
  if (!sid || !token || !from) return false

  const auth = btoa(`${sid}:${token}`)
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        From: from,
        To: normalizeE164(phone),
        Body: `${otp} is your Suvarn Labh verification code. Do not share it with anyone.`,
      }),
      signal: AbortSignal.timeout(10000),
    },
  )
  return res.ok
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const secrets = getSecrets()
  if (!secrets.length) {
    return new Response(
      JSON.stringify({ error: { message: 'Hook secret not configured' } }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }

  const rawBody = await req.text()
  const headers = Object.fromEntries(req.headers.entries())
  let verified: HookPayload | null = null
  for (const secret of secrets) {
    try {
      const wh = new Webhook(secret)
      verified = wh.verify(rawBody, headers) as HookPayload
      break
    } catch {
      /* Try next rotated secret if configured */
    }
  }

  if (!verified) {
    return new Response(JSON.stringify({ error: { message: 'Invalid signature' } }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const phone = verified.user?.phone?.trim() ?? ''
  const otp = verified.sms?.otp?.trim() ?? ''
  if (!phone || !/^\d{6,10}$/.test(otp)) {
    return new Response(
      JSON.stringify({ error: { message: 'Invalid OTP payload' } }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    )
  }

  try {
    const delivered =
      (await sendViaWhatsApp(phone, otp)) ||
      (await sendViaMsg91(phone, otp)) ||
      (await sendViaTwilio(phone, otp))

    if (!delivered) {
      return new Response(
        JSON.stringify({
          error: {
            http_code: 503,
            message: 'No WhatsApp or SMS delivery provider succeeded.',
          },
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      )
    }

    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch {
    return new Response(
      JSON.stringify({
        error: { http_code: 502, message: 'OTP delivery provider error.' },
      }),
      { status: 502, headers: { 'Content-Type': 'application/json' } },
    )
  }
})
