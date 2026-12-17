import { describe, expect, it } from 'vitest'
import { openApiDocument } from '../../src/generated/openapi.js'
import { collectRoutes } from '../../scripts/routes.mjs'
import { createTestApp } from '../support/harness.js'

type Operation = { summary?: string; tags?: string[]; responses?: Record<string, unknown>; security?: unknown[] }

function toOpenApiPath(path: string): string {
  return path
    .split('/')
    .map((part) => (part === '*' ? '{path}' : part.startsWith(':') ? `{${part.slice(1)}}` : part))
    .join('/')
}

describe('openapi document', () => {
  const paths = openApiDocument.paths as Record<string, Record<string, Operation>>
  const documented = Object.entries(paths).flatMap(([path, item]) => Object.keys(item).map((method) => `${method} ${path}`))

  it('documents exactly the routes registered in HonestJS', async () => {
    const app = await createTestApp()
    try {
      const registered = app.instance.app.getRoutes().flatMap((route) => {
        const path = toOpenApiPath(route.fullPath)
        return route.method.toLowerCase() === 'all' ? [`get ${path}`, `post ${path}`] : [`${route.method.toLowerCase()} ${path}`]
      })
      expect([...documented].sort()).toEqual([...new Set(registered)].sort())
    } finally {
      await app.close()
    }
  })

  it('keeps the route scanner in agreement with the registered HonestJS routes', async () => {
    const scanned = ((await collectRoutes('.')) as Array<{ method: string; path: string; wildcard: boolean }>)
      .filter((route) => !route.wildcard)
      .map((route) => `${route.method} ${route.path}`)
    const app = await createTestApp()
    try {
      const registered = app.instance.app
        .getRoutes()
        .flatMap((route) => {
          const path = toOpenApiPath(route.fullPath)
          return route.method.toLowerCase() === 'all' ? [`get ${path}`, `head ${path}`, `options ${path}`, `post ${path}`, `put ${path}`, `patch ${path}`, `delete ${path}`] : [`${route.method.toLowerCase()} ${path}`]
        })
        .filter((entry) => !entry.endsWith('/{path}'))
      expect([...new Set(scanned)].sort()).toEqual([...new Set(registered)].sort())
    } finally {
      await app.close()
    }
  })

  it('describes every operation and protects feature routes', () => {
    for (const [path, item] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(item)) {
        expect(operation.summary, `${method} ${path} summary`).toBeTruthy()
        expect(operation.tags?.length, `${method} ${path} tags`).toBeGreaterThan(0)
        expect(Object.keys(operation.responses ?? {}).length, `${method} ${path} responses`).toBeGreaterThan(0)
        if (path.startsWith('/files') && path !== '/files/local/object') {
          expect(operation.security, `${method} ${path} security`).toEqual([{ sessionCookie: [] }])
        }
      }
    }
  })

  it('serves the generated document and a self-contained docs page', async () => {
    const app = await createTestApp()
    try {
      const served = await app.send('GET', '/openapi.json')
      expect(served.status).toBe(200)
      expect(served.body).toEqual(openApiDocument)
      expect(served.body.openapi).toBe('3.1.0')
      const page = await app.instance.hono.request('/docs')
      const html = await page.text()
      expect(page.headers.get('content-type')).toContain('text/html')
      expect(html).toContain('./openapi.json')
      expect(html).not.toMatch(/https?:\/\/(cdn|unpkg|cdnjs)/)
      const swagger = await app.instance.hono.request('/swagger')
      expect(swagger.status).toBe(200)
      expect(swagger.headers.get('content-type')).toContain('text/html')
      const swaggerHtml = await swagger.text()
      expect(swaggerHtml).toContain('swagger-ui-bundle.js')
      expect(swaggerHtml).toContain('swagger-ui.css')
      expect(swaggerHtml).toContain('SwaggerUIBundle(')
      expect(swaggerHtml).toContain("'./openapi.json'")
      expect(swaggerHtml).toContain("'../openapi.json'")
      expect(paths['/swagger']?.get?.summary).toBe('Interactive Swagger UI API reference')
    } finally {
      await app.close()
    }
  })
})
