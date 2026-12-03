import 'server-only'
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto'
import { cookies } from 'next/headers'
type Pending = {
  channel?: 'sms' | 'email'
  phone: string
  email?: string
  name: string
  marketing: boolean
  lang: string
  mode: 'join' | 'login'
  slug: string
  next: string
  readyAt: number
  expiresAt: number
}
const cookie = 'sl-enrollment'
function key() {
  const value = process.env.AUTH_FLOW_SECRET
  if (!value || value.length < 32)
    throw new Error('Authentication service is awaiting configuration.')
  return createHash('sha256').update(value).digest()
}
export async function savePendingOtp(value: Pending) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final(),
  ])
  ;(await cookies()).set(
    cookie,
    Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url'),
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: Math.ceil((value.expiresAt - Date.now()) / 1000),
      path: '/',
    },
  )
}
export async function getPendingOtp(): Promise<Pending | null> {
  const value = (await cookies()).get(cookie)?.value
  if (!value) return null
  try {
    const buf = Buffer.from(value, 'base64url'),
      d = createDecipheriv('aes-256-gcm', key(), buf.subarray(0, 12))
    d.setAuthTag(buf.subarray(12, 28))
    const p = JSON.parse(
      Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString(),
    ) as Pending
    return p.expiresAt > Date.now() ? p : null
  } catch {
    return null
  }
}
export async function clearPendingOtp() {
  ;(await cookies()).delete(cookie)
}
