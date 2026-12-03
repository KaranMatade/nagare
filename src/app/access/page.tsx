import Link from 'next/link'
import {logout} from '@/lib/auth-actions'
export default async function Access({searchParams}:{searchParams:Promise<{reason?:string}>}){const {reason}=await searchParams;return <main className="mx-auto max-w-lg p-8 pt-24"><h1 className="text-3xl font-semibold">{reason==='inactive'?'Membership inactive':'Store access required'}</h1><p className="my-6">Contact the store owner to check your account permissions.</p><Link href="/">Return home</Link><form action={logout}><button className="my-4 rounded border p-3">Sign out</button></form></main>}
