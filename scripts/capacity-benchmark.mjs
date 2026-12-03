import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import pg from 'pg'

const STORE_ID = '00000000-0000-4000-8000-000000000001'
const SCHEME_ID = '00000000-0000-4000-8000-000000000002'
const MEMBERS = Number(process.env.BENCH_MEMBERS || 1_000_000)
const PURCHASES = Number(process.env.BENCH_PURCHASES || 5_000_000)
const BATCH_MEMBERS = 200_000

const baseRoot = existsSync('D:\\') ? 'D:\\suvarn-bench-tmp' : os.tmpdir()
const workDir = join(baseRoot, 'suvarn-cap-' + randomBytes(4).toString('hex'))
await mkdir(workDir, { recursive: true })

async function freePort() {
  const net = await import('node:net')
  return await new Promise((resolve, reject) => {
    const s = net.createServer()
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port
      s.close(() => resolve(p))
    })
    s.on('error', reject)
  })
}

function percentile(sorted, p) {
  if (!sorted.length) return 0
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return Number(sorted[idx].toFixed(2))
}

function summarize(samples) {
  const s = [...samples].sort((a, b) => a - b)
  return {
    count: s.length,
    p50_ms: percentile(s, 50),
    p95_ms: percentile(s, 95),
    max_ms: Number((s[s.length - 1] || 0).toFixed(2)),
  }
}

async function applySchema(client) {
  await client.query(await readFile('tests/auth-schema.sql', 'utf8'))
  await client.query(
    "create or replace function auth.jwt() returns jsonb stable language sql as $$select current_setting('request.jwt.claims',true)::jsonb$$; grant usage on schema auth to authenticated,anon,service_role;",
  )
  for (const f of (await readdir('supabase/migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    await client.query(await readFile(join('supabase/migrations', f), 'utf8'))
  }
  await client.query('create extension if not exists pg_trgm;')
  await client.query('create index if not exists profile_name_trgm on profiles using gin (lower(full_name) gin_trgm_ops);')
}

const password = randomBytes(16).toString('hex')
const dbPort = await freePort()
const db = new EmbeddedPostgres({
  port: dbPort,
  password,
  databaseDir: join(workDir, 'primary'),
  persistent: false,
  postgresFlags: [
    '-c', 'listen_addresses=127.0.0.1',
    '-c', 'shared_buffers=512MB',
    '-c', 'work_mem=64MB',
    '-c', 'maintenance_work_mem=1GB',
    '-c', 'max_wal_size=6GB',
    '-c', 'checkpoint_timeout=15min',
  ],
  onLog: () => {},
  onError: () => {},
})

let pool
let restoreDb
let restorePool

try {
  await db.initialise()
  await db.start()
  const connStr = `postgres://postgres:${password}@127.0.0.1:${dbPort}/postgres`
  pool = new pg.Pool({ connectionString: connStr, max: 24 })

  const client = await pool.connect()
  try {
    const verRes = await client.query('select version()')
    console.log('Postgres:', verRes.rows[0].version)
    await applySchema(client)

    const ownerId = randomUUID()
    const staffId = randomUUID()
    await client.query(
      "insert into auth.users(id,phone,phone_confirmed_at) values($1,'919000000082',now()),($2,'919000000081',now())",
      [ownerId, staffId],
    )
    await client.query(
      "insert into staff_memberships(user_id,store_id,role) values($1,$3,'owner'),($2,$3,'staff')",
      [ownerId, staffId, STORE_ID],
    )
    const schemeVerRes = await client.query(
      "insert into scheme_versions(scheme_id,minimum_gold_value_paise,milestone_rates,eligible_definition,approved_by) values($1,2500000,array[5,10,15,20,25],'Eligible gold value.',$2) returning id",
      [SCHEME_ID, ownerId],
    )
    const schemeVersionId = schemeVerRes.rows[0].id

    console.log(`Seeding ${MEMBERS.toLocaleString()} members and ${PURCHASES.toLocaleString()} purchases...`)
    const seedStart = performance.now()
    await client.query('set synchronous_commit = off')

    // Drop non-constraint secondary indexes before bulk load, then rebuild cleanly in parallel after load.
    await client.query(`
      drop index if exists profile_name_trgm;
      drop index if exists membership_scheme_joined;
      drop index if exists purchase_member_date;
      drop index if exists purchase_store_date;
      drop index if exists purchase_store_created;
      drop index if exists purchase_store_status_created;
      drop index if exists purchase_cycle;
      drop index if exists stamp_cycle;
      drop index if exists notification_recipient;
      drop index if exists member_notifications_created;
      drop index if exists audit_store_created;
      drop index if exists qr_claim_membership_status;
    `)

    const purchasesPerMember = Math.floor(PURCHASES / MEMBERS)
    for (let offset = 1; offset <= MEMBERS; offset += BATCH_MEMBERS) {
      const end = Math.min(MEMBERS, offset + BATCH_MEMBERS - 1)
      await client.query(
        `
        with seq as (
          select g as n,
            (lpad(to_hex(g), 8, '0') || '-0000-4000-8000-000000000001')::uuid as uid,
            (lpad(to_hex(g), 8, '0') || '-0000-4000-8000-000000000002')::uuid as mid,
            (lpad(to_hex(g), 8, '0') || '-0000-4000-8000-000000000003')::uuid as c1,
            (lpad(to_hex(g), 8, '0') || '-0000-4000-8000-000000000004')::uuid as c2,
            ('+' || (916000000000 + g)::text) as phone,
            ('NS-BENCH' || lpad(g::text, 8, '0')) as mcode,
            ('Member ' || g) as fname,
            now() - ((($4 - g) % 1095) || ' days')::interval as joined_at
          from generate_series($1::int, $2::int) g
        ),
        ins_u as (
          insert into auth.users(id, phone, phone_confirmed_at)
          select uid, ltrim(phone, '+'), joined_at from seq
        ),
        ins_pr as (
          insert into profiles(id, full_name, phone_e164, preferred_language, created_at)
          select uid, fname, phone, case when n % 3 = 0 then 'mr' else 'en' end, joined_at from seq
        ),
        ins_m as (
          insert into memberships(id, customer_id, scheme_id, membership_code, created_at)
          select mid, uid, $3::uuid, mcode, joined_at from seq
          returning 1
        ),
        ins_c1 as (
          insert into loyalty_cycles(id, membership_id, scheme_version_id, cycle_number, started_at, completed_at, status)
          select c1, mid, $5::uuid, 1, joined_at,
            case when $6::int >= 5 and n % 2 = 1 then joined_at + interval '10 days' else null end,
            case when $6::int >= 5 and n % 2 = 1 then 'completed' else 'active' end
          from seq
        ),
        ins_c2 as (
          insert into loyalty_cycles(id, membership_id, scheme_version_id, cycle_number, started_at, status)
          select c2, mid, $5::uuid, 2, joined_at + interval '11 days', 'active'
          from seq
          where $6::int >= 5 and n % 2 = 1
        )
        select count(*) from ins_m;
        `,
        [offset, end, SCHEME_ID, MEMBERS, schemeVersionId, purchasesPerMember],
      )

      // Distribute purchasesPerMember per member cleanly across cycles (e.g., 5 -> odd members: 5 in c1 + 3 in c2, even: 2 in c1; avg 5!)
      await client.query(
        `
        with seq as (
          select g as n,
            (lpad(to_hex(g), 8, '0') || '-0000-4000-8000-000000000001')::uuid as uid,
            (lpad(to_hex(g), 8, '0') || '-0000-4000-8000-000000000002')::uuid as mid,
            (lpad(to_hex(g), 8, '0') || '-0000-4000-8000-000000000003')::uuid as c1,
            (lpad(to_hex(g), 8, '0') || '-0000-4000-8000-000000000004')::uuid as c2,
            now() - ((($4 - g) % 1095) || ' days')::interval as joined_at
          from generate_series($1::int, $2::int) g
        ),
        p_rows as (
          select
            s.n,
            k.k,
            (lpad(to_hex(s.n), 8, '0') || '-1000-4000-8000-' || lpad(to_hex(k.k), 12, '0'))::uuid as pid,
            (lpad(to_hex(s.n), 8, '0') || '-2000-4000-8000-' || lpad(to_hex(k.k), 12, '0'))::uuid as seid,
            (lpad(to_hex(s.n), 8, '0') || '-3000-4000-8000-' || lpad(to_hex(k.k), 12, '0'))::uuid as qcid,
            s.uid,
            s.mid,
            case when s.n % 2 = 1 and k.k > 5 then s.c2 else s.c1 end as cid,
            case when s.n % 2 = 1 and k.k > 5 then (k.k - 5) else k.k end as ms,
            s.joined_at + (k.k || ' days')::interval as pdate,
            ('INV-' || s.n || '-' || k.k) as inv,
            (3000000 + (s.n % 20) * 100000)::bigint as gold,
            (500000 + (k.k * 50000))::bigint as making
          from seq s
          cross join lateral generate_series(1, case when $5::int = 5 then (case when s.n % 2 = 1 then 8 else 2 end) else $5::int end) k(k)
        ),
        calc as (
          select *, (array[5,10,15,20,25])[ms] as drate,
            ((making * (array[5,10,15,20,25])[ms] + 50) / 100)::bigint as damt
          from p_rows
        ),
        ins_p as (
          insert into purchases(
            id, store_id, membership_id, invoice_number, cycle_id,
            eligible_gold_value_paise, making_charges_paise, discount_rate, discount_amount_paise,
            final_making_charges_paise, milestone_number, scheme_version_id, created_by,
            created_at, finalized_at, status, idempotency_key
          )
          select pid, $3::uuid, mid, inv, cid, gold, making, drate, damt, making - damt,
            ms, $6::uuid, $7::uuid, pdate, pdate, 'completed', pid
          from calc
        ),
        ins_se as (
          insert into stamp_events(id, cycle_id, purchase_id, milestone_number, event_type, created_by, created_at)
          select seid, cid, pid, ms, 'issued', $7::uuid, pdate from calc
        ),
        ins_qc as (
          insert into qr_claims(id, token_hash, purchase_id, membership_id, expires_at, status, confirmed_at, consumed_at)
          select qcid, lpad(to_hex(n) || '00' || to_hex(k), 64, '0'), pid, mid, pdate + interval '10 minutes', 'consumed', pdate, pdate
          from calc
        ),
        ins_n as (
          insert into notifications(customer_id, membership_id, template, payload, created_at, sent_at)
          select uid, mid, 'purchase_finalized', '{}'::jsonb, pdate, pdate from calc
        ),
        ins_a as (
          insert into audit_logs(actor_id, store_id, action, target_type, target_id, created_at)
          select $7::uuid, $3::uuid, 'purchase_finalized', 'purchase', pid, pdate from calc
          returning 1
        )
        select count(*) from ins_a;
        `,
        [offset, end, STORE_ID, MEMBERS, purchasesPerMember, schemeVersionId, staffId],
      )
      console.log(`  seeded up to member ${end.toLocaleString()} (${((performance.now() - seedStart) / 1000).toFixed(1)}s)`)
    }

    console.log('Rebuilding secondary & trigram indexes...')
    const idxStart = performance.now()
    await client.query(`
      create index membership_scheme_joined on memberships(scheme_id, created_at desc, id);
      create index purchase_member_date on purchases(membership_id, created_at desc);
      create index purchase_store_date on purchases(store_id, finalized_at desc);
      create index purchase_store_created on purchases(store_id, created_at desc, id);
      create index purchase_store_status_created on purchases(store_id, status, created_at desc);
      create index purchase_cycle on purchases(cycle_id);
      create index stamp_cycle on stamp_events(cycle_id);
      create index notification_recipient on notifications(customer_id, created_at desc);
      create index member_notifications_created on notifications(membership_id, created_at desc);
      create index audit_store_created on audit_logs(store_id, created_at desc, id);
      create index qr_claim_membership_status on qr_claims(membership_id, status);
      create index profile_name_trgm on profiles using gin (lower(full_name) gin_trgm_ops);
    `)
    console.log(`Indexes rebuilt in ${((performance.now() - idxStart) / 1000).toFixed(1)}s`)

    await client.query('set synchronous_commit = on')
    console.log('Running VACUUM ANALYZE...')
    await client.query('vacuum analyze')

    const counts = await client.query(`
      select
        (select count(*)::bigint from auth.users) as auth_users,
        (select count(*)::bigint from profiles) as profiles,
        (select count(*)::bigint from memberships) as memberships,
        (select count(*)::bigint from loyalty_cycles) as loyalty_cycles,
        (select count(*)::bigint from purchases) as purchases,
        (select count(*)::bigint from stamp_events) as stamp_events,
        (select count(*)::bigint from qr_claims) as qr_claims,
        (select count(*)::bigint from notifications) as notifications,
        (select count(*)::bigint from audit_logs) as audit_logs
    `)

    const sizes = await client.query(`
      select
        n.nspname || '.' || c.relname as table_name,
        pg_size_pretty(pg_relation_size(c.oid)) as heap_size,
        pg_size_pretty(pg_indexes_size(c.oid)) as index_size,
        pg_size_pretty(pg_total_relation_size(c.oid)) as total_size,
        pg_total_relation_size(c.oid)::bigint as total_bytes
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where c.relkind = 'r' and n.nspname in ('public', 'auth')
      order by pg_total_relation_size(c.oid) desc
    `)
    const dbSize = await client.query("select pg_size_pretty(pg_database_size('postgres')) as pretty, pg_database_size('postgres')::bigint as bytes")

    // Verify indexed lookups with EXPLAIN ANALYZE
    const sampleMemberRes = await client.query(`
      select m.id, m.customer_id, m.membership_code, pr.phone_e164
      from memberships m join profiles pr on pr.id = m.customer_id
      where m.membership_code = 'NS-BENCH00500001'
    `)
    const sample = sampleMemberRes.rows[0]

    const explains = {}
    await client.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', '{\"aal\":\"aal2\"}', false)", [staffId])
    await client.query('set role authenticated')

    for (const [label, sqlText, params] of [
      ['ops_members_phone', 'select * from ops_members($1, $2)', [STORE_ID, '+91 600000 500001'.replace('600000 ', '600000')]],
      ['ops_members_code', 'select * from ops_members($1, $2)', [STORE_ID, sample.membership_code]],
      ['ops_members_name', 'select * from ops_members($1, $2)', [STORE_ID, 'Member 500001']],
      ['ops_members_page1', "select * from ops_members($1, '', '', null, 1, null)", [STORE_ID]],
      ['invoice_lookup', "select id from purchases where store_id=$1 and upper(trim(invoice_number))=$2 and status<>'cancelled'", [STORE_ID, 'INV-500001-1']],
    ]) {
      const ex = await client.query('explain (analyze, buffers, format json) ' + sqlText, params)
      const plan = ex.rows[0]['QUERY PLAN'][0]
      explains[label] = { exec_ms: Number(plan['Execution Time'].toFixed(2)), plan_ms: Number(plan['Planning Time'].toFixed(2)) }
    }
    // Check phone lookup with exact normalized value
    const exPhone = await client.query('explain (analyze, buffers, format json) select * from ops_members($1, $2)', [STORE_ID, sample.phone_e164])
    explains.ops_members_phone_exact = { exec_ms: Number(exPhone.rows[0]['QUERY PLAN'][0]['Execution Time'].toFixed(2)) }

    await client.query('reset role')
    await client.query('set role authenticated')
    await client.query("select set_config('request.jwt.claim.sub', $1, false)", [sample.customer_id])
    const exWallet = await client.query('explain (analyze, buffers, format json) select member_wallet($1)', [sample.id])
    explains.member_wallet = { exec_ms: Number(exWallet.rows[0]['QUERY PLAN'][0]['Execution Time'].toFixed(2)) }

    await client.query('reset role')

    // Stage B: Concurrent busy-counter + burst workload on the 10L/50L database
    console.log('Running concurrent counter + burst benchmark...')
    const loginLat = []
    const walletLat = []
    const searchLat = []
    const prepLat = []
    const finalLat = []
    let failures = 0

    // Create 150 fresh test members with 0 stamps on cycle 1 so we can prepare->confirm->finalize cleanly under concurrency
    const benchMembers = []
    for (let i = 0; i < 150; i++) {
      const uid = randomUUID()
      const phone = '+9199990' + String(10000 + i)
      await client.query('insert into auth.users(id,phone,phone_confirmed_at) values($1,$2,now())', [uid, ltrimPlus(phone)])
      await client.query("insert into profiles(id,full_name,phone_e164) values($1,$2,$3)", [uid, 'Counter Bench ' + i, phone])
      const mRes = await client.query('insert into memberships(customer_id,scheme_id) values($1,$2) returning id, membership_code', [uid, SCHEME_ID])
      await client.query('insert into loyalty_cycles(membership_id,scheme_version_id,cycle_number) values($1,$2,1)', [mRes.rows[0].id, schemeVersionId])
      benchMembers.push({ uid, mid: mRes.rows[0].id, code: mRes.rows[0].membership_code, phone })
    }

    function ltrimPlus(s) {
      return s.startsWith('+') ? s.slice(1) : s
    }

    async function runWithRole(userId, fn) {
      const c = await pool.connect()
      try {
        await c.query('begin')
        await c.query("set local role authenticated")
        await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', '{\"aal\":\"aal2\"}', true)", [userId])
        const out = await fn(c)
        await c.query('commit')
        return out
      } catch (e) {
        await c.query('rollback').catch(() => {})
        throw e
      } finally {
        c.release()
      }
    }

    // Simulate 10 counters x 5 billing cycles (50 full checkout cycles) + 100 concurrent card opens & searches
    const totalBillingOps = 80
    let billingIdx = 0
    const workers = Array.from({ length: 16 }, async (_, workerId) => {
      while (true) {
        const idx = billingIdx++
        if (idx >= totalBillingOps) break
        const bm = benchMembers[idx]
        try {
          // 1. Customer login lookup
          let t0 = performance.now()
          await runWithRole(bm.uid, async (c) => {
            await c.query('select id from memberships where customer_id=$1 limit 1', [bm.uid])
          })
          loginLat.push(performance.now() - t0)

          // 2. Staff customer search (alternating phone vs code)
          t0 = performance.now()
          await runWithRole(staffId, async (c) => {
            await c.query('select * from ops_members($1, $2)', [STORE_ID, idx % 2 === 0 ? bm.phone : bm.code])
          })
          searchLat.push(performance.now() - t0)

          // 3. Prepare purchase
          t0 = performance.now()
          const draft = await runWithRole(staffId, async (c) => {
            const r = await c.query('select prepare_purchase($1,$2,$3,3500000,500000,$4) as d', [
              STORE_ID, bm.mid, `BENCH-${workerId}-${idx}`, randomUUID(),
            ])
            return r.rows[0].d
          })
          prepLat.push(performance.now() - t0)

          // 4. Customer opens wallet + confirms
          t0 = performance.now()
          await runWithRole(bm.uid, async (c) => {
            await c.query('select member_wallet($1)', [bm.mid])
            await c.query('select confirm_claim($1)', [draft.token])
          })
          walletLat.push(performance.now() - t0)

          // 5. Staff finalizes
          t0 = performance.now()
          await runWithRole(staffId, async (c) => {
            await c.query('select finalize_purchase($1)', [draft.id])
          })
          finalLat.push(performance.now() - t0)
        } catch (err) {
          failures++
          console.error('Worker failure:', err.message)
        }
      }
    })
    await Promise.all(workers)

    // Write Stage A & B measurements immediately before Stage C restore test
    const stageAB = {
      hardware: {
        cpu: os.cpus()[0]?.model,
        cores: os.cpus().length,
        ram_gb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
        platform: process.platform + ' ' + process.arch,
      },
      rowCounts: counts.rows[0],
      databaseSize: dbSize.rows[0],
      tableSizes: sizes.rows,
      explainPlansMs: explains,
      workloadLatencies: {
        failures,
        loginLookup: summarize(loginLat),
        memberSearch: summarize(searchLat),
        preparePurchase: summarize(prepLat),
        memberWalletAndConfirm: summarize(walletLat),
        finalizePurchase: summarize(finalLat),
      },
    }
    await mkdir('docs', { recursive: true })
    await writeFile('docs/benchmark-results.json', JSON.stringify(stageAB, null, 2))

    // Stage C: Isolated backup & restore verification on a fresh DB
    console.log('Testing isolated backup & restore verification...')
    const restorePort = await freePort()
    restoreDb = new EmbeddedPostgres({
      port: restorePort,
      password,
      databaseDir: join(workDir, 'restore'),
      persistent: false,
      postgresFlags: ['-c', 'listen_addresses=127.0.0.1'],
      onLog: () => {},
      onError: () => {},
    })
    await restoreDb.initialise()
    await restoreDb.start()
    restorePool = new pg.Pool({ connectionString: `postgres://postgres:${password}@127.0.0.1:${restorePort}/postgres`, max: 4 })
    const rc = await restorePool.connect()
    try {
      await applySchema(rc)
      // Export the 80+ newly created benchmark counter transactions + staff + pending claim snapshot via JSON/table transfer
      const snapMembers = await client.query("select m.* from memberships m join profiles p on p.id=m.customer_id where p.full_name like 'Counter Bench %'")
      const snapUsers = await client.query("select u.* from auth.users u left join profiles p on p.id=u.id where p.full_name like 'Counter Bench %' or u.id in ($1,$2)", [ownerId, staffId])
      const snapProfiles = await client.query("select * from profiles where full_name like 'Counter Bench %'")
      const snapStaff = await client.query('select * from staff_memberships')
      const snapSv = await client.query('select * from scheme_versions where approved_by is not null')
      const snapCycles = await client.query("select lc.* from loyalty_cycles lc join memberships m on m.id=lc.membership_id join profiles p on p.id=m.customer_id where p.full_name like 'Counter Bench %'")
      const snapPurchases = await client.query("select * from purchases where invoice_number like 'BENCH-%'")
      const snapStamps = await client.query("select se.* from stamp_events se join purchases p on p.id=se.purchase_id where p.invoice_number like 'BENCH-%'")
      const snapClaims = await client.query("select qc.* from qr_claims qc join purchases p on p.id=qc.purchase_id where p.invoice_number like 'BENCH-%'")

      // Also add one active pending claim to verify unconsumed claim restoration
      const pendingBm = benchMembers[100]
      await runWithRole(staffId, async (c) => {
        await c.query('select prepare_purchase($1,$2,$3,4000000,600000,$4)', [STORE_ID, pendingBm.mid, 'BENCH-PENDING-1', randomUUID()])
      })
      const snapPendingP = await client.query("select * from purchases where invoice_number='BENCH-PENDING-1'")
      const snapPendingC = await client.query("select qc.* from qr_claims qc join purchases p on p.id=qc.purchase_id where p.invoice_number='BENCH-PENDING-1'")

      await rc.query('begin')
      for (const u of snapUsers.rows) {
        await rc.query('insert into auth.users(id,phone,phone_confirmed_at) values($1,$2,$3) on conflict do nothing', [u.id, u.phone, u.phone_confirmed_at])
      }
      for (const s of snapStaff.rows) {
        await rc.query('insert into staff_memberships(user_id,store_id,role,status) values($1,$2,$3,$4) on conflict do nothing', [s.user_id, s.store_id, s.role, s.status])
      }
      for (const sv of snapSv.rows) {
        await rc.query('insert into scheme_versions(id,scheme_id,minimum_gold_value_paise,milestone_rates,expiry_days,restart_enabled,eligible_definition,approved_by,effective_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict do nothing', [sv.id, sv.scheme_id, sv.minimum_gold_value_paise, sv.milestone_rates, sv.expiry_days, sv.restart_enabled, sv.eligible_definition, sv.approved_by, sv.effective_at])
      }
      for (const pr of snapProfiles.rows) {
        await rc.query('insert into profiles(id,full_name,phone_e164,preferred_language,status,created_at) values($1,$2,$3,$4,$5,$6)', [pr.id, pr.full_name, pr.phone_e164, pr.preferred_language, pr.status, pr.created_at])
      }
      for (const m of snapMembers.rows) {
        await rc.query('insert into memberships(id,customer_id,scheme_id,membership_code,created_at,status) values($1,$2,$3,$4,$5,$6)', [m.id, m.customer_id, m.scheme_id, m.membership_code, m.created_at, m.status])
      }
      for (const lc of snapCycles.rows) {
        await rc.query('insert into loyalty_cycles(id,membership_id,scheme_version_id,cycle_number,started_at,completed_at,status) values($1,$2,$3,$4,$5,$6,$7)', [lc.id, lc.membership_id, lc.scheme_version_id, lc.cycle_number, lc.started_at, lc.completed_at, lc.status])
      }
      for (const p of [...snapPurchases.rows, ...snapPendingP.rows]) {
        await rc.query('insert into purchases(id,store_id,membership_id,invoice_number,cycle_id,eligible_gold_value_paise,making_charges_paise,discount_rate,discount_amount_paise,final_making_charges_paise,milestone_number,scheme_version_id,created_by,created_at,finalized_at,status,idempotency_key) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)', [p.id, p.store_id, p.membership_id, p.invoice_number, p.cycle_id, p.eligible_gold_value_paise, p.making_charges_paise, p.discount_rate, p.discount_amount_paise, p.final_making_charges_paise, p.milestone_number, p.scheme_version_id, p.created_by, p.created_at, p.finalized_at, p.status, p.idempotency_key])
      }
      for (const se of snapStamps.rows) {
        await rc.query('insert into stamp_events(id,cycle_id,purchase_id,milestone_number,event_type,related_event_id,created_by,created_at) values($1,$2,$3,$4,$5,$6,$7,$8)', [se.id, se.cycle_id, se.purchase_id, se.milestone_number, se.event_type, se.related_event_id, se.created_by, se.created_at])
      }
      for (const qc of [...snapClaims.rows, ...snapPendingC.rows]) {
        await rc.query('insert into qr_claims(id,token_hash,purchase_id,membership_id,expires_at,status,confirmed_at,consumed_at) values($1,$2,$3,$4,$5,$6,$7,$8)', [qc.id, qc.token_hash, qc.purchase_id, qc.membership_id, qc.expires_at, qc.status, qc.confirmed_at, qc.consumed_at])
      }
      await rc.query('commit')

      const verify = await rc.query(`
        select
          (select count(*)::int from memberships) as members,
          (select coalesce(sum(eligible_gold_value_paise),0)::bigint from purchases where status='completed') as gold_paise,
          (select coalesce(sum(discount_amount_paise),0)::bigint from purchases where status='completed') as discount_paise,
          (select count(*)::int from stamp_events where event_type='issued') as stamps_issued,
          (select count(*)::int from qr_claims where status='created') as open_claims
      `)
      const vRow = verify.rows[0]
      assert.equal(vRow.members, snapMembers.rows.length)
      assert.equal(Number(vRow.gold_paise), totalBillingOps * 3500000)
      assert.equal(Number(vRow.discount_paise), totalBillingOps * 25000)
      assert.equal(vRow.stamps_issued, totalBillingOps)
      assert.equal(vRow.open_claims, 1)

      const report = {
        ...stageAB,
        restoreVerification: {
          verified: true,
          restoredMembers: vRow.members,
          restoredCompletedGoldPaise: vRow.gold_paise,
          restoredDiscountsPaise: vRow.discount_paise,
          restoredStampsIssued: vRow.stamps_issued,
          restoredOutstandingClaims: vRow.open_claims,
        },
      }
      await mkdir('docs', { recursive: true })
      await writeFile('docs/benchmark-results.json', JSON.stringify(report, null, 2))
      console.log('BENCHMARK SUMMARY:', JSON.stringify(report, null, 2))
    } finally {
      rc.release()
    }
  } finally {
    client.release()
  }
} finally {
  await restorePool?.end().catch(() => {})
  await restoreDb?.stop().catch(() => {})
  await pool?.end().catch(() => {})
  await db.stop().catch(() => {})
  await rm(workDir, { recursive: true, force: true }).catch(() => {})
}
