import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before uploading brand media.')
  process.exit(1)
}

const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
const files = [
  { local: 'public/brand/hero-mangalsutra-dark.webp', remote: 'hero-mangalsutra-dark.webp' },
  { local: 'public/brand/hero-mangalsutra-dark-mobile.webp', remote: 'hero-mangalsutra-dark-mobile.webp' },
  { local: 'public/brand/hero-mangalsutra-warm.webp', remote: 'hero-mangalsutra-warm.webp' },
  { local: 'public/brand/hero-mangalsutra-warm-mobile.webp', remote: 'hero-mangalsutra-warm-mobile.webp' },
  { local: 'public/brand/collection-tray.webp', remote: 'collection-tray.webp' },
  { local: 'public/brand/collection-pendant.webp', remote: 'collection-pendant.webp' },
  { local: 'public/brand/collection-bridal.webp', remote: 'collection-bridal.webp' },
  { local: 'public/brand/collection-haar.webp', remote: 'collection-haar.webp' },
  { local: 'public/brand/gold-bangles.webp', remote: 'hero-bangles-desktop.webp' },
  { local: 'public/brand/gold-bangles-mobile.webp', remote: 'hero-bangles-mobile.webp' },
]

for (const file of files) {
  const bytes = await readFile(file.local)
  const { error } = await db.storage.from('brand-media').upload(file.remote, bytes, {
    contentType: 'image/webp',
    cacheControl: 'public, max-age=31536000, immutable',
    upsert: true,
  })
  if (error) {
    console.error('Failed uploading', file.remote, error.message)
    process.exit(1)
  }
  console.log('Uploaded', file.remote, bytes.length, 'bytes')
}
