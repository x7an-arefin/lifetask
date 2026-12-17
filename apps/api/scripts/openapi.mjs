import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import SwaggerParser from '@apidevtools/swagger-parser'
import swaggerJsdoc from 'swagger-jsdoc'
import { apis, buildDefinition } from '../openapi/definition.mjs'
import { collectRoutes, documentedOperations } from './routes.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const jsonPath = join(root, 'openapi', 'openapi.json')
const modulePath = join(root, 'src', 'generated', 'openapi.ts')

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sortKeys(value[key])])
  )
}

async function build() {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const document = swaggerJsdoc({ definition: buildDefinition(pkg), apis: apis.map((pattern) => join(root, pattern).replaceAll('\\', '/')), failOnErrors: true })
  const sorted = sortKeys(document)
  const json = `${JSON.stringify(sorted, null, 2)}\n`
  const module = `export const openApiDocument: Record<string, unknown> = ${JSON.stringify(sorted, null, 2)}\n`
  return { document: sorted, json, module }
}

async function findings(document) {
  const problems = []
  try {
    await SwaggerParser.validate(structuredClone(document))
  } catch (error) {
    problems.push(`OpenAPI schema validation failed: ${error.message}`)
  }
  const operations = documentedOperations(document)
  for (const { method, path, operation } of operations) {
    const label = `${method.toUpperCase()} ${path}`
    if (!operation.summary) problems.push(`${label} has no summary`)
    if (!Array.isArray(operation.tags) || operation.tags.length === 0) problems.push(`${label} has no tag`)
    if (!operation.responses || Object.keys(operation.responses).length === 0) problems.push(`${label} has no responses`)
    for (const name of [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1])) {
      const parameters = (operation.parameters ?? []).map((parameter) => (parameter.$ref ? document.components.parameters[parameter.$ref.split('/').pop()] : parameter))
      if (!parameters.some((parameter) => parameter?.in === 'path' && parameter.name === name)) problems.push(`${label} does not document path parameter ${name}`)
    }
  }
  const routes = await collectRoutes(root)
  const documented = new Set(operations.map(({ method, path }) => `${method} ${path}`))
  const implemented = new Set(routes.map(({ method, path }) => `${method} ${path}`))
  for (const route of routes) {
    if (route.wildcard) {
      if (!['get', 'head', 'options'].some((method) => documented.has(`${method} ${route.path}`))) problems.push(`${route.method.toUpperCase()} ${route.path} (${route.file}) is a catch-all handler and no @openapi annotation documents this path`)
      continue
    }
    if (!documented.has(`${route.method} ${route.path}`)) problems.push(`${route.method.toUpperCase()} ${route.path} (${route.file}) has no @openapi annotation`)
  }
  for (const entry of documented) {
    if (!implemented.has(entry)) problems.push(`${entry.toUpperCase()} is documented but no controller implements it`)
  }
  return { problems, operations: operations.length, routes: routes.length }
}

const command = process.argv[2]
const built = await build()

if (command === 'generate') {
  await mkdir(dirname(jsonPath), { recursive: true })
  await mkdir(dirname(modulePath), { recursive: true })
  await writeFile(jsonPath, built.json)
  await writeFile(modulePath, built.module)
  console.log(`openapi: wrote ${Object.keys(built.document.paths ?? {}).length} paths`)
} else if (command === 'validate') {
  const result = await findings(built.document)
  if (result.problems.length > 0) {
    for (const problem of result.problems) console.error(`openapi: ${problem}`)
    process.exit(1)
  }
  console.log(`openapi: ${result.operations} documented operations match ${result.routes} controller routes`)
} else {
  console.error('usage: node scripts/openapi.mjs <generate|validate>')
  process.exit(2)
}
