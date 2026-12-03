// Provision synthetic staff identities only on an explicitly local Supabase stack.
import {createClient} from '@supabase/supabase-js'
const endpoint=new URL(process.env.SUPABASE_URL)
if(!['127.0.0.1','localhost','[::1]'].includes(endpoint.hostname)||process.env.NODE_ENV==='production')throw new Error('This seed requires a local development Supabase URL.')
const db=createClient(endpoint.href,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
const store='00000000-0000-4000-8000-000000000001'
const accounts=await db.auth.admin.listUsers({perPage:1000});if(accounts.error)throw accounts.error
for(const [phone,role] of [['+919000000081','staff'],['+919000000082','owner']]){
 let user=accounts.data.users.find(u=>u.phone?.replace(/^\+/,'')===phone.slice(1))
 if(!user){const created=await db.auth.admin.createUser({phone,phone_confirm:true,...(role==='owner'?{email:'owner@example.test',email_confirm:true}:{})});if(created.error)throw created.error;user=created.data.user}
 const saved=await db.from('staff_memberships').upsert({user_id:user.id,store_id:store,role,status:'active'})
 if(saved.error)throw saved.error
}
console.log('Local staff and owner accounts are ready.')

