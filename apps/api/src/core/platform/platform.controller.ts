import type { Context } from 'hono'
import { All, Controller, Ctx, Get } from 'honestjs'
import { AuthenticationService } from '../auth/services.js'
import { HealthService } from '../health/health.service.js'
import { openApiDocument } from '../../generated/openapi.js'
import { docsPage } from './docs-page.js'
import { swaggerPage } from './swagger-page.js'

@Controller()
export class PlatformController {
  constructor(
    private readonly health: HealthService,
    private readonly authentication: AuthenticationService
  ) {}

  /**
   * @openapi
   * /health/live:
   *   get:
   *     tags: [Platform]
   *     summary: Liveness probe
   *     responses:
   *       200:
   *         description: The process is running
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required: [status]
   *               properties:
   *                 status:
   *                   type: string
   *                   enum: [ok]
   */
  @Get('health/live')
  live(@Ctx() c: Context): Response {
    return c.json({ status: 'ok' })
  }

  /**
   * @openapi
   * /health/ready:
   *   get:
   *     tags: [Platform]
   *     summary: Readiness probe with dependency states
   *     responses:
   *       200:
   *         description: Ready, possibly degraded
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/HealthReport'
   *       503:
   *         description: A critical dependency is unavailable
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/HealthReport'
   */
  @Get('health/ready')
  async ready(@Ctx() c: Context): Promise<Response> {
    const report = await this.health.check()
    const dependencies = report.dependencies.map(({ name, provider, classification, state, healthy }) => ({ name, provider, classification, state, healthy }))
    return c.json({ status: report.status, dependencies }, report.status === 'unavailable' ? 503 : 200)
  }

  /**
   * @openapi
   * /openapi.json:
   *   get:
   *     tags: [Platform]
   *     summary: OpenAPI document generated at build time
   *     responses:
   *       200:
   *         description: OpenAPI 3.1 document
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   */
  @Get('openapi.json')
  openapi(@Ctx() c: Context): Response {
    return c.json(openApiDocument)
  }

  /**
   * @openapi
   * /docs:
   *   get:
   *     tags: [Platform]
   *     summary: Human readable API reference
   *     responses:
   *       200:
   *         description: HTML page
   *         content:
   *           text/html:
   *             schema:
   *               type: string
   */
  @Get('docs')
  docs(@Ctx() c: Context): Response {
    return c.html(docsPage)
  }

  /**
   * @openapi
   * /swagger:
   *   get:
   *     tags: [Platform]
   *     summary: Interactive Swagger UI API reference
   *     responses:
   *       200:
   *         description: Swagger UI HTML page
   *         content:
   *           text/html:
   *             schema:
   *               type: string
   */
  @Get('swagger')
  swagger(@Ctx() c: Context): Response {
    return c.html(swaggerPage)
  }

  /**
   * @openapi
   * /api/auth/{path}:
   *   get:
   *     tags: [Authentication]
   *     summary: Better Auth endpoints such as get-session
   *     parameters:
   *       - in: path
   *         name: path
   *         required: true
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Response produced by the authentication provider
   *   post:
   *     tags: [Authentication]
   *     summary: Better Auth endpoints such as sign-up/email, sign-in/email and sign-out
   *     parameters:
   *       - in: path
   *         name: path
   *         required: true
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Response produced by the authentication provider
   */
  @All('api/auth/*')
  auth(@Ctx() c: Context): Promise<Response> {
    return this.authentication.handle(c.req.raw)
  }
}
