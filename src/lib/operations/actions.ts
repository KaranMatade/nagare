'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireOperator } from '@/lib/session'

export type OpResult = { error?: string; message?: string; to?: string }
const uuid = z.uuid()
const amount = z
  .string()
  .trim()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    'Enter an amount with up to two decimal places.',
  )
  .transform((s) => {
    const [whole, fraction = ''] = s.split('.')
    return Number(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0')))
  })
  .pipe(z.number().int().max(999999999999))
const status = z.enum(['active', 'inactive'])
const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const id = (f: FormData, k: string) => uuid.parse(text(f, k))
const limitText = (s: string, min: number, max: number) =>
  z.string().min(min).max(max).parse(s)
function friendlyError(error: { code?: string; message?: string }) {
  if (error.code === '23505')
    return 'This invoice or request already exists. Open its existing transaction.'
  if (error.code === 'P0001')
    return error.message || 'This operation could not be completed.'
  if (error.code === 'P0002')
    return 'The record was unavailable for this store. Refresh and try again.'
  return 'The update could not be saved. Check the details and try again.'
}
export async function mutate(
  action: string,
  base: '/admin' | '/staff',
  _prior: OpResult,
  form: FormData,
): Promise<OpResult> {
  if (base !== '/admin' && base !== '/staff') return { error: 'Unknown workspace.' }
  const counter = ['prepare', 'finalize', 'cancel']
  const { client, storeId } = await requireOperator(
    !counter.includes(action) || base === '/admin',
  )
  try {
    const rpc = async (name: string, args: Record<string, unknown>) => {
      const { data, error } = await client.rpc(name, args)
      if (error) throw new Error(friendlyError(error))
      return data
    }
    let message = 'Changes saved.',
      to: string | undefined
    switch (action) {
      case 'prepare': {
        const p = await rpc('prepare_purchase', {
          p_store: storeId,
          p_member: id(form, 'member'),
          p_invoice: z
            .string()
            .regex(
              /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,63}$/,
              'Enter a valid invoice reference.',
            )
            .parse(text(form, 'invoice')),
          p_gold: amount.parse(text(form, 'gold')),
          p_making: amount.parse(text(form, 'making')),
          p_key: id(form, 'key'),
        })
        to = base + '/purchases/' + p.id
        message = 'Purchase prepared. Show the claim QR to the customer.'
        break
      }
      case 'finalize':
      case 'cancel': {
        const purchase = id(form, 'purchase')
        const { data, error } = await client
          .from('purchases')
          .select('id')
          .eq('id', purchase)
          .eq('store_id', storeId)
          .maybeSingle()
        if (error || !data)
          throw new Error('Invoice unavailable for this store.')
        if (action === 'finalize' && form.get('paid') !== 'on')
          throw new Error('Confirm payment at the billing counter first.')
        await rpc(
          action === 'finalize' ? 'finalize_purchase' : 'cancel_purchase',
          { p_purchase: purchase },
        )
        message =
          action === 'finalize'
            ? 'Payment verified. The digital stamp has been issued.'
            : 'Draft cancelled and claim revoked.'
        break
      }
      case 'member':
        await rpc('ops_edit_member', {
          p_store: storeId,
          p_member: id(form, 'member'),
          p_name: limitText(text(form, 'name'), 1, 100),
          p_status: status.parse(text(form, 'status')),
        })
        break
      case 'scheme': {
        if (form.get('approve') !== 'on')
          throw new Error(
            'Confirm the eligible amount definition before publishing.',
          )
        const rates = Array.from({ length: 5 }, (_, i) =>
          z
            .string()
            .regex(/^\d{1,3}$/)
            .transform(Number)
            .pipe(z.number().int().min(0).max(100))
            .parse(text(form, 'rate' + i)),
        )
        const days = text(form, 'days')
        await rpc('ops_set_scheme', {
          p_store: storeId,
          p_min: amount.parse(text(form, 'minimum')),
          p_rates: rates,
          p_days: days
            ? z.coerce.number().int().min(1).max(3650).parse(days)
            : null,
          p_active: form.get('active') === 'on',
          p_restart: form.get('restart') === 'on',
          p_definition: limitText(text(form, 'definition'), 10, 1000),
        })
        message = 'Scheme version approved and published.'
        break
      }
      case 'store': {
        const contact = {
          phone: z
            .string()
            .regex(/^[+()\d -]{5,30}$/)
            .or(z.literal(''))
            .parse(text(form, 'phone')),
          email: z.email().or(z.literal('')).parse(text(form, 'email')),
          address: limitText(text(form, 'address'), 0, 500),
          hours: limitText(text(form, 'hours'), 0, 150),
        }
        await rpc('ops_set_store', {
          p_store: storeId,
          p_contact: contact,
          p_ttl: z.coerce
            .number()
            .int()
            .min(2)
            .max(30)
            .parse(text(form, 'ttl')),
        })
        break
      }
      case 'staff':
        await rpc('ops_set_staff', {
          p_store: storeId,
          p_user: id(form, 'user'),
          p_status: status.parse(text(form, 'status')),
        })
        message = 'Store access updated.'
        break
      case 'refund': {
        const result = await rpc('refund_purchase', {
          p_store: storeId,
          p_purchase: id(form, 'purchase'),
          p_amount: amount.parse(text(form, 'amount')),
          p_reason: limitText(text(form, 'reason'), 5, 500),
          p_key: id(form, 'key'),
        })
        message =
          result.outcome === 'review'
            ? 'Refund recorded. Later rewards require owner review.'
            : result.outcome === 'adjusted'
              ? 'Refund recorded and the stamp reversed.'
              : 'Refund recorded.'
        break
      }
      case 'review':
        await rpc('ops_review_refund', {
          p_store: storeId,
          p_refund: id(form, 'refund'),
          p_note: limitText(text(form, 'note'), 5, 500),
        })
        message = 'Review saved. Historical rewards retained.'
        break
      case 'request':
        await rpc('resolve_member_request', {
          p_store: storeId,
          p_id: id(form, 'request'),
        })
        message = 'Request marked as resolved.'
        break
      default:
        throw new Error('Unknown action.')
    }
    revalidatePath(base, 'layout')
    revalidatePath('/app', 'layout')
    return { message, to }
  } catch (e) {
    if (e instanceof z.ZodError)
      return {
        error:
          'Check the fields and try again. ' + (e.issues[0]?.message ?? ''),
      }
    return {
      error: e instanceof Error ? e.message : 'Unable to save the changes.',
    }
  }
}
