import { PGlite } from '@electric-sql/pglite'
import { readFile, readdir } from 'node:fs/promises'
export async function createTestDb() {
  const db = new PGlite()
  await db.exec(await readFile('tests/auth-schema.sql', 'utf8'))
  for (const f of (await readdir('supabase/migrations'))
    .filter((s) => s.endsWith('.sql'))
    .sort()) {
    try {
      await db.exec(await readFile('supabase/migrations/' + f, 'utf8'))
    } catch (e) {
      throw new Error(f + ': ' + e.message, { cause: e })
    }
  }
  return db
}
