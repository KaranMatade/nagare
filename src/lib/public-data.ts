import { createClient, dbConfigured } from './supabase/server'

export type PublicMediaItem = {
  slot: 'hero' | 'showcase'
  titleEn: string
  titleMr: string
  altEn: string
  altMr: string
  captionEn: string
  captionMr: string
  desktopPath: string
  mobilePath: string
  desktopWidth: number
  desktopHeight: number
  mobileWidth: number
  mobileHeight: number
}

export type PublicScheme = {
  minimumPaise: number
  rates: number[]
  slug: string
  active: boolean
  contact: { phone?: string; address?: string; email?: string; hours?: string }
  eligibleDefinition?: string
  expiryDays?: number | null
  restartEnabled?: boolean
  approved?: boolean
  media?: PublicMediaItem[]
}

export function storagePublicUrl(objectPath: string | undefined, fallback: string) {
  if (!objectPath) return fallback
  const base = process.env.SUPABASE_URL
  if (!base || !base.startsWith('https://')) return fallback
  return `${base.replace(/\/$/, '')}/storage/v1/object/public/${objectPath.replace(/^\/+/, '')}`
}

export async function getPublicScheme(
  slug = 'nagare-saraf',
): Promise<PublicScheme> {
  const defaults: PublicScheme = {
    minimumPaise: 2500000,
    rates: [5, 10, 15, 20, 25],
    slug,
    active: false,
    contact: {},
    eligibleDefinition:
      'Eligible invoiced gold value excluding stones, taxes and making charges.',
    expiryDays: null,
    restartEnabled: false,
    approved: false,
    media: [],
  }
  if (!dbConfigured()) return defaults
  const { data, error } = await (
    await createClient()
  ).rpc('public_scheme', { p_slug: slug })
  if (error || !data) return defaults
  return data as PublicScheme
}
