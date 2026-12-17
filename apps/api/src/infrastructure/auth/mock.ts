import { parseRoles, roleAllows } from '../../core/auth/role-permissions.js'
import { AuthenticationProvider, type AuthHealth, type PermissionRequest, type Principal } from '../../core/ports/auth.js'
import { featureRoles } from '../../features/permissions.js'

export interface MockAuthGate {
  environment: string
  allowMock: boolean
}

export class MockAuthProvider extends AuthenticationProvider {
  readonly name = 'mock'

  constructor(gate: MockAuthGate) {
    super()
    if (!gate.allowMock || (gate.environment !== 'development' && gate.environment !== 'test')) {
      throw new Error('Mock authentication is only available in development or test with AUTH_ALLOW_MOCK=true')
    }
  }

  async handle(): Promise<Response> {
    return Response.json({ error: { code: 'NOT_SUPPORTED', message: 'Mock authentication exposes no endpoints', retryable: false } }, { status: 501 })
  }

  async resolvePrincipal(headers: Headers): Promise<Principal | null> {
    const userId = headers.get('x-mock-user')
    if (userId === null || !/^[A-Za-z0-9_-]{1,64}$/.test(userId)) return null
    return {
      userId,
      email: headers.get('x-mock-email'),
      roles: parseRoles(headers.get('x-mock-roles'), 'user'),
      sessionId: `mock-${userId}`
    }
  }

  hasPermission(roles: readonly string[], permission: PermissionRequest): boolean {
    return roleAllows(featureRoles, roles, permission)
  }

  async health(): Promise<AuthHealth> {
    return { state: 'ready', detail: 'mock authentication active; never use outside development or test' }
  }
}
