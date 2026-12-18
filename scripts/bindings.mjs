import { D1Database } from '../apps/api/dist/infrastructure/database/d1.js'
import { matchesVersion } from '../apps/api/dist/core/lifecycle/version.js'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { R2BindingStorage } from '../apps/api/dist/infrastructure/storage/r2-binding.js'
const local = new Miniflare(
  convertV4MiniflareOptions({
    cf: false,
    workers: [
      {
        name: 'test',
        modules: true,
        script: 'export default {fetch(){return new Response("ok")}}',
        compatibilityDate: '2026-11-13',
        d1Databases: ['DB'],
        r2Buckets: ['STORAGE'],
      },
    ],
  }),
)
try {
  const db = await local.getD1Database('DB')
  const root = 'apps/api/migrations/sqlite/'
  const files = (await readdir(root)).filter((f) => f.endsWith('.sql')).sort()
  for (const file of files) {
    const statements = (await readFile(root + file, 'utf8'))
      .split(/;\s*(?:\r?\n|$)/)
      .map((s) => s.trim())
      .filter(Boolean)
    await db.batch(statements.map((s) => db.prepare(s)))
  }
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM tasks').first()).n, 0)
  assert.equal((await db.prepare('PRAGMA foreign_key_check').all()).results.length, 0)
  assert(
    (await db.prepare('PRAGMA index_list(user_vaults)').all()).results.some(
      (r) => r.name === 'user_vaults_single_owner' && r.unique === 1,
    ),
  )
  console.log('Local D1 migrations and integrity OK:', files.length)
  // Force a competing update between the D1 read and batch commit.
  const adapter = new D1Database(db)
  await db
    .prepare(
      `INSERT INTO habit_groups (id, owner_id, name, is_collapsed, sort_order, is_encrypted, created_at, updated_at) VALUES ('a','owner','old',0,0,0,1,1)`,
    )
    .run()
  const write = (race) =>
    adapter.transaction(async (tx) => {
      assert(await matchesVersion(tx, false, { path: '/habit-groups/a', method: 'PATCH' }, 'owner', '1'))
      if (race) await db.prepare("UPDATE habit_groups SET updated_at = 2 WHERE id = 'a'").run()
      await tx.query("UPDATE habit_groups SET name = 'new' WHERE id = 'a'")
    })
  await assert.rejects(write(true), /lifetask_stale_version/)
  assert.equal((await db.prepare('SELECT name FROM habit_groups').first()).name, 'old')
  await db.prepare('UPDATE habit_groups SET updated_at = 1').run()
  await write(false)
  assert.equal((await db.prepare('SELECT name FROM habit_groups').first()).name, 'new')
  const r2 = new R2BindingStorage(await local.getR2Bucket('STORAGE'), null)
  const key = 'qa/' + crypto.randomUUID() + '.txt',
    body = new TextEncoder().encode('Private backup probe')
  await r2.upload({ key, body, contentType: 'text/plain' })
  assert.equal((await r2.metadata(key)).size, body.length)
  assert.deepEqual(await r2.download(key), body)
  await r2.delete(key)
  assert.equal(await r2.exists(key), false)
  console.log('Local R2 binding upload, metadata, download, delete OK')
} finally {
  await local.dispose()
}
