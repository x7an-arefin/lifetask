import 'reflect-metadata'
import { loadEnv } from '../core/config/env.js'
import { nodeRuntime } from '../core/runtime/bindings.js'
import { nodePlatform } from '../infrastructure/node-platform.js'
import { createInfrastructure } from '../infrastructure/providers.js'

const runtime = nodeRuntime()
const infrastructure = createInfrastructure(loadEnv(process.env, runtime), runtime, nodePlatform)
try {
  const summary = await infrastructure.outbox.processDue()
  console.log(JSON.stringify({ level: 'info', message: 'outbox processed', ...summary }))
} finally {
  await infrastructure.database.close()
}
