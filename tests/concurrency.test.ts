import { it, expect } from 'vitest'
import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID, randomBytes } from 'node:crypto'
import { createServer } from 'node:net'
import EmbeddedPostgres from 'embedded-postgres'
import type { Client } from 'pg'
it('serializes simultaneous finalizations on independent PostgreSQL connections', async () => {
  const holder = createServer()
  await new Promise<void>((resolve) => holder.listen(0, '127.0.0.1', resolve))
  const address = holder.address()
  if (typeof address !== 'object' || !address)
    throw new Error('Port unavailable')
  await new Promise<void>((resolve) => holder.close(() => resolve()))
  const db = new EmbeddedPostgres({
    databaseDir: await mkdtemp(join(tmpdir(), 'suvarn-postgres-')),
    port: address.port,
    password: randomBytes(32).toString('hex'),
    persistent: false,
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1'],
    onLog: () => {},
    onError: () => {},
  })
  const clients: Client[] = []
  try {
    await db.initialise()
    await db.start()
    for (let i = 0; i < 3; i++) {
      const client = db.getPgClient('postgres', '127.0.0.1')
      await client.connect()
      clients.push(client)
    }
    const [setup, a, b] = clients
    await setup.query(await readFile('tests/auth-schema.sql', 'utf8'))
    for (const file of (await readdir('supabase/migrations')).sort())
      await setup.query(await readFile('supabase/migrations/' + file, 'utf8'))
    const store = '00000000-0000-4000-8000-000000000001',
      customer = randomUUID(),
      staff = randomUUID()
    await setup.query(
      "insert into auth.users(id,phone,phone_confirmed_at) values($1,'919000000001',now()),($2,'919000000002',now())",
      [customer, staff],
    )
    await setup.query(
      "insert into staff_memberships values($1,$2,'staff','active')",
      [staff, store],
    )
    await setup.query('update scheme_versions set approved_by=$1', [staff])
    for (const [client, user] of [
      [setup, customer],
      [a, staff],
      [b, staff],
    ] as const) {
      await client.query(
        "select set_config('request.jwt.claim.sub',$1,false)",
        [user],
      )
      await client.query('set role authenticated')
    }
    const member = (
      await setup.query(
        "select enroll_member('nagare-saraf','Concurrency member',false,'en') id",
      )
    ).rows[0].id
    const quotes = await Promise.all(
      [a, b].map(
        async (client, i) =>
          (
            await client.query(
              'select prepare_purchase($1,$2,$3,3500000,500000,$4) q',
              [store, member, 'INV-' + i, randomUUID()],
            )
          ).rows[0].q,
      ),
    )
    for (const quote of quotes)
      await setup.query('select confirm_claim($1)', [quote.token])
    const finished = await Promise.allSettled(
      [a, b].map((client, i) =>
        client.query('select finalize_purchase($1)', [quotes[i].id]),
      ),
    )
    expect(finished.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    expect(finished.filter((x) => x.status === 'rejected')).toHaveLength(1)
    const winner =
      quotes[finished.findIndex((x) => x.status === 'fulfilled')].id
    await Promise.all(
      [a, b].map((client) =>
        client.query('select finalize_purchase($1)', [winner]),
      ),
    )
    expect(
      (await a.query('select count(*)::int n from stamp_events')).rows[0].n,
    ).toBe(1)
  } finally {
    for (const client of clients) await client.end()
    await db.stop()
  }
}, 90000)
