import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import Install from '@/components/Install'
import './globals.css'
export const metadata: Metadata = {
  title: {
    default: 'Suvarn Labh · Nagare Saraf & Sons',
    template: '%s · Suvarn Labh',
  },
  description:
    'Five digital stamps for verified gold purchases at Nagare Saraf & Sons.',
  referrer: 'no-referrer',
}
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#10100e',
}
export default async function Layout({
  children,
}: {
  children: React.ReactNode
}) {
  const lang = (await cookies()).get('sl-lang')?.value
  return (
    <html lang={lang === 'mr' ? 'mr' : 'en'}>
      <body>
        {children}
        <Install />
      </body>
    </html>
  )
}
