import 'reflect-metadata'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type { Context } from 'hono'
import { Application, Body, Container, Controller, Ctx, Get, Module, Param, Post, Service, UseFilters, UseGuards, UsePipes, type IFilter, type IGuard, type IPipe } from 'honestjs'
import { describe, expect, it } from 'vitest'

abstract class Greeter {
  abstract greet(name: string): string
}

class PoliteGreeter extends Greeter {
  greet(name: string): string {
    return `Good day, ${name}`
  }
}

@Service()
class Counter {
  value = 0
}

class HeaderGuard implements IGuard {
  canActivate(context: Context): boolean {
    return context.req.header('x-allow') === 'yes'
  }
}

class TrimPipe implements IPipe {
  transform(value: unknown): unknown {
    return typeof value === 'string' ? value.trim() : value
  }
}

class TeapotFilter implements IFilter {
  catch(exception: Error, context: Context): Response | undefined {
    return exception.message === 'teapot' ? context.json({ handled: true }, 418) : undefined
  }
}

@Controller('compat')
class CompatController {
  constructor(
    private readonly greeter: Greeter,
    private readonly counter: Counter
  ) {}

  @Get('hello/:name')
  @UsePipes(TrimPipe)
  hello(@Param('name') name: string): { message: string; calls: number } {
    this.counter.value += 1
    return { message: this.greeter.greet(name), calls: this.counter.value }
  }

  @Get('guarded')
  @UseGuards(HeaderGuard)
  guarded(@Ctx() context: Context): Response {
    return context.json({ ok: true })
  }

  @Post('echo')
  echo(@Body() body: { value: string }): { value: string } {
    return { value: body.value }
  }

  @Get('teapot')
  @UseFilters(TeapotFilter)
  teapot(): never {
    throw new Error('teapot')
  }
}

@Module({ controllers: [CompatController], services: [Counter] })
class CompatModule {}

async function boot() {
  const container = new Container()
  container.register(Greeter as unknown as new () => Greeter, new PoliteGreeter())
  return Application.create(CompatModule, { container, startupGuide: false, deprecations: { printPreV1Warning: false } })
}

describe('HonestJS compatibility contract (pre-1.0 framework)', () => {
  it('is pinned to the exact tested version', () => {
    const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'package.json'), 'utf8')) as { dependencies: Record<string, string> }
    const installed = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('honestjs/package.json'), 'utf8')) as { version: string }
    expect(manifest.dependencies.honestjs).toMatch(/^\d+\.\d+\.\d+$/)
    expect(installed.version).toBe(manifest.dependencies.honestjs)
  })

  it('bootstraps through Application.create and exposes the Hono app', async () => {
    const { app, hono } = await boot()
    expect(typeof hono.fetch).toBe('function')
    expect(typeof hono.request).toBe('function')
    expect(app.getApp()).toBe(hono)
    const routes = app.getRoutes()
    expect(routes.map((route) => `${route.method} ${route.fullPath}`).sort()).toEqual(['get /compat/guarded', 'get /compat/hello/:name', 'get /compat/teapot', 'post /compat/echo'])
  })

  it('injects pre-registered instances for abstract class tokens and shares singletons', async () => {
    const { hono } = await boot()
    const first = (await (await hono.request('/compat/hello/Ada')).json()) as { message: string; calls: number }
    const second = (await (await hono.request('/compat/hello/Ada')).json()) as { calls: number }
    expect(first).toEqual({ message: 'Good day, Ada', calls: 1 })
    expect(second.calls).toBe(2)
  })

  it('runs guards before handlers and answers 403 when they refuse', async () => {
    const { hono } = await boot()
    expect((await hono.request('/compat/guarded')).status).toBe(403)
    expect((await hono.request('/compat/guarded', { headers: { 'x-allow': 'yes' } })).status).toBe(200)
  })

  it('parses bodies, serialises plain return values and applies filters', async () => {
    const { hono } = await boot()
    const echoed = await hono.request('/compat/echo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ value: 'x' }) })
    expect(await echoed.json()).toEqual({ value: 'x' })
    const teapot = await hono.request('/compat/teapot')
    expect(teapot.status).toBe(418)
    expect(await teapot.json()).toEqual({ handled: true })
  })
})
