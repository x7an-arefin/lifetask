export interface Principal {
  userId: string
  email: string | null
  roles: readonly string[]
  sessionId: string | null
}

export interface PermissionRequest {
  resource: string
  action: string
}

export type SecurityRequirement = { auth: 'public' } | { auth: 'session'; permission?: PermissionRequest }

export interface AuthHealth {
  state: 'ready' | 'unavailable' | 'misconfigured'
  detail: string
}

export abstract class AuthenticationProvider {
  abstract readonly name: string
  abstract handle(request: Request): Promise<Response>
  abstract resolvePrincipal(headers: Headers): Promise<Principal | null>
  abstract hasPermission(roles: readonly string[], permission: PermissionRequest): boolean
  abstract health(): Promise<AuthHealth>
}
