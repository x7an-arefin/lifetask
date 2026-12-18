import { betterAuth } from 'better-auth'
import { verifyPassword as verifyScryptPassword } from 'better-auth/crypto'
import { admin } from 'better-auth/plugins'
import { createAccessControl } from 'better-auth/plugins/access'
import { adminAc, defaultStatements } from 'better-auth/plugins/admin/access'
import { parseRoles } from '../../core/auth/role-permissions.js'
import { errorMessage } from '../../core/errors/app-error.js'
import { AuthenticationProvider, type AuthHealth, type PermissionRequest, type Principal } from '../../core/ports/auth.js'
import { featureRoles, featureStatements } from '../../features/permissions.js'
import { hashPasswordPbkdf2, isPbkdf2Hash, verifyPasswordPbkdf2 } from '../../shared/crypto.js'

export interface BetterAuthSettings {
  appName: string
  baseUrl: string
  secret: string
  database: unknown
  trustedOrigins: string[]
  secureCookies: boolean
  cookieSameSite?: 'lax' | 'none'
}

const accessControl = createAccessControl({ ...defaultStatements, ...featureStatements })

const roles = {
  user: accessControl.newRole({ ...featureRoles.user }),
  admin: accessControl.newRole({ ...adminAc.statements, ...featureRoles.admin })
}

type Authorizer = (request: Record<string, string[]>) => { success: boolean }

async function verifyCompatPassword(data: { hash: string; password: string }): Promise<boolean> {
  if (isPbkdf2Hash(data.hash)) return verifyPasswordPbkdf2(data.hash, data.password)
  return verifyScryptPassword(data)
}

export function createBetterAuth(settings: BetterAuthSettings) {
  return betterAuth({
    appName: settings.appName,
    baseURL: settings.baseUrl,
    basePath: '/api/auth',
    secret: settings.secret,
    database: settings.database as never,
    trustedOrigins: settings.trustedOrigins,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      password: { hash: hashPasswordPbkdf2, verify: verifyCompatPassword }
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: true, window: 60, max: 30 },
    advanced: {
      disableOriginCheck: false,
      disableCSRFCheck: false,
      useSecureCookies: settings.secureCookies || settings.cookieSameSite === 'none',
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: settings.cookieSameSite ?? 'lax',
        secure: settings.secureCookies || settings.cookieSameSite === 'none'
      },
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for'] }
    },
    plugins: [admin({ ac: accessControl, roles, defaultRole: 'user', adminRoles: ['admin'] })]
  })
}

export type BetterAuthInstance = ReturnType<typeof createBetterAuth>

export class BetterAuthProvider extends AuthenticationProvider {
  readonly name = 'better-auth'
  readonly instance: BetterAuthInstance

  constructor(settings: BetterAuthSettings) {
    super()
    this.instance = createBetterAuth(settings)
  }

  handle(request: Request): Promise<Response> {
    return this.instance.handler(request)
  }

  async resolvePrincipal(headers: Headers): Promise<Principal | null> {
    const result = await this.instance.api.getSession({ headers })
    if (!result) return null
    const user = result.user as { id: string; email?: string | null; role?: string | null; banned?: boolean | null }
    if (user.banned === true) return null
    return { userId: user.id, email: user.email ?? null, roles: parseRoles(user.role, 'user'), sessionId: result.session.id }
  }

  hasPermission(roleNames: readonly string[], permission: PermissionRequest): boolean {
    return roleNames.some((name) => {
      const role = (roles as Record<string, { authorize: unknown } | undefined>)[name]
      if (!role) return false
      return (role.authorize as Authorizer)({ [permission.resource]: [permission.action] }).success
    })
  }

  async health(): Promise<AuthHealth> {
    try {
      await this.instance.api.getSession({ headers: new Headers() })
      return { state: 'ready', detail: 'better-auth initialised' }
    } catch (error) {
      return { state: 'unavailable', detail: errorMessage(error) }
    }
  }
}
