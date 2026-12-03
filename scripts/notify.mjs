import { createClient } from '@supabase/supabase-js'
const e = process.env
const db = createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const channels = []
if (e.TWILIO_ACCOUNT_SID && e.TWILIO_AUTH_TOKEN && e.TWILIO_FROM)
  channels.push('sms')
if (
  e.WHATSAPP_PHONE_ID &&
  e.WHATSAPP_ACCESS_TOKEN &&
  e.WHATSAPP_API_VERSION &&
  e.WHATSAPP_TEMPLATE_NAME
)
  channels.push('whatsapp')
if (e.RESEND_API_KEY && e.EMAIL_FROM) channels.push('email')
function request(job) {
  const body =
    {
      membership_created: 'Welcome to Suvarn Labh. Your membership is ready.',
      purchase_finalized:
        'Your purchase is verified. View the stamp and savings in your membership.',
      cycle_completed: 'You have earned all five Suvarn Labh stamps.',
      refund_adjustment:
        'A loyalty adjustment is available in your purchase history.',
    }[job.template] || 'You have a new Suvarn Labh membership update.'
  if (job.channel === 'sms')
    return [
      `https://api.twilio.com/2010-04-01/Accounts/${e.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        headers: {
          Authorization:
            'Basic ' +
            Buffer.from(
              e.TWILIO_ACCOUNT_SID + ':' + e.TWILIO_AUTH_TOKEN,
            ).toString('base64'),
        },
        body: new URLSearchParams({
          From: e.TWILIO_FROM,
          To: job.destination,
          Body: body,
        }),
      },
    ]
  if (job.channel === 'whatsapp')
    return [
      `https://graph.facebook.com/${e.WHATSAPP_API_VERSION}/${e.WHATSAPP_PHONE_ID}/messages`,
      {
        headers: {
          Authorization: 'Bearer ' + e.WHATSAPP_ACCESS_TOKEN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: job.destination,
          type: 'template',
          template: {
            name: e.WHATSAPP_TEMPLATE_NAME,
            language: { code: e.WHATSAPP_TEMPLATE_LANGUAGE || 'en' },
          },
        }),
      },
    ]
  return [
    'https://api.resend.com/emails',
    {
      headers: {
        Authorization: 'Bearer ' + e.RESEND_API_KEY,
        'Content-Type': 'application/json',
        'Idempotency-Key': job.id,
      },
      body: JSON.stringify({
        from: e.EMAIL_FROM,
        to: job.destination,
        subject: 'Suvarn Labh membership update',
        text: body,
      }),
    },
  ]
}
for (let i = 0; channels.length && i < 100; i++) {
  const { data: job, error } = await db.rpc('take_delivery', {
    p_channels: channels,
  })
  if (error) throw new Error('Unable to claim notification.')
  if (!job) break
  const [url, options] = request(job)
  let status = 'uncertain',
    reference = null
  try {
    const r = await fetch(url, {
      ...options,
      method: 'POST',
      signal: AbortSignal.timeout(15000),
    })
    if (r.ok) {
      const result = await r.json()
      reference = result.sid || result.id || result.messages?.[0]?.id || null
      status = 'sent'
    } else if (r.status === 429 || (r.status >= 500 && job.channel === 'email'))
      status = job.attempts >= 6 ? 'failed' : 'queued'
    else if (r.status >= 400 && r.status < 500) status = 'failed'
  } catch {
    /* A timeout after provider acceptance needs reconciliation before resending. */
  }
  const update = await db
    .from('notification_outbox')
    .update({
      status,
      provider_reference: reference,
      available_at: new Date(
        Date.now() + 30000 * 2 ** job.attempts,
      ).toISOString(),
    })
    .eq('id', job.id)
    .eq('status', 'sending')
  if (update.error) throw new Error('Unable to record notification outcome.')
}
