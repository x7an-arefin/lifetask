import { Service } from 'honestjs'
import { Clock } from '../../shared/time.js'
import { AppConfig } from '../config/app-config.js'
import { phaseError, type PhaseError } from '../lifecycle/types.js'
import { AuthenticationProvider, type PermissionRequest, type Principal, type SecurityRequirement } from '../ports/auth.js'
import { verifyServicePrincipalHeaders } from './service-principal.js'

export type AuthorizationDecision = { ok: true; principal: Principal | null } | { ok: false; error: PhaseError }

@Service()
export class SessionService {
  constructor(
    private readonly provider: AuthenticationProvider,
    private readonly config?: AppConfig,
    private readonly clock?: Clock
  ) {}

  async current(headers: Headers): Promise<Principal | null> {
    const servicePrincipal = await verifyServicePrincipalHeaders(
      headers,
      this.config?.env.INTERNAL_MCP_SECRET,
      this.clock?.now() ?? Date.now()
    )
    if (servicePrincipal !== null) return servicePrincipal
    return this.provider.resolvePrincipal(headers)
  }
}

@Service()
export class PermissionService {
  constructor(private readonly provider: AuthenticationProvider) {}

  can(principal: Principal, permission: PermissionRequest): boolean {
    return this.provider.hasPermission(principal.roles, permission)
  }
}

@Service()
export class AuthenticationService {
  constructor(private readonly provider: AuthenticationProvider) {}

  handle(request: Request): Promise<Response> {
    return this.provider.handle(request)
  }
}

@Service()
export class AuthorizationService {
  constructor(
    private readonly sessions: SessionService,
    private readonly permissions: PermissionService
  ) {}

  async authorize(requirement: SecurityRequirement, headers: Headers): Promise<AuthorizationDecision> {
    if (requirement.auth === 'public') return { ok: true, principal: null }
    let principal: Principal | null
    try {
      principal = await this.sessions.current(headers)
    } catch (cause) {
      return { ok: false, error: phaseError('DEPENDENCY_UNAVAILABLE', 'Authentication is temporarily unavailable', 503, { retryable: true, cause }) }
    }
    if (principal === null) return { ok: false, error: phaseError('UNAUTHENTICATED', 'A valid session is required', 401) }
    if (requirement.permission && !this.permissions.can(principal, requirement.permission)) {
      return { ok: false, error: phaseError('FORBIDDEN', `Missing permission ${requirement.permission.resource}:${requirement.permission.action}`, 403) }
    }
    return { ok: true, principal }
  }
}
