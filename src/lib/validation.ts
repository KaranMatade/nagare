import { z } from 'zod'
export const phoneSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s()-]/g, ''))
  .transform((s) =>
    s.startsWith('+91')
      ? s.slice(3)
      : s.startsWith('91') && s.length === 12
        ? s.slice(2)
        : s,
  )
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid Indian mobile number.'))
  .transform((s) => '+91' + s)
export const nameSchema = z.string().trim().min(1).max(100)
export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254)
export const storeSlug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/)
export function safeNext(x: unknown) {
  return typeof x === 'string' &&
    /^\/(app|staff|admin|claim)(\/[\w/-]*)?$/.test(x)
    ? x
    : '/app'
}
