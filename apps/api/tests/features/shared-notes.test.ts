import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }

describe('shared-notes lifecycle', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires authentication for publish, from-template, and revoke', async () => {
    expect((await app.send('POST', '/shared-notes/publish', {})).status).toBe(401)
    expect((await app.send('POST', '/shared-notes/from-template', {})).status).toBe(401)
    expect((await app.send('POST', '/shared-notes/00000000-0000-4000-8000-000000000000/revoke')).status).toBe(401)
  })

  it('publishes an unlisted note for anonymous read, enforces expiry, and revokes it', async () => {
    const note = await app.send(
      'POST',
      '/notes',
      { title: 'Public Guide', content: 'Hello world', tagsJson: '[]', isPinned: false, isTemplate: false, isArchived: false, source: 'manual', wordCount: 2, isEncrypted: false },
      alice
    )
    const noteId = note.body.data.id as string

    const past = await app.send(
      'POST',
      '/shared-notes/publish',
      { noteId, title: 'Public Guide', content: 'Hello world', expiresAt: 1_700_000_000_000 },
      alice
    )
    expect(past.status).toBe(400)

    expect(
      (await app.send('POST', '/shared-notes/publish', { noteId, title: 'Stolen', content: 'x' }, bob)).status
    ).toBe(404)

    const published = await app.send(
      'POST',
      '/shared-notes/publish',
      { noteId, title: 'Public Guide', content: 'Hello world', expiresAt: 1_800_010_000_000 },
      alice
    )
    expect(published.status).toBe(201)
    const slug = published.body.data.shareSlug as string
    const shareId = published.body.data.id as string

    const anon = await app.send('GET', `/shared-notes/${slug}`)
    expect(anon.status).toBe(200)
    expect(anon.body.data).toMatchObject({ shareSlug: slug, title: 'Public Guide', content: 'Hello world' })

    expect((await app.send('POST', `/shared-notes/${shareId}/revoke`, undefined, bob)).status).toBe(404)

    const revoked = await app.send('POST', `/shared-notes/${shareId}/revoke`, undefined, alice)
    expect(revoked.status).toBe(200)
    expect(revoked.body.data.isActive).toBe(false)
    expect((await app.send('GET', `/shared-notes/${slug}`)).status).toBe(404)
    expect((await app.send('GET', '/shared-notes/nonexistent-slug')).status).toBe(404)

    const short = await app.send(
      'POST',
      '/shared-notes/publish',
      { noteId, title: 'Expiring', content: 'Soon gone', expiresAt: 1_800_000_005_000 },
      alice
    )
    app.clock.advance(10_000)
    expect((await app.send('GET', `/shared-notes/${short.body.data.shareSlug as string}`)).status).toBe(404)
  })

  it('instantiates a note from an owned template and rejects non-templates', async () => {
    const regular = await app.send(
      'POST',
      '/notes',
      { title: 'Plain', content: 'abc', tagsJson: '[]', isPinned: false, isTemplate: false, isArchived: false, source: 'manual', wordCount: 1, isEncrypted: false },
      alice
    )
    expect((await app.send('POST', '/shared-notes/from-template', { templateId: regular.body.data.id }, alice)).status).toBe(404)

    const tpl = await app.send(
      'POST',
      '/notes',
      { title: 'Weekly Review', content: '# Wins\n', tagsJson: '["review"]', isPinned: false, isTemplate: true, isArchived: false, source: 'manual', wordCount: 1, isEncrypted: false },
      alice
    )
    const created = await app.send('POST', '/shared-notes/from-template', { templateId: tpl.body.data.id, title: 'Week 3' }, alice)
    expect(created.status).toBe(201)
    expect(created.body.data.title).toBe('Week 3')
    const fetched = await app.send('GET', `/notes/${created.body.data.noteId}`, undefined, alice)
    expect(fetched.body.data.isTemplate).toBe(false)
    expect(fetched.body.data.content).toBe('# Wins\n')
  })
})
