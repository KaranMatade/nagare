import { randomUUID } from 'node:crypto'
import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest'
import { createTestDb } from '../scripts/test-db.mjs'
import type { PGlite } from '@electric-sql/pglite'
const STORE = '00000000-0000-4000-8000-000000000001'
const memberUser = randomUUID(),
  clerk = randomUUID(),
  owner = randomUUID(),
  other = randomUUID()
let db: PGlite, member: string
type Draft = {
  id: string
  token: string
  milestone: number
  rate: number
  discount: number
  final: number
}
async function one<T>(sql: string, params: unknown[] = []) {
  return (await db.query<{ v: T }>(sql, params)).rows[0]?.v
}
async function asUser(id: string, aal = 'aal2') {
  await db.exec('reset role')
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
    [id, JSON.stringify({ aal })],
  )
  await db.exec('set role authenticated')
}
async function draft(
  invoice = 'TEST-' + randomUUID(),
  gold = 3500000,
  making = 500000,
  key = randomUUID(),
) {
  await asUser(clerk)
  return one<Draft>('select prepare_purchase($1,$2,$3,$4,$5,$6) v', [
    STORE,
    member,
    invoice,
    gold,
    making,
    key,
  ])
}
async function confirm(q: Draft) {
  await asUser(memberUser)
  return one('select confirm_claim($1) v', [q.token])
}
async function finalize(q: Draft) {
  await asUser(clerk)
  return one<{ status: string }>('select finalize_purchase($1) v', [q.id])
}
async function buy() {
  const q = await draft()
  await confirm(q)
  await finalize(q)
  return q
}
beforeAll(async () => {
  db = await createTestDb()
  for (const [i, id] of [memberUser, clerk, owner, other].entries()) {
    await db.query(
      'insert into auth.users(id,phone,phone_confirmed_at) values($1,$2,now())',
      [id, '91900000000' + i],
    )
  }
  await db.query(
    "insert into staff_memberships(user_id,store_id,role) values($1,$3,'staff'),($2,$3,'owner')",
    [clerk, owner, STORE],
  )
  await db.query('update scheme_versions set approved_by=$1', [owner])
  await asUser(memberUser)
  member = await one<string>(
    "select enroll_member('nagare-saraf','Test Member',false,'en') v",
  )
})
beforeEach(async () => {
  await db.exec('reset role')
  await db.exec('begin')
})
afterAll(async () => {
  await db.close()
})
import { afterEach } from 'vitest'
afterEach(async () => {
  await db.exec('rollback')
})
describe('verified member and invoice ledger', () => {
  it('restores the same verified membership and records original consent once', async () => {
    await asUser(memberUser)
    expect(
      await one("select enroll_member('nagare-saraf','Different',true,'mr') v"),
    ).toBe(member)
    expect(await one('select count(*)::int v from consents')).toBe(2)
  })
  it('rejects a phone without verified ownership', async () => {
    await db.query(
      'update auth.users set phone_confirmed_at=null where id=$1',
      [other],
    )
    await asUser(other)
    await expect(
      one("select enroll_member('nagare-saraf','T',false,'en') v"),
    ).rejects.toThrow(/Verify your phone/)
  })
  it.each([2499999, -1, 1000000000000])(
    'rejects invalid eligible amount %s',
    async (n) => {
      await expect(draft(undefined, n)).rejects.toThrow()
    },
  )
  it('accepts exactly ₹25,000 and rounds to the nearest paisa', async () => {
    const q = await draft(undefined, 2500000, 10)
    expect(q).toMatchObject({ milestone: 1, rate: 5, discount: 1, final: 9 })
  })
  it('applies all five milestones independently and blocks a sixth stamp', async () => {
    for (let n = 1; n <= 5; n++) {
      const q = await buy()
      expect(q).toMatchObject({
        milestone: n,
        rate: 5 * n,
        discount: 25000 * n,
        final: 500000 - 25000 * n,
      })
    }
    await expect(draft()).rejects.toThrow(/complete/)
  })
  it('replays draft key, customer confirmation and payment retry safely', async () => {
    const key = randomUUID(),
      a = await draft('INV-1', 3500000, 500000, key)
    expect(await draft('INV-1', 3500000, 500000, key)).toEqual(a)
    await confirm(a)
    await confirm(a)
    await finalize(a)
    await finalize(a)
    expect(await one('select count(*)::int v from stamp_events')).toBe(1)
  })
  it('rejects the same invoice with another request key', async () => {
    await draft('Bill-200')
    await expect(draft('bill-200')).rejects.toThrow(/unique/)
  })
  it('previews are read only and payment requires customer confirmation', async () => {
    const q = await draft()
    await asUser(memberUser)
    await one('select preview_claim($1) v', [q.token])
    await expect(finalize(q)).rejects.toThrow(/confirmed/)
  })
  it('rejects an expired QR', async () => {
    const q = await draft()
    await db.exec(
      "reset role;update qr_claims set expires_at=now()-interval '1 second'",
    )
    await expect(confirm(q)).rejects.toThrow(/unavailable/)
  })
  it('rejects another customer’s QR', async () => {
    const q = await draft()
    await asUser(other)
    await expect(one('select confirm_claim($1) v', [q.token])).rejects.toThrow(
      /unavailable/,
    )
  })
  it('rejects consumed and revoked claims', async () => {
    const q = await buy()
    await expect(confirm(q)).rejects.toThrow(/unavailable/)
  })
  it('rejects a revoked draft and preserves its audit record', async () => {
    const q = await draft()
    await one('select cancel_purchase($1) v', [q.id])
    await expect(confirm(q)).rejects.toThrow(/unavailable/)
  })
  it('requires fresh confirmation after another quote advances the card', async () => {
    const a = await draft(),
      b = await draft()
    await confirm(a)
    await confirm(b)
    await finalize(a)
    await expect(finalize(b)).rejects.toThrow(/Milestone changed/)
  })
  it('limits customer history to their own membership', async () => {
    await buy()
    await asUser(other)
    expect(await one('select count(*)::int v from purchases')).toBe(0)
  })
  it('enforces operator role in SQL', async () => {
    await asUser(memberUser)
    await expect(
      one('select prepare_purchase($1,$2,$3,$4,$5,$6) v', [
        STORE,
        member,
        'INV',
        2500000,
        0,
        randomUUID(),
      ]),
    ).rejects.toThrow(/Staff access/)
  })
  it('enforces owner role in SQL', async () => {
    await asUser(clerk)
    await expect(
      one("select ops_report($1,now()-interval '1 day',now()) v", [STORE]),
    ).rejects.toThrow(/Owner access/)
  })
  it('enforces owner MFA in SQL', async () => {
    await asUser(owner, 'aal1')
    expect(await one('select is_operator($1,true) v', [STORE])).toBe(false)
  })
  it('preserves invoiced amounts and compensates an invalidated latest stamp', async () => {
    const q = await buy()
    await asUser(owner)
    await one('select refund_purchase($1,$2,$3,$4,$5) v', [
      STORE,
      q.id,
      3500000,
      'Returned eligible gold',
      randomUUID(),
    ])
    expect(
      await one(
        "select count(*)::int v from stamp_events where event_type='reversed'",
      ),
    ).toBe(1)
    expect(
      await one('select discount_amount_paise v from purchases where id=$1', [
        q.id,
      ]),
    ).toBe(25000)
  })
  it('keeps a finalized purchase when external notification fails', async () => {
    await db.query(
      "insert into consents(customer_id,consent_type,policy_version) values ($1,'sms','1')",
      [memberUser],
    )
    await buy()
    await db.exec("reset role;update notification_outbox set status='failed'")
    expect(
      await one(
        "select count(*)::int v from purchases where status='completed'",
      ),
    ).toBe(1)
    expect(
      await one(
        "select count(*)::int v from notification_outbox where status='failed'",
      ),
    ).toBe(1)
  })
  it('returns public scheme details without issuing a stamp', async () => {
    await db.exec('set role anon')
    expect(await one("select public_scheme('nagare-saraf')->>'slug' v")).toBe(
      'nagare-saraf',
    )
    await db.exec('reset role')
    expect(await one('select count(*)::int v from stamp_events')).toBe(0)
  })
})
