import { createTestDb } from './test-db.mjs'
import { writeFile, mkdir } from 'node:fs/promises'
const db = await createTestDb()
const { rows } = await db.query(
  "select table_name,column_name,udt_name,is_nullable,column_default from information_schema.columns where table_schema='public' order by table_name,ordinal_position",
)
const types = {
  int2: 'number',
  int4: 'number',
  int8: 'number',
  numeric: 'number',
  float8: 'number',
  bool: 'boolean',
  json: 'Json',
  jsonb: 'Json',
  uuid: 'string',
  text: 'string',
  timestamptz: 'string',
  date: 'string',
  varchar: 'string',
}
function type(name) {
  return name.startsWith('_')
    ? type(name.slice(1)) + '[]'
    : types[name] || 'unknown'
}
const tables = Object.groupBy(rows, (r) => r.table_name)
let output =
  '// Generated from the migrated PostgreSQL catalog by npm run db:types.\nexport type Json = null | boolean | number | string | Json[] | { [key:string]: Json }\nexport interface Database { public: { Tables: {\n'
for (const [t, cols] of Object.entries(tables)) {
  output += '  ' + t + ': {\n'
  for (const kind of ['Row', 'Insert', 'Update']) {
    output += '    ' + kind + ': {\n'
    for (const c of cols) {
      output +=
        '      ' +
        c.column_name +
        (kind === 'Update' ||
        (kind === 'Insert' &&
          (c.column_default !== null || c.is_nullable === 'YES'))
          ? '?'
          : '') +
        ': ' +
        type(c.udt_name) +
        (c.is_nullable === 'YES' ? ' | null' : '') +
        '\n'
    }
    output += '    }\n'
  }
  output += '    Relationships: []\n  }\n'
}
output += '}; Functions: {\n'
const procs = await db.query(
  `select p.proname, p.proargnames, array(select typname from unnest(p.proargtypes) with ordinality a(oid,n) join pg_type t using(oid) order by n) args,rt.typname result,p.pronargdefaults,p.proretset from pg_proc p join pg_type rt on rt.oid=p.prorettype where pronamespace='public'::regnamespace order by proname`,
)
for (const p of procs.rows) {
  output +=
    '  ' +
    p.proname +
    ': { Args: {' +
    p.args
      .map(
        (t, i) =>
          p.proargnames[i] +
          (i >= p.args.length - p.pronargdefaults ? '?' : '') +
          ':' +
          type(t),
      )
      .join('; ') +
    '}; Returns: ' +
    (p.result === 'void' ? 'undefined' : type(p.result)) +
    (p.proretset ? '[]' : '') +
    ' }\n'
}
output +=
  '}; Views: Record<never,never>; Enums: Record<never,never>; CompositeTypes: Record<never,never> } }\n'
await mkdir('src/types', { recursive: true })
await writeFile('src/types/database.ts', output)
await db.close()
