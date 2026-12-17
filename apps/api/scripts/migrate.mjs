import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { tsImport } from 'tsx/esm/api'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const command = process.argv[2]
if (command !== 'up' && command !== 'status') {
  console.error('usage: node scripts/migrate.mjs <up|status>')
  process.exit(2)
}

const { loadDatabaseEnv } = await tsImport('../src/core/config/env.ts', import.meta.url)
const { nodeRuntime } = await tsImport('../src/core/runtime/bindings.ts', import.meta.url)
const { nodePlatform } = await tsImport('../src/infrastructure/node-platform.ts', import.meta.url)

const directories = { sqlite: 'sqlite', cockroachdb: 'cockroachdb', tidb: 'tidb', 'tidb-serverless': 'tidb' }
const runtime = nodeRuntime()
const env = loadDatabaseEnv(process.env, runtime)
const directory = directories[env.DATABASE_PROVIDER]
if (!directory) {
  console.error(`migrate: ${env.DATABASE_PROVIDER} is migrated with "wrangler d1 migrations apply" using migrations/sqlite`)
  process.exit(1)
}

const database = nodePlatform.database(env, runtime)
const statements = (sql) =>
  sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0)

try {
  await database.query('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(191) PRIMARY KEY, applied_at BIGINT NOT NULL)')
  const applied = new Set((await database.query('SELECT name FROM schema_migrations')).rows.map((row) => String(row.name)))
  const files = (await readdir(join(root, 'migrations', directory))).filter((name) => name.endsWith('.sql')).sort()
  const pending = files.filter((name) => !applied.has(name))
  if (command === 'status') {
    console.log(JSON.stringify({ provider: env.DATABASE_PROVIDER, directory: `migrations/${directory}`, applied: files.filter((name) => applied.has(name)), pending }, null, 2))
  } else {
    for (const name of pending) {
      const sql = await readFile(join(root, 'migrations', directory, name), 'utf8')
      await database.transaction(async (tx) => {
        for (const statement of statements(sql)) await tx.query(statement)
        await tx.query('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [name, Date.now()])
      })
      console.log(`migrate: applied ${name}`)
    }
    console.log(pending.length === 0 ? 'migrate: nothing to apply' : `migrate: applied ${pending.length} migration(s)`)
  }
} finally {
  await database.close()
}
