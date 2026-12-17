import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppError } from '../../src/core/errors/app-error.js'
import { controllerFail, controllerOk, postOk, preFail, preOk, type OperationDefinition, type PostHandlers } from '../../src/core/lifecycle/index.js'
import { createLifecycleKit, type LifecycleKit } from '../support/lifecycle-kit.js'

interface Entry {
  id: string
  entry: string
}

type Definition = OperationDefinition<Entry, Entry, Entry>

describe('lifecycle orchestrator', () => {
  let kit: LifecycleKit
  let failures: Array<{ phase: string; code: string; committed: boolean }>

  const post = (overrides: Partial<PostHandlers<Entry, Entry, Entry>> = {}): PostHandlers<Entry, Entry, Entry> => ({
    async onSuccess(context) {
      kit.trace.push('post')
      await context.outbox.enqueueEmail({ to: 'user-1@example.test', subject: 'Recorded', html: '<p>ok</p>', category: 'ledger' })
      return postOk(201, context.value)
    },
    async onFailure(context) {
      failures.push({ phase: context.phase, code: context.error.code, committed: context.committed })
    },
    ...overrides
  })

  const write = (overrides: Partial<Definition> = {}): Definition => ({
    name: 'ledger.create',
    mode: 'write',
    security: { auth: 'session', permission: { resource: 'ledger', action: 'create' } },
    async pre(context) {
      kit.trace.push('pre')
      return preOk(context.raw.body as Entry)
    },
    async controller(context) {
      kit.trace.push('controller')
      await context.db.query('INSERT INTO ledger (id, entry) VALUES (?, ?)', [context.input.id, context.input.entry])
      return controllerOk(context.input)
    },
    post: post(),
    ...overrides
  })

  const run = (definition: Definition, body: Entry = { id: 'e-1', entry: 'first' }) => kit.orchestrator.run(definition, kit.raw(body), kit.meta)

  beforeEach(async () => {
    kit = await createLifecycleKit()
    failures = []
  })

  afterEach(async () => {
    await kit.background.settle()
    await kit.close()
  })

  it('runs security, PRE, transaction, CONTROLLER, POST, commit and dispatch in order', async () => {
    const outcome = await run(write())
    expect(outcome).toMatchObject({ status: 'success', httpStatus: 201, transactional: true, attempts: 1 })
    expect(kit.trace).toEqual(['security', 'pre', 'tx:begin', 'controller', 'post', 'tx:commit', 'dispatch'])
    expect(failures).toEqual([])
  })

  it('maps unique violations to a non-retryable conflict without leaking database details', async () => {
    expect(await run(write())).toMatchObject({ status: 'success' })
    const duplicate = await run(write())
    expect(duplicate).toMatchObject({ status: 'failure', phase: 'controller', error: { code: 'CONFLICT', status: 409, retryable: false, message: 'A unique value is already in use' }, committed: false })
    expect(await kit.database.query('SELECT id FROM ledger')).toMatchObject({ rows: [{ id: 'e-1' }] })
  })

  it('stops at the security phase before PRE when there is no session', async () => {
    kit.auth.principal = null
    const outcome = await run(write())
    expect(outcome).toMatchObject({ status: 'failure', phase: 'security', error: { code: 'UNAUTHENTICATED', status: 401 } })
    expect(kit.trace).toEqual(['security'])
    expect(failures).toEqual([{ phase: 'security', code: 'UNAUTHENTICATED', committed: false }])
  })

  it('denies a principal that lacks the required permission', async () => {
    kit.auth.allowed = false
    const outcome = await run(write())
    expect(outcome).toMatchObject({ status: 'failure', phase: 'security', error: { code: 'FORBIDDEN', status: 403 } })
    expect(kit.trace).not.toContain('pre')
  })

  it('gives PRE a read-only executor so it cannot cause side effects', async () => {
    const outcome = await run(
      write({
        async pre(context) {
          await context.reader.query('SELECT COUNT(*) AS total FROM ledger')
          await context.reader.query('INSERT INTO ledger (id, entry) VALUES (?, ?)', ['sneaky', 'write'])
          return preOk(context.raw.body as Entry)
        }
      })
    )
    expect(outcome).toMatchObject({ status: 'failure', phase: 'pre', error: { code: 'READ_ONLY_VIOLATION' } })
    expect(await kit.count('ledger')).toBe(0)
    expect(kit.database.transactions).toBe(0)
  })

  it('does not open a transaction or call CONTROLLER when PRE rejects', async () => {
    const outcome = await run(write({ pre: async () => preFail('VALIDATION_FAILED', 'bad input', 400) }))
    expect(outcome).toMatchObject({ status: 'failure', phase: 'pre', error: { code: 'VALIDATION_FAILED', message: 'bad input' } })
    expect(kit.trace).toEqual(['security'])
    expect(failures).toHaveLength(1)
  })

  it('rolls back business and outbox writes when CONTROLLER fails and preserves the original error', async () => {
    const outcome = await run(
      write({
        async controller(context) {
          await context.db.query('INSERT INTO ledger (id, entry) VALUES (?, ?)', [context.input.id, context.input.entry])
          await context.outbox.enqueueEmail({ to: 'a@example.test', subject: 's', html: 'h', category: 'ledger' })
          return controllerFail('CONFLICT', 'entry already settled', 409, { entry: context.input.id })
        }
      })
    )
    expect(outcome).toMatchObject({ status: 'failure', phase: 'controller', committed: false, error: { code: 'CONFLICT', message: 'entry already settled', status: 409, details: { entry: 'e-1' } } })
    expect(await kit.count('ledger')).toBe(0)
    expect(await kit.count('email_outbox')).toBe(0)
    expect(kit.trace).toContain('tx:rollback')
    expect(kit.trace).not.toContain('dispatch')
    expect(failures).toEqual([{ phase: 'controller', code: 'CONFLICT', committed: false }])
  })

  it('keeps the thrown error as the cause without leaking it in the message', async () => {
    const boom = new Error('connection string postgres://secret')
    const outcome = await run(
      write({
        async controller() {
          throw boom
        }
      })
    )
    expect(outcome.status).toBe('failure')
    if (outcome.status !== 'failure') return
    expect(outcome.error.cause).toBe(boom)
    expect(outcome.error.code).toBe('INTERNAL_ERROR')
    expect(outcome.error.message).not.toContain('secret')
    expect(failures).toHaveLength(1)
  })

  it('rolls back and runs the failure path exactly once when POST fails', async () => {
    const outcome = await run(
      write({
        post: post({
          async onSuccess(context) {
            await context.outbox.enqueueEmail({ to: 'a@example.test', subject: 's', html: 'h', category: 'ledger' })
            throw new AppError('DEPENDENCY_UNAVAILABLE', 'projection unavailable')
          }
        })
      })
    )
    expect(outcome).toMatchObject({ status: 'failure', phase: 'post', error: { code: 'DEPENDENCY_UNAVAILABLE' } })
    expect(await kit.count('ledger')).toBe(0)
    expect(await kit.count('email_outbox')).toBe(0)
    expect(failures).toEqual([{ phase: 'post', code: 'DEPENDENCY_UNAVAILABLE', committed: false }])
    expect(kit.email.sent).toHaveLength(0)
  })

  it('never lets a throwing failure handler replace the original error', async () => {
    const outcome = await run(
      write({
        controller: async () => controllerFail('NOT_FOUND', 'missing ledger', 404),
        post: post({
          async onFailure() {
            failures.push({ phase: 'handler', code: 'threw', committed: false })
            throw new Error('handler exploded')
          }
        })
      })
    )
    expect(outcome).toMatchObject({ status: 'failure', error: { code: 'NOT_FOUND', message: 'missing ledger' } })
    expect(failures).toHaveLength(1)
  })

  it('commits the outbox row atomically with the business write', async () => {
    const outcome = await run(write())
    expect(outcome.status).toBe('success')
    if (outcome.status !== 'success') return
    expect(outcome.enqueued).toHaveLength(1)
    expect(await kit.count('ledger')).toBe(1)
    expect(await kit.count('email_outbox')).toBe(1)
  })

  it('calls the email provider only after the transaction committed', async () => {
    const visibleAtSend: number[] = []
    kit.email.onSend = async (_message, options) => {
      visibleAtSend.push(await kit.count('ledger'))
      expect(kit.trace.indexOf('tx:commit')).toBeGreaterThan(-1)
      return { providerMessageId: `p-${options.idempotencyKey}`, providerStatus: 'queued' }
    }
    await run(write())
    expect(kit.email.sent).toHaveLength(0)
    await kit.background.settle()
    expect(kit.email.sent).toHaveLength(1)
    expect(visibleAtSend).toEqual([1])
  })

  it('retries a conflicting transaction without repeating side effects', async () => {
    kit.database.conflictsRemaining = 2
    const outcome = await run(write())
    expect(outcome).toMatchObject({ status: 'success', attempts: 3 })
    expect(kit.trace.filter((step) => step === 'controller')).toHaveLength(3)
    expect(kit.trace.filter((step) => step === 'pre')).toHaveLength(1)
    expect(kit.trace.filter((step) => step === 'dispatch')).toHaveLength(1)
    expect(await kit.count('ledger')).toBe(1)
    expect(await kit.count('email_outbox')).toBe(1)
    await kit.background.settle()
    expect(kit.email.sent).toHaveLength(1)
    expect(failures).toEqual([])
    if (outcome.status === 'success') expect(outcome.enqueued).toHaveLength(1)
  })

  it('reports a retryable conflict once retries are exhausted', async () => {
    kit.database.conflictsRemaining = 10
    kit.database.maxRetries = 1
    const outcome = await run(write())
    expect(outcome).toMatchObject({ status: 'failure', phase: 'commit', attempts: 2, error: { code: 'DATABASE_CONFLICT', retryable: true, status: 503 } })
    expect(await kit.count('ledger')).toBe(0)
    expect(await kit.count('email_outbox')).toBe(0)
    expect(failures).toEqual([{ phase: 'commit', code: 'DATABASE_CONFLICT', committed: false }])
    expect(kit.email.sent).toHaveLength(0)
  })

  it('skips the transaction for read-only operations and blocks writes inside them', async () => {
    await kit.sqlite.query('INSERT INTO ledger (id, entry) VALUES (?, ?)', ['e-9', 'seed'])
    const read = await run(
      write({
        mode: 'read',
        async controller(context) {
          kit.trace.push('controller')
          expect(context.transactional).toBe(false)
          const rows = await context.db.query<Entry>('SELECT id, entry FROM ledger WHERE id = ?', ['e-9'])
          return controllerOk(rows.rows[0] as Entry)
        },
        post: post({ onSuccess: async (context) => postOk(200, context.value) })
      })
    )
    expect(read).toMatchObject({ status: 'success', transactional: false, body: { id: 'e-9' } })
    expect(kit.trace).toEqual(['security', 'pre', 'controller'])
    expect(kit.database.transactions).toBe(0)

    const writeInRead = await run(write({ mode: 'read', post: post({ onSuccess: async (context) => postOk(200, context.value) }) }))
    expect(writeInRead).toMatchObject({ status: 'failure', phase: 'controller', error: { code: 'READ_ONLY_VIOLATION' } })
    expect(await kit.count('ledger')).toBe(1)
  })

  it('runs blocking deferred effects after commit and reports their failure as a committed failure', async () => {
    const order: string[] = []
    const ok = await run(
      write({
        async controller(context) {
          await context.db.query('INSERT INTO ledger (id, entry) VALUES (?, ?)', [context.input.id, context.input.entry])
          context.afterCommit({
            name: 'ledger.export',
            blocking: true,
            run: async (db) => {
              const rows = await db.query('SELECT id FROM ledger WHERE id = ?', [context.input.id])
              order.push(`effect sees ${rows.rows.length} committed row`)
            }
          })
          return controllerOk(context.input)
        }
      })
    )
    expect(ok.status).toBe('success')
    expect(order).toEqual(['effect sees 1 committed row'])

    const failed = await run(
      write({
        async controller(context) {
          await context.db.query('INSERT INTO ledger (id, entry) VALUES (?, ?)', [context.input.id, context.input.entry])
          context.afterCommit({ name: 'ledger.export', blocking: true, run: async () => Promise.reject(new Error('bucket offline')) })
          return controllerOk(context.input)
        }
      }),
      { id: 'e-2', entry: 'second' }
    )
    expect(failed).toMatchObject({ status: 'failure', phase: 'dispatch', committed: true, error: { code: 'DEPENDENCY_UNAVAILABLE', status: 502 } })
    expect(await kit.count('ledger')).toBe(2)
    expect(failures).toEqual([{ phase: 'dispatch', code: 'DEPENDENCY_UNAVAILABLE', committed: true }])
  })

  it('rejects a malformed body in the PRE phase', async () => {
    const outcome = await kit.orchestrator.run(write(), { ...kit.raw(), bodyError: 'Request body is not valid JSON' }, kit.meta)
    expect(outcome).toMatchObject({ status: 'failure', phase: 'pre', error: { code: 'VALIDATION_FAILED', status: 400 } })
    expect(kit.trace).toEqual(['security'])
  })
})
