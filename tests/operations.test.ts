import { randomUUID } from 'node:crypto'
import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDb } from '../scripts/test-db.mjs'

const store = '00000000-0000-4000-8000-000000000001'
const secondStore = randomUUID()
const memberUser = randomUUID()
const owner = randomUUID()
const staff = randomUUID()
let db: PGlite
let membership: string
let foreignMember: string
let completedInvoice: string

async function scalar<T>(sql: string, params: unknown[] = []) {
  const result = await db.query<{ value: T }>(sql, params)
  return result.rows[0].value
}
async function actAs(id: string) {
  await db.exec('reset role')
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
    [id, '{"aal":"aal2"}'],
  )
  await db.exec('set role authenticated')
}

beforeAll(async () => {
  db = await createTestDb()
  for (const [i, id] of [memberUser, owner, staff].entries()) {
    await db.query(
      'insert into auth.users(id,phone,phone_confirmed_at) values($1,$2,now())',
      [id, '91900000100' + i],
    )
  }
  await db.query(
    "insert into staff_memberships(user_id,store_id,role) values($1,$3,'owner'),($2,$3,'staff')",
    [owner, staff, store],
  )
  await db.query(
    "insert into stores(id,slug,name) values($1,'another-shop','Other store')",
    [secondStore],
  )
  await db.query(
    "insert into schemes(store_id,name) values($1,'Other scheme')",
    [secondStore],
  )
  await db.query(
    "insert into scheme_versions(scheme_id,minimum_gold_value_paise,milestone_rates,eligible_definition) select id,2500000,array[5,10,15,20,25],'Eligible invoiced gold.' from schemes where store_id=$1",
    [secondStore],
  )
  await actAs(memberUser)
  membership = await scalar<string>(
    "select enroll_member('nagare-saraf','Test Member',false,'en') value",
  )
  foreignMember = await scalar<string>(
    "select enroll_member('another-shop','Test Member',false,'en') value",
  )
  await actAs(owner)
  await db.query(
    "select ops_set_scheme($1,2500000,array[5,10,15,20,25],null,false,true,'Eligible invoiced gold excluding other charges.')",
    [store],
  )
  await actAs(staff)
  const draft = await scalar<{ id: string; token: string }>(
    "select prepare_purchase($1,$2,'SL-01',3500000,500000,$3) value",
    [store, membership, randomUUID()],
  )
  completedInvoice = draft.id
  await actAs(memberUser)
  await db.query('select confirm_claim($1)', [draft.token])
  await actAs(staff)
  await db.query('select finalize_purchase($1)', [draft.id])
})
afterAll(async () => {
  await db.close()
})

describe('store operations', () => {
  it('matches a verified phone number and returns masked customer details', async () => {
    await actAs(staff)
    const result = await db.query<{
      masked_phone: string
      stamps: number
      next_rate: number
    }>("select * from ops_members($1,'9000001000')", [store])
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0]).toMatchObject({
      masked_phone: '•••• 1000',
      stamps: 1,
      next_rate: 10,
    })
  })
  it('limits owner notices to their store when a member joins two stores', async () => {
    await actAs(owner)
    const result = await db.query<{ membership_id: string }>(
      'select membership_id from notifications order by created_at',
    )
    expect(result.rows.length).toBe(2)
    expect(result.rows.every((r) => r.membership_id === membership)).toBe(true)
  })
  it('prevents a store owner from exporting another store membership', async () => {
    await actAs(owner)
    await expect(
      db.query('select ops_member_export($1,$2)', [store, foreignMember]),
    ).rejects.toThrow(/Owner access/)
  })
  it('exports the member record and original invoice in paise', async () => {
    await actAs(owner)
    const record = await scalar<{
      verified_phone: string
      invoices: { invoice_number: string; discount_amount_paise: number }[]
    }>('select ops_member_export($1,$2) value', [store, membership])
    expect(record.verified_phone).toBe('+919000001000')
    expect(record.invoices).toEqual([
      expect.objectContaining({
        invoice_number: 'SL-01',
        discount_amount_paise: 25000,
      }),
    ])
    const csv = await scalar<unknown[][]>(
      "select ops_invoice_export($1,'sl-','completed',null,null) value",
      [store],
    )
    expect(csv).toHaveLength(1)
    expect(csv[0].slice(4, 11)).toEqual([
      3500000,
      500000,
      1,
      5,
      25000,
      475000,
      'completed',
    ])
  })
  it('calculates report totals from finalized invoices', async () => {
    await actAs(owner)
    expect(
      await scalar(
        "select ops_report($1,now()-interval '1 day',now()+interval '1 day') value",
        [store],
      ),
    ).toMatchObject({
      customers: 1,
      registrations: 1,
      gold: 3500000,
      savings: 25000,
      issued: 1,
      completed: 0,
      purchases: 1,
      milestones: [1, 0, 0, 0, 0],
    })
  })
  it('projects consumed claim status to staff and hides it from the member', async () => {
    await actAs(staff)
    expect(
      await scalar(
        'select status value from ops_claim_status where purchase_id=$1',
        [completedInvoice],
      ),
    ).toBe('consumed')
    await actAs(memberUser)
    expect(
      await scalar('select count(*)::int value from ops_claim_status'),
    ).toBe(0)
  })
  it('blocks staff exports and staff access to another store', async () => {
    await actAs(staff)
    await expect(
      db.query("select ops_invoice_export($1,'','',null,null)", [store]),
    ).rejects.toThrow(/Owner access/)
    await expect(
      db.query("select * from ops_invoice_export_batch($1)", [store]),
    ).rejects.toThrow(/Owner access/)
    await expect(
      db.query('select * from ops_members($1)', [secondStore]),
    ).rejects.toThrow(/Store access/)
  })
  it('supports normalized +91 and name lookups, batched invoice export, and sanitized auth diagnostics', async () => {
    await actAs(staff)
    const byPlus91 = await db.query<{ masked_phone: string }>(
      "select masked_phone from ops_members($1,'+91 90000 01000')",
      [store],
    )
    expect(byPlus91.rows).toHaveLength(1)
    const byName = await db.query<{ full_name: string }>(
      "select full_name from ops_members($1,'test member')",
      [store],
    )
    expect(byName.rows).toHaveLength(1)

    await actAs(owner)
    const batch = await db.query<{ invoice_number: string; discount_amount_paise: number }>(
      "select invoice_number, discount_amount_paise from ops_invoice_export_batch($1,'sl-','completed',null,null,null,null,500)",
      [store],
    )
    expect(batch.rows).toHaveLength(1)
    expect(batch.rows[0]).toMatchObject({
      invoice_number: 'SL-01',
      discount_amount_paise: 25000,
    })

    const scheme = await scalar<{ approved: boolean; media: unknown[] }>(
      "select public_scheme('nagare-saraf') value",
    )
    expect(scheme.approved).toBe(true)
    expect(Array.isArray(scheme.media)).toBe(true)

    await expect(
      db.query("select record_auth_diagnostic('nagare-saraf','login_otp','sms_send_failed','test')"),
    ).rejects.toThrow(/permission denied/)

    await db.exec('reset role')
    await db.exec('set role service_role')
    await db.query(
      "select record_auth_diagnostic('nagare-saraf','login_otp','sms_send_failed','test')",
    )
    await actAs(owner)
    const diag = await db.query<{ action: string; metadata: { code: string } }>(
      "select action, metadata from audit_logs where action='auth_sms_diagnostic'",
    )
    expect(diag.rows).toHaveLength(1)
    expect(diag.rows[0].metadata.code).toBe('sms_send_failed')

    await db.exec('reset role')
    const emailUser = randomUUID()
    await db.query(
      'insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',
      [emailUser, 'customer@example.test'],
    )
    await actAs(emailUser)
    const emailMemberId = await scalar<string>(
      "select enroll_member_with_phone('nagare-saraf','Email Member','+919000001099',false,'en') value",
    )
    expect(emailMemberId).toBeTruthy()
    await db.exec('reset role')
    const dupUser = randomUUID()
    await db.query(
      'insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',
      [dupUser, 'dup@example.test'],
    )
    await actAs(dupUser)
    await expect(
      db.query("select enroll_member_with_phone('nagare-saraf','Dup Member','+919000001099',false,'en')"),
    ).rejects.toThrow(/already linked/)
  })
})
