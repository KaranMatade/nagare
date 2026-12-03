import {storeSlug} from '@/lib/validation'
import {clientAddress,limit,serviceDb} from '@/lib/limits'
export async function POST(req:Request){if(req.headers.get('origin')!==new URL(process.env.APP_ORIGIN||req.url).origin)return new Response(null,{status:403});try{const {slug}=await req.json();if(!storeSlug.safeParse(slug).success)return new Response(null,{status:400})
 await limit('shop-visit',await clientAddress(),120,3600);const db=serviceDb();const {data:store}=await db.from('stores').select('id').eq('slug',slug).eq('status','active').maybeSingle();if(!store)return new Response(null,{status:404});const {error}=await db.from('enrollment_scans').insert({store_id:store.id});return new Response(null,{status:error?503:204})
 }catch{return new Response(null,{status:429})}}
