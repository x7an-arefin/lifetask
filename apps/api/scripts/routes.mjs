import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

const methods = ['Get', 'Post', 'Put', 'Patch', 'Delete', 'Options', 'Head', 'All']
const expandAll = ['get', 'head', 'options', 'post', 'put', 'patch', 'delete']

export async function listFiles(directory, predicate) {
  const found = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) found.push(...(await listFiles(path, predicate)))
    else if (predicate(path)) found.push(path)
  }
  return found.sort()
}

function joinPath(prefix, route) {
  const parts = [prefix, route]
    .flatMap((part) => part.split('/'))
    .filter((part) => part.length > 0)
    .map((part) => (part === '*' ? '{path}' : part.startsWith(':') ? `{${part.slice(1)}}` : part))
  return `/${parts.join('/')}`
}

export async function collectRoutes(root) {
  const routes = []
  for (const file of await listFiles(join(root, 'src'), (path) => path.endsWith('.controller.ts'))) {
    const source = await readFile(file, 'utf8')
    const controller = /@Controller\(\s*(?:'([^']*)'|"([^"]*)")?\s*\)/.exec(source)
    if (!controller) continue
    const prefix = controller[1] ?? controller[2] ?? ''
    const pattern = new RegExp(`@(${methods.join('|')})\\(\\s*(?:'([^']*)'|"([^"]*)")?\\s*\\)`, 'g')
    for (const match of source.matchAll(pattern)) {
      const route = match[2] ?? match[3] ?? ''
      const verbs = match[1] === 'All' ? expandAll : [match[1].toLowerCase()]
      for (const method of verbs) routes.push({ method, path: joinPath(prefix, route), file: relative(root, file), wildcard: route.split('/').includes('*') })
    }
  }
  return routes.sort((a, b) => `${a.path} ${a.method}`.localeCompare(`${b.path} ${b.method}`))
}

export function documentedOperations(document) {
  const operations = []
  for (const [path, item] of Object.entries(document.paths ?? {})) {
    for (const method of Object.keys(item)) {
      if (['get', 'post', 'put', 'patch', 'delete', 'options', 'head'].includes(method)) operations.push({ method, path, operation: item[method] })
    }
  }
  return operations
}
