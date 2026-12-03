import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { createTestDb } from '../scripts/test-db.mjs'
import { claimToken, date, money } from '../src/components/customer/format'

describe('manual invoice codes', () => {
  const origin = 'https://rewards.example'
  const code = 'fa'.repeat(32)
  it('accepts a printed code and a same-store claim link', () => {
    for (const input of [code, ' '+code+' ', origin+'/claim/'+code, '/claim/'+code]) {
      expect(claimToken(input, origin)).toBe(code)
    }
  })
  it.each(['NS-001', 'z'.repeat(64), 'ab'.repeat(16), 'https://other.example/claim/'+code, origin+'/join/store', origin+'/claim/'+code+'?next=/app'])('declines unrelated QR content', input => {
    expect(claimToken(input, origin)).toBeNull()
  })
  it('formats exact paise and Kolkata business dates', () => {
    expect(money('100000000000000001', 'en')).toBe('₹1,00,00,00,00,00,00,000.01')
    expect(date('2026-11-29T20:15:00Z','en')).toMatch(/30 Nov 2026/)
  })
})

describe('customer wallet database permissions', () => {
  let db:PGlite
  const user = randomUUID(), other = randomUUID()
  const store='00000000-0000-4000-8000-000000000001'
  let membership:string, otherMembership:string
  async function call<T>(sql:string,params:unknown[]=[]):Promise<T> {
    return (await db.query<{value:T}>(sql,params)).rows[0]?.value
  }
  async function assume(id:string) {
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
    await db.exec('set role authenticated')
  }
  beforeAll(async () => {
    db=await createTestDb()
    await db.query("insert into auth.users(id,phone,phone_confirmed_at) values ($1,'919300000001',now()),($2,'919300000002',now())",[user,other])
    await assume(user)
    membership=await call("select enroll_member('nagare-saraf','Test One',false,'en') value")
    await assume(other)
    otherMembership=await call("select enroll_member('nagare-saraf','Test Two',false,'en') value")
  })
  beforeEach(async()=>{await assume(user);await db.exec('begin')})
  afterEach(async()=>{await db.exec('rollback')})
  afterAll(async()=>{await db.close()})
  it('opens an empty card using the published rates',async()=>{
    expect(await call('select member_wallet($1) value',[membership])).toMatchObject({cycle:1,state:'active',rates:[5,10,15,20,25],earned:[],totalSavings:'0',totalPurchases:0})
  })
  it('scopes wallet data to the current customer',async()=>{
    await expect(call('select member_wallet($1) value',[otherMembership])).rejects.toThrow(/unavailable/)
  })
  it('retains consent history through opt-in and revocation',async()=>{
    await call("select update_member_settings($1,'Asha','mr',array['sms','marketing']) value",[membership])
    await call("select update_member_settings($1,'Asha','mr',array[]::text[]) value",[membership])
    expect(await call("select count(*)::int value from consents where consent_type='sms' and revoked_at is not null")).toBe(1)
    expect(await call("select count(*)::int value from consents where consent_type in ('terms','privacy') and revoked_at is null")).toBe(2)
  })
  it('allows a direct language switch without changing other preferences',async()=>{
    await call("select set_member_language('mr') value")
    expect(await call('select preferred_language value from profiles where id=$1',[user])).toBe('mr')
    expect(await call('select count(*)::int value from consents')).toBe(2)
  })
  it('requires a verified email for email notices',async()=>{
    await expect(call("select update_member_settings($1,'Asha','en',array['email']) value",[membership])).rejects.toThrow(/Verify your email/)
  })
  it('marks only the current customer’s notices as read',async()=>{
    await db.exec('reset role')
    const foreign=await call<string>('select id value from notifications where customer_id=$1',[other])
    const own=await call<string>('select id value from notifications where customer_id=$1',[user])
    await assume(user)
    await call('select read_member_notices($1::uuid[]) value',[[own,foreign]])
    await db.exec('reset role')
    expect(await call('select read_at is null value from notifications where id=$1',[foreign])).toBe(true)
    expect(await call('select read_at is not null value from notifications where id=$1',[own])).toBe(true)
  })
  it('deduplicates open privacy requests',async()=>{
    await call("select request_member_data($1,'deletion') value",[membership])
    await call("select request_member_data($1,'deletion') value",[membership])
    expect(await call('select count(*)::int value from member_data_requests')).toBe(1)
  })
  it('reserves privacy-request resolution for the store owner',async()=>{
    await call("select request_member_data($1,'export') value",[membership])
    const request=await call<string>('select id value from member_data_requests')
    await expect(call('select resolve_member_request($1,$2) value',[request,store])).rejects.toThrow(/Owner access/)
  })
})
