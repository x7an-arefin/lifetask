import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentedOperations } from './routes.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const requiredDocs = ['README.md', 'docs/architecture.md', 'docs/api.md', 'docs/database.md', 'docs/integrations.md', 'docs/authentication.md', 'docs/deployment.md', 'docs/environment-variables.md', 'docs/development.md']

async function loadDocument() {
  try {
    return JSON.parse(await readFile(join(root, 'openapi', 'openapi.json'), 'utf8'))
  } catch {
    console.error('docs: openapi/openapi.json is missing; run npm run openapi:generate')
    process.exit(1)
  }
}

function renderApi(document) {
  const rows = documentedOperations(document)
    .sort((a, b) => `${a.path} ${a.method}`.localeCompare(`${b.path} ${b.method}`))
    .map(({ method, path, operation }) => `| \`${method.toUpperCase()}\` | \`${path}\` | ${(operation.tags ?? []).join(', ')} | ${operation.security ? 'session or secret' : 'public'} | ${operation.summary ?? ''} |`)
  return [
    '# API reference',
    '',
    'The endpoint table is generated from the `@openapi` annotations in the controllers. Refresh it with `npm run docs:generate`.',
    '',
    'The running service exposes the same document at `/openapi.json` a simple reference at `/docs`, and interactive Swagger UI at `/swagger` (loaded from jsDelivr).',
    '',
    '| Method | Path | Tag | Access | Summary |',
    '|---|---|---|---|---|',
    ...rows,
    '',
    'Successful JSON responses are wrapped as `{ "data": ... }`. Errors use `{ "error": { "code", "message", "retryable", "requestId", "details?" } }`.',
    ''
  ].join('\n')
}

async function envVariables() {
  const source = await readFile(join(root, 'src', 'core', 'config', 'env.ts'), 'utf8')
  const block = source.slice(source.indexOf('export const envSchema'), source.indexOf('export type Env'))
  return [...block.matchAll(/^\s{2}([A-Z][A-Z0-9_]+):/gm)].map((match) => match[1])
}

const command = process.argv[2]
const document = await loadDocument()
const api = renderApi(document)

if (command === 'generate') {
  await writeFile(join(root, 'docs', 'api.md'), api)
  console.log('docs: wrote docs/api.md')
} else if (command === 'check') {
  const problems = []
  for (const file of requiredDocs) {
    const content = await readFile(join(root, file), 'utf8').catch(() => null)
    if (content === null) problems.push(`${file} is missing`)
    else if (content.trim().length < 200) problems.push(`${file} is too short to be useful`)
  }
  const current = await readFile(join(root, 'docs', 'api.md'), 'utf8').catch(() => '')
  for (const { method, path } of documentedOperations(document)) {
    if (!current.includes(`| \`${method.toUpperCase()}\` | \`${path}\` |`)) problems.push(`docs/api.md does not list ${method.toUpperCase()} ${path}; run npm run docs:generate`)
  }
  const example = await readFile(join(root, '.env.example'), 'utf8').catch(() => '')
  const reference = await readFile(join(root, 'docs', 'environment-variables.md'), 'utf8').catch(() => '')
  for (const name of await envVariables()) {
    if (!new RegExp(`^#?\\s?${name}=`, 'm').test(example)) problems.push(`.env.example does not list ${name}`)
    if (!reference.includes(`\`${name}\``)) problems.push(`docs/environment-variables.md does not describe ${name}`)
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(`docs: ${problem}`)
    process.exit(1)
  }
  console.log('docs: required documents are present and current')
} else {
  console.error('usage: node scripts/docs.mjs <generate|check>')
  process.exit(2)
}
