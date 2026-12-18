import assert from 'node:assert/strict'

// Small local contention probe. Three distinct sign-ups stay within Better Auth's rate limit.
export async function concurrent(origin) {
  const users = await Promise.all(
    [1, 2, 3].map(async (id) => {
      const name = `Tenant${id}`
      const r = await fetch(origin + '/api/auth/sign-up/email', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({ email: `load${id}@example.com`, name, password: crypto.randomUUID() }),
      })
      assert.equal(r.status, 200)
      const cookie = r.headers
        .getSetCookie()
        .map((c) => c.split(';')[0])
        .join('; ')
      const { user } = await r.json()
      return { cookie, name, user }
    }),
  )
  const latencies = []
  async function op({ cookie, name, user }, i) {
    const start = performance.now()
    const write = i % 4 === 0
    const r = await fetch(origin + '/notes?limit=100', {
      headers: { origin, cookie, 'content-type': 'application/json' },
      ...(write
        ? {
            method: 'POST',
            body: JSON.stringify({
              title: name + i,
              content: name,
              isPinned: false,
              isTemplate: false,
              isArchived: false,
              wordCount: 1,
              isEncrypted: false,
            }),
          }
        : {}),
    })
    assert.equal(r.status, write ? 201 : 200)
    const { data } = await r.json()
    for (const row of write ? [data] : data.items) assert(row.ownerId === user.id && row.content === name)
    latencies.push(performance.now() - start)
    return data
  }
  const start = performance.now()
  const sustained = process.argv.includes('--sustained')
  let batch = 0
  do {
    await Promise.all(users.flatMap((u) => [0, 1, 2, 3].map((n) => op(u, batch * 4 + n))))
    batch++
  } while (sustained ? performance.now() - start < 60000 : batch < 10)
  const duration = performance.now() - start
  latencies.sort((a, b) => a - b)
  const summary = {
    users: 3,
    concurrency: 12,
    requests: latencies.length,
    durationMs: Math.round(duration),
    p50ms: latencies[Math.ceil(latencies.length * 0.5) - 1].toFixed(1),
    p95ms: latencies[Math.ceil(latencies.length * 0.95) - 1].toFixed(1),
    rps: Math.round((latencies.length * 1000) / duration),
  }
  for (const u of users) {
    const rows = (await op(u, 41)).items
    assert.equal(new Set(rows.map((r) => r.title)).size, Math.min(batch, 100))
  }
  console.log('Local authenticated SQLite workload OK', JSON.stringify(summary))
}
